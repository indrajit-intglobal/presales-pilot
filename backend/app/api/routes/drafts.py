from typing import Optional, List
from datetime import datetime
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.database import Database

from app.database.mongo import get_db
from app.schemas.draft import DraftCreate, DraftUpdate, DraftResponse, DraftSubmitResponse, DraftApprovalResponse, ProposalSectionResponse, DraftFeedback
from app.core.security import get_current_user_from_token
from app.core.rbac import require_permissions, Permission, UserRole
from app.services.audit_service import create_audit_log

router = APIRouter()


@router.get("", response_model=List[DraftResponse])
async def list_user_drafts(
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user_from_token)
):
    """
    List all drafts for the current user.
    - Analysts see only their own drafts
    - Managers see all drafts
    """
    if current_user.get("role") == "manager":
        # Managers can see all drafts
        drafts = db["drafts"].find().sort("updated_at", -1)
    else:
        # Analysts see only their own drafts
        drafts = db["drafts"].find({"owner_id": current_user["sub"]}).sort("updated_at", -1)
    
    return [_build_draft_response(d) for d in drafts]


@router.get("/project/{project_id}", response_model=List[DraftResponse])
async def list_project_drafts(
    project_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_VIEW))
):
    project = db["projects"].find_one({"_id": project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    drafts = db["drafts"].find({"project_id": project_id}).sort("created_at", -1)
    return [_build_draft_response(d) for d in drafts]


@router.get("/pending", response_model=List[DraftResponse])
async def list_pending_approvals(
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.DRAFT_APPROVE))
):
    drafts = db["drafts"].find(
        {"status": {"$in": ["pending_approval", "review"]}}
    ).sort("submitted_at", -1)
    return [_build_draft_response(d) for d in drafts]


@router.post("", response_model=DraftResponse, status_code=status.HTTP_201_CREATED)
async def create_draft(
    draft_data: DraftCreate,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.DRAFT_CREATE))
):
    project = db["projects"].find_one({"_id": draft_data.project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    
    if project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    sections_json = []
    if draft_data.sections:
        for i, s in enumerate(draft_data.sections):
            sections_json.append({
                "id": str(i),
                "title": s.title,
                "content": s.content,
                "order": s.order or i,
                "status": s.status,
                "word_count": len(s.content.split()) if s.content else 0
            })
    
    # Calculate version number
    latest_draft = db["drafts"].find_one(
        {"project_id": draft_data.project_id},
        sort=[("version", -1)]
    )
    new_version = (latest_draft.get("version", 0) + 1) if latest_draft else 1

    draft_id = str(uuid.uuid4())
    now = datetime.utcnow()
    draft_doc = {
        "_id": draft_id,
        "project_id": draft_data.project_id,
        "title": draft_data.title,
        "content": None,
        "sections_json": sections_json,
        "status": "draft",
        "version": new_version,
        "word_count": sum(s.get("word_count", 0) for s in sections_json),
        "confidence_score": None,
        "evidence_map_json": None,
        "linked_case_studies": [],
        "feedback": None,
        "submitted_at": None,
        "reviewed_at": None,
        "owner_id": current_user["sub"],
        "owner_name": current_user.get("name", current_user.get("email", "Unknown")),
        "created_at": now,
        "updated_at": now,
    }
    db["drafts"].insert_one(draft_doc)
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="create",
        target_type="draft",
        target_id=draft_id,
        description=f"Created draft v{new_version}: {draft_data.title}",
        metadata={"project_id": draft_data.project_id}
    )
    
    return _build_draft_response(draft_doc)


@router.delete("/{draft_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_draft(
    draft_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.DRAFT_DELETE))
):
    draft = db["drafts"].find_one({"_id": draft_id})
    if draft is None:
        raise HTTPException(status_code=404, detail="Draft not found")
    
    project = db["projects"].find_one({"_id": draft.get("project_id")})
    if project:
        # Check permissions: Manager can delete any, Owner can delete their own
        if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
            raise HTTPException(status_code=403, detail="Access denied")

    result = db["drafts"].delete_one({"_id": draft_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=500, detail="Failed to delete draft")
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="delete",
        target_type="draft",
        target_id=draft_id,
        description=f"Deleted draft: {draft.get('title', '')}",
        metadata={"project_id": draft.get("project_id")}
    )
    return None


