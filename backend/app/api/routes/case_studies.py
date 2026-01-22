from typing import Optional, List
from datetime import datetime
import uuid
from fastapi import APIRouter, Depends, HTTPException, status, Query, BackgroundTasks
from pymongo.database import Database

from app.database.mongo import get_db
from app.schemas.case_study import CaseStudyCreate, CaseStudyUpdate, CaseStudyResponse
from app.core.rbac import require_permissions, Permission
from app.services.rag_service import index_case_study
from app.services.audit_service import create_audit_log

router = APIRouter()


@router.get("", response_model=List[CaseStudyResponse])
async def list_case_studies(
    industry: Optional[str] = None,
    search: Optional[str] = None,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.KB_VIEW))
):
    filter_q: dict = {}
    if industry:
        filter_q["industry"] = industry
    if search:
        filter_q["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"client": {"$regex": search, "$options": "i"}},
            {"summary": {"$regex": search, "$options": "i"}},
        ]

    cursor = (
        db["case_studies"].find(filter_q)
        .sort("created_at", -1)
        .skip((page - 1) * per_page)
        .limit(per_page)
    )
    return [_build_case_study_response(cs) for cs in cursor]


@router.post("", response_model=CaseStudyResponse, status_code=status.HTTP_201_CREATED)
async def create_case_study(
    case_study_data: CaseStudyCreate,
    background_tasks: BackgroundTasks,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.KB_MANAGE))
):
    case_study_id = str(uuid.uuid4())
    now = datetime.utcnow()
    doc = {
        "_id": case_study_id,
        "title": case_study_data.title,
        "client": case_study_data.client,
        "industry": case_study_data.industry,
        "summary": case_study_data.summary,
        "metrics_json": case_study_data.metrics,
        "tags": case_study_data.tags,
        "embedding_id": None,
        "index_status": "processing",
        "relevance_score": None,
        "created_at": now,
        "updated_at": now,
    }
    db["case_studies"].insert_one(doc)

    background_tasks.add_task(index_case_study, case_study_id)
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="create",
        target_type="case_study",
        target_id=case_study_id,
        description=f"Created case study: {case_study_data.title}"
    )

    return _build_case_study_response(doc)


@router.get("/{case_study_id}", response_model=CaseStudyResponse)
async def get_case_study(
    case_study_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.KB_VIEW))
):
    case_study = db["case_studies"].find_one({"_id": case_study_id})
    if case_study is None:
        raise HTTPException(status_code=404, detail="Case study not found")
    
    return _build_case_study_response(case_study)


@router.patch("/{case_study_id}", response_model=CaseStudyResponse)
async def update_case_study(
    case_study_id: str,
    case_study_data: CaseStudyUpdate,
    background_tasks: BackgroundTasks,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.KB_MANAGE))
):
    case_study = db["case_studies"].find_one({"_id": case_study_id})
    if case_study is None:
        raise HTTPException(status_code=404, detail="Case study not found")
    
    update_data = case_study_data.model_dump(exclude_unset=True)
    content_changed = False

    update_doc: dict = {}
    for field, value in update_data.items():
        if field == "metrics":
            update_doc["metrics_json"] = value
            content_changed = True
        else:
            update_doc[field] = value
            if field in ["title", "summary"]:
                content_changed = True

    if content_changed:
        update_doc["index_status"] = "processing"
        background_tasks.add_task(index_case_study, case_study_id)

    update_doc["updated_at"] = datetime.utcnow()
    db["case_studies"].update_one({"_id": case_study_id}, {"$set": update_doc})
    case_study = db["case_studies"].find_one({"_id": case_study_id})
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="update",
        target_type="case_study",
        target_id=case_study_id,
        description=f"Updated case study: {case_study.get('title', '')}"
    )
    
    return _build_case_study_response(case_study)


@router.delete("/{case_study_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_case_study(
    case_study_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.KB_MANAGE))
):
    case_study = db["case_studies"].find_one({"_id": case_study_id})
    if case_study is None:
        raise HTTPException(status_code=404, detail="Case study not found")
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="delete",
        target_type="case_study",
        target_id=case_study_id,
        description=f"Deleted case study: {case_study.get('title', '')}"
    )

    db["case_studies"].delete_one({"_id": case_study_id})
    return None


def _build_case_study_response(case_study: dict) -> CaseStudyResponse:
    return CaseStudyResponse(
        id=case_study.get("_id"),
        title=case_study.get("title"),
        client=case_study.get("client"),
        industry=case_study.get("industry"),
        summary=case_study.get("summary"),
        metrics=case_study.get("metrics_json") or [],
        tags=case_study.get("tags") or [],
        index_status=case_study.get("index_status", "processing"),
        relevance_score=float(case_study.get("relevance_score")) if case_study.get("relevance_score") is not None else None,
        source_draft_id=case_study.get("source_draft_id"),
        source_project_id=case_study.get("source_project_id"),
        project_value=case_study.get("project_value"),
        project_deadline=case_study.get("project_deadline"),
        analyst_name=case_study.get("analyst_name"),
        full_sections=case_study.get("full_sections") or [],
        created_at=case_study.get("created_at", datetime.utcnow()),
    )
