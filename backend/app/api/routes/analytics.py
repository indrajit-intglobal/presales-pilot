from typing import Optional
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, Query
from pymongo.database import Database

from app.database.mongo import get_db
from app.core.rbac import require_permissions, Permission

router = APIRouter()


@router.get("/dashboard")
async def get_dashboard_analytics(
    days: int = Query(30, ge=1, le=365),
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.ANALYTICS_VIEW))
):
    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=days)

    total_projects = db["projects"].count_documents({"created_at": {"$gte": start_date}})
    active_projects = db["projects"].count_documents({"status": {"$in": ["draft", "in-progress", "review"]}})

    approved_count = db["drafts"].count_documents({"status": "approved", "reviewed_at": {"$gte": start_date}})
    rejected_count = db["drafts"].count_documents({"status": "rejected", "reviewed_at": {"$gte": start_date}})
    pending_approvals = db["drafts"].count_documents({"status": "pending_approval"})
    
    approval_rate = 0
    if approved_count + rejected_count > 0:
        approval_rate = (approved_count / (approved_count + rejected_count)) * 100
    

    turnaround_cursor = db["drafts"].find(
        {"reviewed_at": {"$ne": None}, "submitted_at": {"$ne": None}}
    )
    turnaround_days = []
    for d in turnaround_cursor:
        try:
            reviewed_at = d.get("reviewed_at")
            submitted_at = d.get("submitted_at")
            if reviewed_at and submitted_at:
                turnaround_days.append((reviewed_at - submitted_at).total_seconds() / 86400)
        except Exception:
            continue
    avg_turnaround_days = sum(turnaround_days) / len(turnaround_days) if turnaround_days else 0

    status_distribution = {}
    for row in db["projects"].aggregate([
        {"$group": {"_id": "$status", "count": {"$sum": 1}}}
    ]):
        status_distribution[row.get("_id") or "unknown"] = int(row.get("count", 0))

    industry_distribution = {}
    for row in db["projects"].aggregate([
        {"$group": {"_id": "$industry", "count": {"$sum": 1}}}
    ]):
        industry_distribution[row.get("_id") or "unknown"] = int(row.get("count", 0))

    win_probs = [
        p.get("win_probability")
        for p in db["projects"].find({"win_probability": {"$ne": None}}, {"win_probability": 1})
        if isinstance(p.get("win_probability"), (int, float))
    ]
    avg_win_probability = sum(win_probs) / len(win_probs) if win_probs else 0
    
    return {
        "period_days": days,
        "summary": {
            "total_projects": total_projects,
            "active_projects": active_projects,
            "pending_approvals": pending_approvals,
            "approval_rate": round(approval_rate, 1),
            "avg_turnaround_days": round(avg_turnaround_days, 1),
            "avg_win_probability": round(avg_win_probability, 1)
        },
        "approvals": {
            "approved": approved_count,
            "rejected": rejected_count,
            "pending": pending_approvals
        },
        "distributions": {
            "by_status": status_distribution,
            "by_industry": industry_distribution
        }
    }


@router.get("/projects")
async def get_project_analytics(
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.ANALYTICS_VIEW))
):
    projects = db["projects"].find({}).sort("created_at", -1).limit(50)
    
    project_stats = []
    for project in projects:
        pid = project.get("_id")
        draft_count = db["drafts"].count_documents({"project_id": pid})
        approved_drafts = db["drafts"].count_documents({"project_id": pid, "status": "approved"})
        
        project_stats.append({
            "id": pid,
            "name": project.get("name"),
            "client": project.get("client"),
            "industry": project.get("industry"),
            "status": project.get("status"),
            "win_probability": project.get("win_probability"),
            "draft_count": draft_count,
            "approved_drafts": approved_drafts,
            "created_at": (project.get("created_at") or datetime.utcnow()).isoformat()
        })
    
    return {"projects": project_stats}


@router.get("/activity")
async def get_activity_log(
    limit: int = Query(50, ge=1, le=200),
    project_id: Optional[str] = None,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.ANALYTICS_VIEW))
):
    query = {}
    if project_id:
        query["$or"] = [
            {"target_id": project_id},
            {"metadata.project_id": project_id}
        ]

    logs = db["audit_logs"].find(query).sort("timestamp", -1).limit(limit)
    
    activities = []
    for log in logs:
        user = db["users"].find_one({"_id": log.get("actor_id")})
        activities.append({
            "id": log.get("_id"),
            "action": log.get("action"),
            "description": log.get("description"),
            "target_type": log.get("target_type"),
            "target_id": log.get("target_id"),
            "user": {
                "id": user.get("_id") if user else None,
                "name": user.get("name") if user else "Unknown",
                "email": user.get("email") if user else None
            },
            "timestamp": (log.get("timestamp") or datetime.utcnow()).isoformat()
        })
    
    return {"activities": activities}