@router.get("/{draft_id}", response_model=DraftResponse)
async def get_draft(
    draft_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user_from_token)
):
    draft = db["drafts"].find_one({"_id": draft_id})
    if draft is None:
        raise HTTPException(status_code=404, detail="Draft not found")
    
    project = db["projects"].find_one({"_id": draft.get("project_id")})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    return _build_draft_response(draft)


@router.patch("/{draft_id}", response_model=DraftResponse)
async def update_draft(
    draft_id: str,
    draft_data: DraftUpdate,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.DRAFT_EDIT))
):
    draft = db["drafts"].find_one({"_id": draft_id})
    if draft is None:
        raise HTTPException(status_code=404, detail="Draft not found")
    
    if draft.get("status") in ["approved", "pending_approval"]:
        raise HTTPException(status_code=400, detail="Cannot edit submitted or approved drafts")
    
    project = db["projects"].find_one({"_id": draft.get("project_id")})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    if project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    update_data = draft_data.model_dump(exclude_unset=True)

    update_doc: dict = {}
    for field, value in update_data.items():
        if field == "sections" and value is not None:
            update_doc["sections_json"] = value
            update_doc["word_count"] = sum(len(s.get("content", "").split()) for s in value)
        elif field == "status" and value:
            update_doc["status"] = value
        else:
            update_doc[field] = value
    update_doc["updated_at"] = datetime.utcnow()

    db["drafts"].update_one({"_id": draft_id}, {"$set": update_doc})
    draft = db["drafts"].find_one({"_id": draft_id})
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="update",
        target_type="draft",
        target_id=draft_id,
        description=f"Updated draft: {draft.get('title', '')}",
        metadata={"project_id": draft.get("project_id")}
    )
    
    return _build_draft_response(draft)


@router.post("/{draft_id}/submit", response_model=DraftSubmitResponse)
async def submit_draft(
    draft_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.DRAFT_SUBMIT))
):
    draft = db["drafts"].find_one({"_id": draft_id})
    if draft is None:
        raise HTTPException(status_code=404, detail="Draft not found")
    
    project = db["projects"].find_one({"_id": draft.get("project_id")})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    if project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    if draft.get("status") not in ["draft", "rejected", "changes_requested"]:
        raise HTTPException(status_code=400, detail="Draft cannot be submitted in current state")
    
    submitted_at = datetime.utcnow()
    db["drafts"].update_one(
        {"_id": draft_id},
        {"$set": {"status": "pending_approval", "submitted_at": submitted_at, "updated_at": datetime.utcnow()}}
    )
    db["projects"].update_one(
        {"_id": project.get("_id")},
        {"$set": {"status": "review", "updated_at": datetime.utcnow()}}
    )
    draft = db["drafts"].find_one({"_id": draft_id})
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="submit",
        target_type="draft",
        target_id=draft_id,
        description=f"Submitted draft for approval: {draft.get('title', '')}",
        metadata={"project_id": draft.get("project_id")}
    )
    
    # Notify all managers about the new submission
    from app.services.notification_service import create_notification
    import logging
    logger = logging.getLogger(__name__)
    
    managers = list(db["users"].find({"role": "manager"}))
    logger.info(f"Found {len(managers)} managers to notify")
    
    analyst_name = current_user.get("name", current_user.get("email", "Unknown"))
    
    for manager in managers:
        try:
            logger.info(f"Creating notification for manager {manager['_id']}")
            await create_notification(
                db=db,
                user_id=manager["_id"],
                notification_type="proposal_submitted",
                title="New Proposal Submitted",
                message=f"{analyst_name} submitted '{draft.get('title', 'Untitled')}' for review",
                metadata={
                    "draft_id": draft_id,
                    "project_id": draft.get("project_id"),
                    "analyst_id": current_user["sub"],
                    "analyst_name": analyst_name
                }
            )
            logger.info(f"Successfully created notification for manager {manager['_id']}")
        except Exception as e:
            logger.error(f"Failed to create notification for manager {manager['_id']}: {e}")
    
    
    return DraftSubmitResponse(
        id=draft_id,
        status=draft.get("status", "pending_approval"),
        submitted_at=draft.get("submitted_at", submitted_at),
        message="Draft submitted for approval"
    )


