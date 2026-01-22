from typing import Optional, List
from datetime import datetime
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.database import Database

from app.database.mongo import get_db
from app.schemas.requirement import RequirementCreate, RequirementResponse
from app.core.security import get_current_user_from_token
from app.core.rbac import require_permissions, Permission

router = APIRouter()


@router.get("/project/{project_id}", response_model=List[RequirementResponse])
async def list_project_requirements(
    project_id: str,
    category: Optional[str] = None,
    priority: Optional[str] = None,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_VIEW))
):
    project = db["projects"].find_one({"_id": project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")

    filter_q: dict = {"project_id": project_id}
    if category:
        filter_q["category"] = category
    if priority:
        filter_q["priority"] = priority

    requirements = db["requirements"].find(filter_q).sort("created_at", -1)
    return [
        RequirementResponse(
            id=r.get("_id"),
            title=r.get("title"),
            description=r.get("description"),
            category=r.get("category"),
            priority=r.get("priority", "medium"),
            confidence=float(r.get("confidence", 0.0)),
            source=r.get("source"),
        )
        for r in requirements
    ]


@router.post("", response_model=RequirementResponse, status_code=status.HTTP_201_CREATED)
async def create_requirement(
    req_data: RequirementCreate,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_EDIT))
):
    project = db["projects"].find_one({"_id": req_data.project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")

    requirement_id = str(uuid.uuid4())
    now = datetime.utcnow()
    doc = {
        "_id": requirement_id,
        "project_id": req_data.project_id,
        "title": req_data.title,
        "description": req_data.description,
        "category": req_data.category,
        "priority": req_data.priority,
        "confidence": req_data.confidence,
        "source": req_data.source,
        "created_at": now,
        "updated_at": now,
    }
    db["requirements"].insert_one(doc)

    return RequirementResponse(
        id=requirement_id,
        title=req_data.title,
        description=req_data.description,
        category=req_data.category,
        priority=req_data.priority,
        confidence=req_data.confidence,
        source=req_data.source,
    )


@router.get("/{requirement_id}", response_model=RequirementResponse)
async def get_requirement(
    requirement_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_VIEW))
):
    requirement = db["requirements"].find_one({"_id": requirement_id})
    if requirement is None:
        raise HTTPException(status_code=404, detail="Requirement not found")
    
    project = db["projects"].find_one({"_id": requirement.get("project_id")})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")

    return RequirementResponse(
        id=requirement.get("_id"),
        title=requirement.get("title"),
        description=requirement.get("description"),
        category=requirement.get("category"),
        priority=requirement.get("priority", "medium"),
        confidence=float(requirement.get("confidence", 0.0)),
        source=requirement.get("source"),
    )


@router.delete("/{requirement_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_requirement(
    requirement_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_EDIT))
):
    requirement = db["requirements"].find_one({"_id": requirement_id})
    if requirement is None:
        raise HTTPException(status_code=404, detail="Requirement not found")
    
    project = db["projects"].find_one({"_id": requirement.get("project_id")})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")

    db["requirements"].delete_one({"_id": requirement_id})
    return None
