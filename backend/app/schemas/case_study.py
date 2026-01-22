from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field


class CaseStudyBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    client: str = Field(..., min_length=1, max_length=255)
    industry: str = Field(..., min_length=1, max_length=100)
    summary: str


class CaseStudyCreate(CaseStudyBase):
    metrics: List[str] = []
    tags: List[str] = []


class CaseStudyUpdate(BaseModel):
    title: Optional[str] = None
    client: Optional[str] = None
    industry: Optional[str] = None
    summary: Optional[str] = None
    metrics: Optional[List[str]] = None
    tags: Optional[List[str]] = None


class CaseStudyResponse(BaseModel):
    id: str
    title: str
    client: Optional[str] = None
    industry: str
    summary: str
    metrics: List[dict] = []
    tags: List[str] = []
    index_status: str
    relevance_score: Optional[float] = None
    source_draft_id: Optional[str] = None
    source_project_id: Optional[str] = None
    project_value: Optional[float] = None
    project_deadline: Optional[datetime] = None
    analyst_name: Optional[str] = None
    full_sections: List[dict] = []
    created_at: datetime
    
    class Config:
        from_attributes = True


class CaseStudyRecommendation(BaseModel):
    case_study: CaseStudyResponse
    relevance_score: float
    match_reasons: List[str]