@router.post("/{draft_id}/approve", response_model=DraftApprovalResponse)
async def approve_draft(
    draft_id: str,
    body: DraftFeedback = None,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.DRAFT_APPROVE))
):
    draft = db["drafts"].find_one({"_id": draft_id})
    if draft is None:
        raise HTTPException(status_code=404, detail="Draft not found")
    
    if draft.get("status") != "pending_approval":
        raise HTTPException(status_code=400, detail="Draft is not pending approval")

    reviewed_at = datetime.utcnow()
    feedback = body.feedback if body else None
    
    db["drafts"].update_one(
        {"_id": draft_id},
        {"$set": {"status": "approved", "reviewed_at": reviewed_at, "feedback": feedback, "updated_at": datetime.utcnow()}}
    )

    db["projects"].update_one(
        {"_id": draft.get("project_id")},
        {"$set": {"status": "approved", "updated_at": datetime.utcnow()}}
    )

    draft = db["drafts"].find_one({"_id": draft_id})
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="approve",
        target_type="draft",
        target_id=draft_id,
        description=f"Approved draft: {draft.get('title', '')}",
        metadata={"project_id": draft.get("project_id")}
    )
    
    # Notify the draft owner about approval
    from app.services.notification_service import create_notification
    manager_name = current_user.get("name", current_user.get("email", "Manager"))
    
    await create_notification(
        db=db,
        user_id=draft.get("owner_id"),
        notification_type="proposal_approved",
        title="Proposal Approved",
        message=f"Your proposal '{draft.get('title', 'Untitled')}' has been approved by {manager_name}",
        metadata={
            "draft_id": draft_id,
            "project_id": draft.get("project_id"),
            "manager_id": current_user["sub"],
            "manager_name": manager_name,
            "feedback": draft.get("feedback")
        }
    )
    
    return DraftApprovalResponse(
        id=draft_id,
        status=draft.get("status", "approved"),
        reviewed_at=draft.get("reviewed_at", reviewed_at),
        feedback=draft.get("feedback"),
        message="Draft approved successfully"
    )


@router.post("/{draft_id}/reject", response_model=DraftApprovalResponse)
async def reject_draft(
    draft_id: str,
    body: DraftFeedback,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.DRAFT_REJECT))
):
    draft = db["drafts"].find_one({"_id": draft_id})
    if draft is None:
        raise HTTPException(status_code=404, detail="Draft not found")
    
    if draft.get("status") != "pending_approval":
        raise HTTPException(status_code=400, detail="Draft is not pending approval")

    reviewed_at = datetime.utcnow()
    db["drafts"].update_one(
        {"_id": draft_id},
        {"$set": {"status": "rejected", "reviewed_at": reviewed_at, "feedback": body.feedback, "updated_at": datetime.utcnow()}}
    )

    db["projects"].update_one(
        {"_id": draft.get("project_id")},
        {"$set": {"status": "rejected", "updated_at": datetime.utcnow()}}
    )

    draft = db["drafts"].find_one({"_id": draft_id})
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="reject",
        target_type="draft",
        target_id=draft_id,
        description=f"Rejected draft: {draft.get('title', '')}",
        metadata={"project_id": draft.get("project_id")}
    )
    
    # Notify the draft owner about rejection
    from app.services.notification_service import create_notification
    manager_name = current_user.get("name", current_user.get("email", "Manager"))
    
    await create_notification(
        db=db,
        user_id=draft.get("owner_id"),
        notification_type="proposal_rejected",
        title="Proposal Rejected",
        message=f"Your proposal '{draft.get('title', 'Untitled')}' has been rejected by {manager_name}",
        metadata={
            "draft_id": draft_id,
            "project_id": draft.get("project_id"),
            "manager_id": current_user["sub"],
            "manager_name": manager_name,
            "feedback": draft.get("feedback")
        }
    )
    
    return DraftApprovalResponse(
        id=draft_id,
        status=draft.get("status", "rejected"),
        reviewed_at=draft.get("reviewed_at", reviewed_at),
        feedback=draft.get("feedback"),
        message="Draft rejected"
    )


