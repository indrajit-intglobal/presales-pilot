from typing import Optional, List, Any
from pydantic import BaseModel


class ExtractRequirementsRequest(BaseModel):
    project_id: str
    document_ids: Optional[List[str]] = None


class GenerateQuestionnaireRequest(BaseModel):
    project_id: str
    requirement_ids: Optional[List[str]] = None
    max_questions: int = 10


class GenerateProposalRequest(BaseModel):
    project_id: str
    template_id: Optional[str] = None
    sections: Optional[List[str]] = None
    include_case_studies: bool = True
    tone: str = "professional"


class RecommendCaseStudiesRequest(BaseModel):
    project_id: str
    max_results: int = 5
    industry_filter: Optional[str] = None


class GenerateValuePropRequest(BaseModel):
    project_id: str
    focus_areas: Optional[List[str]] = None


class GenerateTemplateRequest(BaseModel):
    name: str
    description: str


class AISuggestion(BaseModel):
    id: str
    type: str
    original_text: str
    suggested_text: str
    reason: str
    confidence: float
    applied: bool = False


class AIResponse(BaseModel):
    success: bool
    data: Any
    message: Optional[str] = None
    processing_time_ms: float
    model_used: str = "gemini-2.5-flash-lite"
