from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field

from app.schemas.user import UserResponse
from app.schemas.document import DocumentResponse
from app.schemas.requirement import RequirementResponse


class ProjectBase(BaseModel):
    name: str = Field(..., min_length=3, max_length=255)
    client: str = Field(..., min_length=2, max_length=255)
    industry: str = Field(..., min_length=1, max_length=100)
    description: Optional[str] = None


class ProjectCreate(ProjectBase):
    deadline: datetime


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=3, max_length=255)
    client: Optional[str] = Field(None, min_length=2, max_length=255)
    industry: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = None
    deadline: Optional[datetime] = None
    status: Optional[str] = None
    win_probability: Optional[float] = None
    value_proposition: Optional[str] = None


class ProjectResponse(BaseModel):
    id: str
    name: str
    client: str
    industry: str
    description: Optional[str] = None
    status: str
    deadline: datetime
    win_probability: Optional[float] = None
    value_proposition: Optional[str] = None
    owner: UserResponse
    created_at: datetime
    updated_at: datetime
    documents: Optional[List[DocumentResponse]] = None
    requirements: Optional[List[RequirementResponse]] = None
    
    class Config:
        from_attributes = True


class ProjectListResponse(BaseModel):
    projects: List[ProjectResponse]
    total: int
    page: int
    per_page: int
