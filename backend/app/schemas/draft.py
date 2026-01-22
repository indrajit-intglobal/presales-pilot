from typing import Optional, List, Any
from datetime import datetime
from pydantic import BaseModel, Field


class ProposalSectionCreate(BaseModel):
    title: str
    content: str = ""
    order: int = 0
    status: str = "draft"


class DraftBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)


class DraftCreate(DraftBase):
    project_id: str
    template_id: Optional[str] = None
    sections: Optional[List[ProposalSectionCreate]] = None


class DraftUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    sections: Optional[List[dict]] = None
    status: Optional[str] = None


class DraftFeedback(BaseModel):
    feedback: Optional[str] = None


class ProposalSectionResponse(BaseModel):
    id: str
    title: str
    content: str
    order: int
    word_count: int
    status: str
    ai_suggestions: Optional[List[dict]] = None
    linked_case_studies: Optional[List[str]] = None
    last_edited: Optional[datetime] = None


class DraftResponse(BaseModel):
    id: str
    project_id: str
    title: str
    content: Optional[str] = None
    sections: List[ProposalSectionResponse]
    status: str
    version: int
    word_count: int
    confidence_score: Optional[float] = None
    linked_case_studies: List[Any] = []
    feedback: Optional[str] = None
    submitted_at: Optional[datetime] = None
    owner_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class DraftSubmitResponse(BaseModel):
    id: str
    status: str
    submitted_at: datetime
    message: str


class DraftApprovalResponse(BaseModel):
    id: str
    status: str
    reviewed_at: datetime
    feedback: Optional[str] = None
    message: str
