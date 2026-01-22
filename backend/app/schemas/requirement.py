from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field


class RequirementBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: str
    category: str
    priority: str = "medium"
    source: Optional[str] = None


class RequirementCreate(RequirementBase):
    project_id: str
    confidence: float = 0.0


class RequirementResponse(BaseModel):
    id: str
    title: str
    description: str
    category: str
    priority: str
    confidence: float
    source: Optional[str] = None
    
    class Config:
        from_attributes = True


class RequirementExtractResponse(BaseModel):
    requirements: List[RequirementResponse]
    total: int
    processing_time_ms: float