@router.post("/{draft_id}/request-changes", response_model=DraftApprovalResponse)
async def request_changes(
    draft_id: str,
    body: DraftFeedback,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.DRAFT_APPROVE))
):
    """Request changes on a draft - sends it back to analyst for revision."""
    draft = db["drafts"].find_one({"_id": draft_id})
    if draft is None:
        raise HTTPException(status_code=404, detail="Draft not found")
    
    if draft.get("status") != "pending_approval":
        raise HTTPException(status_code=400, detail="Draft is not pending approval")

    reviewed_at = datetime.utcnow()
    db["drafts"].update_one(
        {"_id": draft_id},
        {"$set": {
            "status": "changes_requested", 
            "reviewed_at": reviewed_at, 
            "feedback": body.feedback, 
            "updated_at": datetime.utcnow()
        }}
    )

    # Set project status back to in-progress
    db["projects"].update_one(
        {"_id": draft.get("project_id")},
        {"$set": {"status": "in-progress", "updated_at": datetime.utcnow()}}
    )

    draft = db["drafts"].find_one({"_id": draft_id})
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="request_changes",
        target_type="draft",
        target_id=draft_id,
        description=f"Requested changes on draft: {draft.get('title', '')}",
        metadata={"project_id": draft.get("project_id")}
    )
    
    # Notify the draft owner about requested changes
    from app.services.notification_service import create_notification
    manager_name = current_user.get("name", current_user.get("email", "Manager"))
    
    await create_notification(
        db=db,
        user_id=draft.get("owner_id"),
        notification_type="changes_requested",
        title="Changes Requested",
        message=f"{manager_name} requested changes on '{draft.get('title', 'Untitled')}'",
        metadata={
            "draft_id": draft_id,
            "project_id": draft.get("project_id"),
            "manager_id": current_user["sub"],
            "manager_name": manager_name,
            "feedback": draft.get("feedback")
        }
    )
    
    return DraftApprovalResponse(
        id=draft_id,
        status=draft.get("status", "changes_requested"),
        reviewed_at=draft.get("reviewed_at", reviewed_at),
        feedback=draft.get("feedback"),
        message="Changes requested - draft sent back to analyst"
    )


