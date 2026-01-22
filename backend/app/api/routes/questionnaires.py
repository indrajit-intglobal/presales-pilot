from typing import List
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.database import Database

from app.database.mongo import get_db
from app.schemas.questionnaire import QuestionnaireCreate, QuestionnaireResponse, QuestionResponse
from app.core.security import get_current_user_from_token
from app.core.rbac import require_permissions, Permission

router = APIRouter()


@router.get("/project/{project_id}", response_model=List[QuestionnaireResponse])
async def list_project_questionnaires(
    project_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_VIEW))
):
    project = db["projects"].find_one({"_id": project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    questionnaires = db["questionnaires"].find({"project_id": project_id}).sort("created_at", -1)
    return [_build_questionnaire_response(q) for q in questionnaires]


@router.get("/{questionnaire_id}", response_model=QuestionnaireResponse)
async def get_questionnaire(
    questionnaire_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_VIEW))
):
    questionnaire = db["questionnaires"].find_one({"_id": questionnaire_id})
    if questionnaire is None:
        raise HTTPException(status_code=404, detail="Questionnaire not found")
    
    project = db["projects"].find_one({"_id": questionnaire.get("project_id")})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    return _build_questionnaire_response(questionnaire)


@router.post("/{questionnaire_id}/responses")
async def update_questionnaire_responses(
    questionnaire_id: str,
    responses: dict,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_EDIT))
):
    questionnaire = db["questionnaires"].find_one({"_id": questionnaire_id})
    if questionnaire is None:
        raise HTTPException(status_code=404, detail="Questionnaire not found")
    
    project = db["projects"].find_one({"_id": questionnaire.get("project_id")})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")

    db["questionnaires"].update_one(
        {"_id": questionnaire_id},
        {"$set": {"responses_json": responses, "updated_at": datetime.utcnow()}}
    )
    
    return {"message": "Responses updated successfully", "questionnaire_id": questionnaire_id}


@router.delete("/{questionnaire_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_questionnaire(
    questionnaire_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_EDIT))
):
    questionnaire = db["questionnaires"].find_one({"_id": questionnaire_id})
    if questionnaire is None:
        raise HTTPException(status_code=404, detail="Questionnaire not found")
    
    project = db["projects"].find_one({"_id": questionnaire.get("project_id")})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")

    db["questionnaires"].delete_one({"_id": questionnaire_id})
    return None


def _build_questionnaire_response(questionnaire: dict) -> QuestionnaireResponse:
    questions = []
    for i, q in enumerate(questionnaire.get("questions_json") or []):
        questions.append(QuestionResponse(
            id=q.get("id", str(i)),
            question=q.get("question", ""),
            type=q.get("type", "text"),
            category=q.get("category", "General"),
            required=q.get("required", True),
            options=q.get("options"),
            order=q.get("order", i),
            answer=q.get("answer")
        ))
    
    return QuestionnaireResponse(
        id=questionnaire.get("_id"),
        project_id=questionnaire.get("project_id"),
        title=questionnaire.get("title"),
        questions=questions,
        created_at=questionnaire.get("created_at", datetime.utcnow()),
        updated_at=questionnaire.get("updated_at", datetime.utcnow())
    )
