import time
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
import uuid
from datetime import datetime
import logging
from pymongo.database import Database

from app.database.mongo import get_db
from app.schemas.ai import (
    ExtractRequirementsRequest,
    GenerateQuestionnaireRequest,
    GenerateProposalRequest,
    RecommendCaseStudiesRequest,
    GenerateValuePropRequest,
    GenerateTemplateRequest,
    AIResponse,
)
from app.core.security import get_current_user_from_token
from app.core.rbac import require_permissions, Permission
from app.core.config import settings
from app.services.ai.requirement_extractor import extract_requirements_from_documents
from app.services.ai.questionnaire_generator import generate_questionnaire_from_requirements
from app.services.ai.proposal_generator import generate_proposal_sections
from app.services.ai.case_study_recommender import recommend_case_studies
from app.services.ai.value_prop_generator import generate_value_proposition
from app.services.ai.template_generator import generate_template_sections
from app.services.audit_service import create_audit_log

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/extract-requirements", response_model=AIResponse)
async def extract_requirements(
    request: ExtractRequirementsRequest,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.AI_EXTRACT_REQUIREMENTS))
):
    start_time = time.time()
    
    project = db["projects"].find_one({"_id": request.project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    if request.document_ids:
        documents = list(db["documents"].find({"_id": {"$in": request.document_ids}}))
    else:
        documents = list(db["documents"].find({"project_id": request.project_id}))

    if settings.DEBUG:
        logger.info(
            "[AI] extract-requirements project_id=%s documents=%s",
            request.project_id,
            len(documents),
        )
        logger.info(
            "[AI] extract-requirements docs_summary=%s",
            [
                {
                    "id": d.get("_id"),
                    "name": d.get("name"),
                    "status": d.get("status"),
                    "content_len": len(d.get("content") or ""),
                }
                for d in documents
            ],
        )
    
    if not documents:
        raise HTTPException(status_code=400, detail="No documents found for extraction")
    
    requirements = await extract_requirements_from_documents(documents, project, db)

    if settings.DEBUG:
        logger.info(
            "[AI] extract-requirements extracted=%s project_id=%s",
            len(requirements),
            request.project_id,
        )

    # If documents have content but extraction yielded nothing, return success with 0.
    # The frontend can show this message and allow retry without treating it as a hard failure.
    if len(requirements) == 0:
        any_with_content = any(bool((d.get("content") or "").strip()) for d in documents)
        if any_with_content and settings.DEBUG:
            logger.warning(
                "[AI] extract-requirements produced 0 results despite non-empty document text project_id=%s",
                request.project_id,
            )
    
    processing_time = (time.time() - start_time) * 1000
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="ai_extract_requirements",
        target_type="project",
        target_id=request.project_id,
        description=f"Extracted {len(requirements)} requirements"
    )
    
    return AIResponse(
        success=True,
        data={"requirements": requirements, "total": len(requirements)},
        message=f"Successfully extracted {len(requirements)} requirements",
        processing_time_ms=processing_time,
        model_used=settings.VERTEX_MODEL
    )


@router.post("/generate-questionnaire", response_model=AIResponse)
async def generate_questionnaire(
    request: GenerateQuestionnaireRequest,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.AI_GENERATE_QUESTIONNAIRE))
):
    start_time = time.time()

    project = db["projects"].find_one({"_id": request.project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")

    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    if request.requirement_ids:
        requirements = list(db["requirements"].find({"_id": {"$in": request.requirement_ids}}))
    else:
        requirements = list(db["requirements"].find({"project_id": request.project_id}))
    
    # Handle empty requirements case
    if not requirements:
        logger.warning(
            "[AI] generate-questionnaire: No requirements found for project_id=%s",
            request.project_id,
        )
        raise HTTPException(
            status_code=400, 
            detail="No requirements found. Please extract requirements from documents first."
        )
    
    if settings.DEBUG:
        logger.info(
            "[AI] generate-questionnaire project_id=%s requirements=%s max_questions=%s",
            request.project_id,
            len(requirements),
            request.max_questions,
        )
    
    # Fetch documents for context
    documents = list(db["documents"].find({"project_id": request.project_id}))
    
    try:
        questionnaire = await generate_questionnaire_from_requirements(
            requirements, project, request.max_questions, db, documents=documents
        )
    except Exception as e:
        logger.error(
            "[AI] generate-questionnaire failed project_id=%s error=%s",
            request.project_id,
            str(e),
            exc_info=True,
        )
        raise HTTPException(status_code=500, detail=f"Failed to generate questionnaire: {str(e)}")
    
    processing_time = (time.time() - start_time) * 1000
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="ai_generate_questionnaire",
        target_type="project",
        target_id=request.project_id,
        description=f"Generated questionnaire with {len(questionnaire.get('questions', []))} questions"
    )
    
    return AIResponse(
        success=True,
        data=questionnaire,
        message="Questionnaire generated successfully",
        processing_time_ms=processing_time,
        model_used=settings.VERTEX_MODEL
    )


@router.post("/generate-proposal", response_model=AIResponse)
async def generate_proposal(
    request: GenerateProposalRequest,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.AI_GENERATE_DRAFT))
):
    start_time = time.time()

    project = db["projects"].find_one({"_id": request.project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")

    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")

    requirements = list(db["requirements"].find({"project_id": request.project_id}))
    
    try:
        proposal_data = await generate_proposal_sections(
            project=project,
            requirements=requirements,
            template_id=request.template_id,
            include_case_studies=request.include_case_studies,
            tone=request.tone,
            db=db,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    draft_id = str(uuid.uuid4())
    now = datetime.utcnow()
    
    # Format sections with AI suggestions embedded
    sections_with_suggestions = []
    for section in proposal_data.get("sections", []):
        section_data = {
            "id": section.get("id", str(uuid.uuid4())),
            "title": section.get("title", ""),
            "content": section.get("content", ""),
            "order": section.get("order", 0),
            "word_count": section.get("word_count", 0),
            "status": section.get("status", "ai-generated"),
            "ai_suggestions": section.get("ai_suggestions", []),
            "linked_case_studies": section.get("linked_case_studies", []),
        }
        sections_with_suggestions.append(section_data)
    
    # Calculate version number (same logic as manual draft creation)
    latest_draft = db["drafts"].find_one(
        {"project_id": request.project_id},
        sort=[("version", -1)]
    )
    new_version = (latest_draft.get("version", 0) + 1) if latest_draft else 1
    
    draft_doc = {
        "_id": draft_id,
        "project_id": request.project_id,
        "title": f"Proposal - {project.get('name', '')}",
        "content": None,
        "sections_json": sections_with_suggestions,
        "status": "draft",
        "version": new_version,
        "word_count": proposal_data.get("total_word_count", 0),
        "confidence_score": proposal_data.get("confidence_score"),
        "linked_case_studies": proposal_data.get("linked_case_studies", []),
        "feedback": None,
        "submitted_at": None,
        "reviewed_at": None,
        "owner_id": current_user["sub"],
        "owner_name": current_user.get("name", current_user.get("email", "Unknown")),
        "created_at": now,
        "updated_at": now,
    }
    db["drafts"].insert_one(draft_doc)
    
    processing_time = (time.time() - start_time) * 1000
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="ai_generate_proposal",
        target_type="draft",
        target_id=draft_id,
        description=f"Generated proposal draft for project: {project.get('name', '')}",
        metadata={"project_id": request.project_id}
    )
    
    return AIResponse(
        success=True,
        data={
            "draft_id": draft_id,
            "sections": proposal_data.get("sections", []),
            "confidence_score": proposal_data.get("confidence_score"),
            "word_count": proposal_data.get("total_word_count", 0)
        },
        message="Proposal generated successfully",
        processing_time_ms=processing_time,
        model_used=settings.VERTEX_MODEL
    )


@router.post("/recommend-case-studies", response_model=AIResponse)
async def recommend_case_studies_endpoint(
    request: RecommendCaseStudiesRequest,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.AI_RECOMMEND_CASE_STUDIES))
):
    start_time = time.time()

    project = db["projects"].find_one({"_id": request.project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")

    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")

    requirements = list(db["requirements"].find({"project_id": request.project_id}))
    
    recommendations = await recommend_case_studies(
        project=project,
        requirements=requirements,
        max_results=request.max_results,
        industry_filter=request.industry_filter,
        db=db
    )
    
    processing_time = (time.time() - start_time) * 1000
    
    return AIResponse(
        success=True,
        data={"recommendations": recommendations},
        message=f"Found {len(recommendations)} relevant case studies",
        processing_time_ms=processing_time,
        model_used=settings.VERTEX_MODEL
    )


@router.post("/generate-value-proposition", response_model=AIResponse)
async def generate_value_prop(
    request: GenerateValuePropRequest,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.AI_GENERATE_VALUE_PROP))
):
    start_time = time.time()

    project = db["projects"].find_one({"_id": request.project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")

    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")

    requirements = list(db["requirements"].find({"project_id": request.project_id}))
    
    value_prop = await generate_value_proposition(
        project=project,
        requirements=requirements,
        focus_areas=request.focus_areas,
        db=db
    )
    
    # Save the value proposition to the project for use in proposal generation
    if value_prop.get("value_proposition"):
        from datetime import datetime
        db["projects"].update_one(
            {"_id": request.project_id},
            {
                "$set": {
                    "value_proposition": value_prop.get("value_proposition"),
                    "value_proposition_focus_areas": request.focus_areas,
                    "value_proposition_generated_at": datetime.utcnow(),
                    "updated_at": datetime.utcnow()
                }
            }
        )
        logger.info(f"[AI] Saved value proposition to project {request.project_id}")
    
    processing_time = (time.time() - start_time) * 1000
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="ai_generate_value_prop",
        target_type="project",
        target_id=request.project_id,
        description="Generated and saved value proposition"
    )
    
    return AIResponse(
        success=True,
        data=value_prop,
        message="Value proposition generated and saved successfully",
        processing_time_ms=processing_time,
        model_used=settings.VERTEX_MODEL
    )

@router.post("/generate-template", response_model=AIResponse)
async def generate_template(
    request: GenerateTemplateRequest,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.TEMPLATE_MANAGE))
):
    start_time = time.time()
    
    try:
        sections = await generate_template_sections(request.name, request.description)
    except Exception as e:
         logger.error(f"[AI] generate-template failed: {e}", exc_info=True)
         raise HTTPException(status_code=500, detail=str(e))
    
    processing_time = (time.time() - start_time) * 1000
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="ai_generate_template",
        target_type="template",
        target_id="new",
        description=f"Generated template structure for: {request.name}"
    )
    
    return AIResponse(
        success=True,
        data={"sections": sections},
        message=f"Generated {len(sections)} template sections",
        processing_time_ms=processing_time,
        model_used=settings.VERTEX_MODEL
    )