@router.get("/insights")
async def get_ai_insights(
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.ANALYTICS_VIEW))
):
    """
    Generate AI-powered insights for the dashboard.
    Returns actionable recommendations based on current project status.
    """
    insights = []
    
    # Check pending approvals
    pending_count = db["drafts"].count_documents({"status": "pending_approval"})
    if pending_count > 0:
        insights.append({
            "type": "pending_approvals",
            "priority": "high" if pending_count > 5 else "medium",
            "message": f"{pending_count} proposal{'s' if pending_count != 1 else ''} {'are' if pending_count != 1 else 'is'} ready for review.",
            "action": "Review pending proposals",
            "link": "/approvals"
        })
    
    # Find high-probability projects
    high_prob_projects = list(db["projects"].find(
        {"win_probability": {"$gte": 80}, "status": {"$in": ["in-progress", "review"]}},
        {"name": 1, "win_probability": 1, "client": 1}
    ).limit(3))
    
    if high_prob_projects:
        top_project = high_prob_projects[0]
        project_name = top_project.get("name", "Unknown Project")
        win_prob = top_project.get("win_probability", 0)
        
        insights.append({
            "type": "high_win_probability",
            "priority": "high",
            "message": f'The "{project_name}" project has a {win_prob}% win probability.',
            "action": "View project details",
            "link": f"/projects/{top_project.get('_id')}"
        })
    
    # Check for overdue projects
    overdue_projects = db["projects"].count_documents({
        "deadline": {"$lt": datetime.utcnow()},
        "status": {"$nin": ["approved", "rejected", "completed"]}
    })
    
    if overdue_projects > 0:
        insights.append({
            "type": "overdue_projects",
            "priority": "urgent",
            "message": f"{overdue_projects} project{'s' if overdue_projects != 1 else ''} {'are' if overdue_projects != 1 else 'is'} past deadline.",
            "action": "Review overdue projects",
            "link": "/projects"
        })
    
    # Check recent activity
    recent_drafts = db["drafts"].count_documents({
        "created_at": {"$gte": datetime.utcnow() - timedelta(days=7)}
    })
    
    if recent_drafts > 10:
        insights.append({
            "type": "high_activity",
            "priority": "low",
            "message": f"{recent_drafts} new drafts created this week. Team productivity is high!",
            "action": "View drafts",
            "link": "/drafts"
        })
    
    # If no specific insights, provide a general one
    if not insights:
        active_count = db["projects"].count_documents({"status": {"$in": ["in-progress", "review"]}})
        insights.append({
            "type": "general",
            "priority": "low",
            "message": f"You have {active_count} active project{'s' if active_count != 1 else ''}. Everything looks good!",
            "action": "View all projects",
            "link": "/projects"
        })
    
    # Return top 3 insights, prioritized
    priority_order = {"urgent": 0, "high": 1, "medium": 2, "low": 3}
    sorted_insights = sorted(insights, key=lambda x: priority_order.get(x["priority"], 3))
    
    return {
        "insights": sorted_insights[:3],
        "generated_at": datetime.utcnow().isoformat()
    }


@router.get("/team-performance")
async def get_team_performance(
    days: int = Query(30, ge=1, le=365),
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.ANALYTICS_VIEW))
):
    """
    Get performance metrics for all analysts/team members.
    Returns per-user stats including projects, drafts, approvals, and avg turnaround.
    """
    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=days)
    
    # Get all analysts (non-manager users)
    analysts = list(db["users"].find({"role": {"$ne": "manager"}}))
    
    team_stats = []
    for analyst in analysts:
        user_id = analyst.get("_id")
        user_name = analyst.get("name", analyst.get("email", "Unknown"))
        user_email = analyst.get("email", "")
        
        # Count active projects created by or assigned to this user
        active_projects = db["projects"].count_documents({
            "$or": [
                {"created_by": user_id},
                {"assigned_to": user_id}
            ],
            "status": {"$in": ["draft", "in-progress", "review"]}
        })
        
        # Count drafts created by this user in the period
        drafts_created = db["drafts"].count_documents({
            "created_by": user_id,
            "created_at": {"$gte": start_date}
        })
        
        # Count approved proposals for this user
        approved_count = db["drafts"].count_documents({
            "created_by": user_id,
            "status": "approved",
            "reviewed_at": {"$gte": start_date}
        })
        
        # Count total completed (approved + rejected) for win rate
        completed_count = db["drafts"].count_documents({
            "created_by": user_id,
            "status": {"$in": ["approved", "rejected"]},
            "reviewed_at": {"$gte": start_date}
        })
        
        # Calculate win rate
        win_rate = 0
        if completed_count > 0:
            win_rate = round((approved_count / completed_count) * 100, 1)
        
        # Calculate average turnaround time
        turnaround_cursor = db["drafts"].find({
            "created_by": user_id,
            "reviewed_at": {"$ne": None},
            "submitted_at": {"$ne": None}
        })
        
        turnaround_days = []
        for d in turnaround_cursor:
            try:
                reviewed_at = d.get("reviewed_at")
                submitted_at = d.get("submitted_at")
                if reviewed_at and submitted_at:
                    turnaround_days.append((reviewed_at - submitted_at).total_seconds() / 86400)
            except Exception:
                continue
        
        avg_turnaround = round(sum(turnaround_days) / len(turnaround_days), 1) if turnaround_days else 0
        
        team_stats.append({
            "id": user_id,
            "name": user_name,
            "email": user_email,
            "role": analyst.get("role", "analyst"),
            "avatar": analyst.get("avatar"),
            "active_projects": active_projects,
            "drafts_created": drafts_created,
            "approved_this_month": approved_count,
            "win_rate": win_rate,
            "avg_turnaround_days": avg_turnaround
        })
    
    # Sort by approved count (most productive first)
    team_stats.sort(key=lambda x: x["approved_this_month"], reverse=True)
    
    return {
        "period_days": days,
        "team_members": team_stats,
        "total_analysts": len(team_stats)
    }