@router.post("/{draft_id}/publish-case-study")
async def publish_as_case_study(
    draft_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.KB_MANAGE))
):
    """
    Publish an approved proposal as a case study to the knowledge base.
    Only managers can publish, and only approved drafts can be published.
    """
    draft = db["drafts"].find_one({"_id": draft_id})
    if draft is None:
        raise HTTPException(status_code=404, detail="Draft not found")
    
    if draft.get("status") != "approved":
        raise HTTPException(
            status_code=400, 
            detail=f"Only approved drafts can be published as case studies. Current status: {draft.get('status')}"
        )
    
    # Check if already published as case study
    if draft.get("published_as_case_study"):
        raise HTTPException(
            status_code=400,
            detail="This proposal has already been published as a case study"
        )
    
    # Get project data
    project = db["projects"].find_one({"_id": draft.get("project_id")})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    
    # Build case study from proposal data
    sections = draft.get("sections_json") or []
    
    # Extract key sections for case study
    challenge_section = next((s for s in sections if "requirement" in s.get("title", "").lower() or "challenge" in s.get("title", "").lower() or "overview" in s.get("title", "").lower()), None)
    solution_section = next((s for s in sections if "solution" in s.get("title", "").lower() or "approach" in s.get("title", "").lower() or "technical" in s.get("title", "").lower()), None)
    
    # Build summary from executive summary or first section
    exec_summary = next((s for s in sections if "executive" in s.get("title", "").lower() or "summary" in s.get("title", "").lower()), None)
    summary = exec_summary.get("content", "")[:1000] if exec_summary else sections[0].get("content", "")[:1000] if sections else ""
    
    # Build metrics from proposal
    metrics = []
    if draft.get("confidence_score"):
        metrics.append({"label": "Confidence Score", "value": f"{int(draft.get('confidence_score'))}%"})
    if draft.get("word_count"):
        metrics.append({"label": "Proposal Sections", "value": str(len(sections))})
    if project.get("value"):
        metrics.append({"label": "Project Value", "value": f"${project.get('value'):,.0f}"})
    
    # Build tags from industry and other project metadata
    tags = [project.get("industry", "General")]
    if project.get("status"):
        tags.append(project.get("status"))
    
    # Create case study
    case_study_id = str(uuid.uuid4())
    now = datetime.utcnow()
    
    case_study_doc = {
        "_id": case_study_id,
        "title": project.get("name") or draft.get("title"),
        "client": project.get("client"),
        "industry": project.get("industry", "General"),
        "summary": f"{summary}\n\n---\n\n**Challenge:**\n{challenge_section.get('content', 'N/A')[:500] if challenge_section else 'N/A'}\n\n**Solution:**\n{solution_section.get('content', 'N/A')[:500] if solution_section else 'N/A'}",
        "metrics_json": metrics,
        "tags": tags,
        "embedding_id": None,
        "index_status": "processing",
        "relevance_score": None,
        # Store full proposal data for reference
        "source_draft_id": draft_id,
        "source_project_id": project.get("_id"),
        "full_sections": sections,
        "project_deadline": project.get("deadline"),
        "project_value": project.get("value"),
        "analyst_name": draft.get("owner_name"),
        "created_at": now,
        "updated_at": now,
    }
    
    db["case_studies"].insert_one(case_study_doc)
    
    # Mark draft as published
    db["drafts"].update_one(
        {"_id": draft_id},
        {"$set": {"published_as_case_study": case_study_id, "updated_at": now}}
    )
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="publish_case_study",
        target_type="draft",
        target_id=draft_id,
        description=f"Published proposal '{draft.get('title')}' as case study",
        metadata={"project_id": draft.get("project_id")}
    )
    
    return {
        "message": "Proposal published as case study successfully",
        "case_study_id": case_study_id,
        "draft_id": draft_id
    }


def _build_draft_response(draft: dict) -> DraftResponse:
    sections = []
    for s in (draft.get("sections_json") or []):
        sections.append(ProposalSectionResponse(
            id=s.get("id", ""),
            title=s.get("title", ""),
            content=s.get("content", ""),
            order=s.get("order", 0),
            word_count=s.get("word_count", 0),
            status=s.get("status", "draft"),
            ai_suggestions=s.get("ai_suggestions"),
            linked_case_studies=s.get("linked_case_studies"),
            last_edited=s.get("last_edited")
        ))
    
    return DraftResponse(
        id=draft.get("_id"),
        project_id=draft.get("project_id"),
        title=draft.get("title"),
        content=draft.get("content"),
        sections=sections,
        status=draft.get("status", "draft"),
        version=int(draft.get("version", 1)),
        word_count=int(draft.get("word_count", 0)),
        confidence_score=draft.get("confidence_score"),
        linked_case_studies=draft.get("linked_case_studies") or [],
        feedback=draft.get("feedback"),
        submitted_at=draft.get("submitted_at"),
        owner_name=draft.get("owner_name"),
        created_at=draft.get("created_at", datetime.utcnow()),
        updated_at=draft.get("updated_at", datetime.utcnow())
    )