@router.post("/recalculate-win-probability/{project_id}", response_model=AIResponse)
async def recalculate_win_probability(
    project_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.AI_EXTRACT_REQUIREMENTS))
):
    """Manually recalculate win probability for a project."""
    start_time = time.time()
    
    project = db["projects"].find_one({"_id": project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    try:
        from app.services.ai.win_probability_analyzer import calculate_win_probability
        
        requirements = list(db["requirements"].find({"project_id": project_id}))
        result = await calculate_win_probability(project, requirements, db)
        
        db["projects"].update_one(
            {"_id": project_id},
            {"$set": {
                "win_probability": result["win_probability"],
                "win_probability_factors": result.get("factors"),
                "win_probability_rationale": result.get("rationale"),
                "updated_at": datetime.utcnow()
            }}
        )
        
        processing_time = (time.time() - start_time) * 1000
        
        await create_audit_log(
            db=db,
            actor_id=current_user["sub"],
            action="ai_recalculate_win_probability",
            target_type="project",
            target_id=project_id,
            description=f"Recalculated win probability: {result['win_probability']}%"
        )
        
        return AIResponse(
            success=True,
            data={
                "win_probability": result["win_probability"],
                "confidence": result.get("confidence"),
                "factors": result.get("factors"),
                "rationale": result.get("rationale")
            },
            message=f"Win probability calculated: {result['win_probability']}%",
            processing_time_ms=processing_time,
            model_used=settings.VERTEX_MODEL
        )
        
    except Exception as e:
        logger.error(f"[AI] recalculate-win-probability failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))

