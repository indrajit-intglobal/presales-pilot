from typing import Optional, List
from datetime import datetime
import uuid
import logging
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pymongo.database import Database

from app.database.mongo import get_db
from app.schemas.project import ProjectCreate, ProjectUpdate, ProjectResponse, ProjectListResponse
from app.schemas.user import UserResponse
from app.core.security import get_current_user_from_token
from app.core.rbac import require_permissions, Permission, UserRole
from app.core.config import settings
from app.services.audit_service import create_audit_log
from app.services.ai.overview_generator import generate_project_overview

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
async def create_project(
    project_data: ProjectCreate,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_CREATE))
):
    if settings.DEBUG:
        logger.info(
            "[PROJECTS] create_project called by user=%s role=%s payload=%s",
            current_user.get("sub"),
            current_user.get("role"),
            project_data.model_dump(),
        )

    user = db["users"].find_one({"_id": current_user["sub"]})
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    project_id = str(uuid.uuid4())
    now = datetime.utcnow()
    project_doc = {
        "_id": project_id,
        "name": project_data.name,
        "client": project_data.client,
        "industry": project_data.industry,
        "description": project_data.description,
        "status": "draft",
        "deadline": project_data.deadline,
        "win_probability": None,
        "owner_id": current_user["sub"],
        "created_at": now,
        "updated_at": now,
    }
    db["projects"].insert_one(project_doc)

    if settings.DEBUG:
        logger.info(
            "[PROJECTS] create_project inserted id=%s owner_id=%s name=%s",
            project_id,
            current_user.get("sub"),
            project_data.name,
        )
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="create",
        target_type="project",
        target_id=project_id,
        description=f"Created project: {project_data.name}"
    )

    return _build_project_response(project_doc, user)


@router.get("", response_model=ProjectListResponse)
async def list_projects(
    page: int = Query(1, ge=1),
    per_page: int = Query(10, ge=1, le=100),
    status: Optional[str] = None,
    search: Optional[str] = None,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user_from_token)
):
    filter_q: dict = {}
    if current_user.get("role") != "manager":
        filter_q["owner_id"] = current_user["sub"]
    if status:
        filter_q["status"] = status
    if search:
        filter_q["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"client": {"$regex": search, "$options": "i"}},
        ]

    total = db["projects"].count_documents(filter_q)
    cursor = (
        db["projects"].find(filter_q)
        .sort("created_at", -1)
        .skip((page - 1) * per_page)
        .limit(per_page)
    )

    project_responses = []
    for project in cursor:
        owner = db["users"].find_one({"_id": project.get("owner_id")})
        project_responses.append(_build_project_response(project, owner))
    
    return ProjectListResponse(
        projects=project_responses,
        total=total,
        page=page,
        per_page=per_page
    )


@router.get("/{project_id}/overview")
async def get_project_overview(
    project_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user_from_token)
):
    """Generate and return project overview summary."""
    project = db["projects"].find_one({"_id": project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    
    # Check access
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Fetch requirements for context
    requirements = list(db["requirements"].find({"project_id": project_id}))
    
    # Generate overview based on current documents (always fresh)
    try:
        overview = await generate_project_overview(project, requirements, db)
        
        # Cache the overview in the project document for quick access
        db["projects"].update_one(
            {"_id": project_id},
            {"$set": {"overview_summary": overview, "updated_at": datetime.utcnow()}}
        )
        
        return {"overview": overview}
    except Exception as e:
        logger.error(f"[PROJECTS] Error generating overview for {project_id}: {e}")
        # Return a basic fallback overview
        return {
            "overview": f"This project involves delivering solutions for {project.get('client', 'the client')} in the {project.get('industry', 'relevant')} industry."
        }


@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(
    project_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_VIEW))
):
    project = db["projects"].find_one({"_id": project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")

    user = db["users"].find_one({"_id": project.get("owner_id")})

    response = _build_project_response(project, user)
    # documents/requirements are fetched via their own endpoints; keep None here
    return response


@router.patch("/{project_id}", response_model=ProjectResponse)
async def update_project(
    project_id: str,
    project_data: ProjectUpdate,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_EDIT))
):
    project = db["projects"].find_one({"_id": project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    update_data = project_data.model_dump(exclude_unset=True)

    update_doc: dict = {}
    for field, value in update_data.items():
        if field == "status" and value:
            update_doc["status"] = value
        else:
            update_doc[field] = value
    update_doc["updated_at"] = datetime.utcnow()

    db["projects"].update_one({"_id": project_id}, {"$set": update_doc})
    project = db["projects"].find_one({"_id": project_id})
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="update",
        target_type="project",
        target_id=project_id,
        description=f"Updated project: {project.get('name', '')}"
    )

    user = db["users"].find_one({"_id": project.get("owner_id")})
    return _build_project_response(project, user)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    project_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_DELETE))
):
    import os
    
    project = db["projects"].find_one({"_id": project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")

    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    project_name = project.get('name', '')
    
    # 1. Delete all documents and their files from storage
    documents = list(db["documents"].find({"project_id": project_id}))
    for doc in documents:
        file_path = doc.get("file_path")
        if file_path and os.path.exists(file_path):
            try:
                os.remove(file_path)
                logger.info(f"Deleted file: {file_path}")
            except Exception as e:
                logger.warning(f"Failed to delete file {file_path}: {e}")
    
    deleted_docs = db["documents"].delete_many({"project_id": project_id})
    logger.info(f"Deleted {deleted_docs.deleted_count} documents for project {project_id}")
    
    # 2. Delete all requirements
    deleted_reqs = db["requirements"].delete_many({"project_id": project_id})
    logger.info(f"Deleted {deleted_reqs.deleted_count} requirements for project {project_id}")
    
    # 3. Delete all drafts
    deleted_drafts = db["drafts"].delete_many({"project_id": project_id})
    logger.info(f"Deleted {deleted_drafts.deleted_count} drafts for project {project_id}")
    
    # 4. Delete all questionnaires
    deleted_questionnaires = db["questionnaires"].delete_many({"project_id": project_id})
    logger.info(f"Deleted {deleted_questionnaires.deleted_count} questionnaires for project {project_id}")
    
    # 5. Create audit log before deleting the project
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="delete",
        target_type="project",
        target_id=project_id,
        description=f"Deleted project '{project_name}' and all related data ({deleted_docs.deleted_count} docs, {deleted_reqs.deleted_count} reqs, {deleted_drafts.deleted_count} drafts)"
    )

    # 6. Delete the project itself
    db["projects"].delete_one({"_id": project_id})
    logger.info(f"Deleted project {project_id}")
    
    return None


def _build_project_response(project: dict, user: Optional[dict]) -> ProjectResponse:
    return ProjectResponse(
        id=project.get("_id"),
        name=project.get("name"),
        client=project.get("client"),
        industry=project.get("industry"),
        description=project.get("description"),
        status=project.get("status", "draft"),
        deadline=project.get("deadline"),
        win_probability=project.get("win_probability"),
        value_proposition=str(project.get("value_proposition")) if project.get("value_proposition") else None,
        owner=UserResponse(
            id=(user or {}).get("_id", ""),
            email=(user or {}).get("email", ""),
            name=(user or {}).get("name", ""),
            role=(user or {}).get("role", "analyst"),
            avatar=(user or {}).get("avatar"),
            created_at=(user or {}).get("created_at", datetime.utcnow()),
        ),
        created_at=project.get("created_at", datetime.utcnow()),
        updated_at=project.get("updated_at", datetime.utcnow()),
        documents=None,
        requirements=None
    )
