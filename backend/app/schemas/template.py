from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field


class TemplateSectionCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    content: str = ""
    order: int = 0
    placeholders: List[str] = []


class TemplateSectionResponse(BaseModel):
    id: str
    title: str
    content: str
    order: int
    placeholders: List[str]
    
    class Config:
        from_attributes = True


class TemplateBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    industry: Optional[str] = None


class TemplateCreate(TemplateBase):
    sections: List[TemplateSectionCreate] = []


class TemplateUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    industry: Optional[str] = None
    sections: Optional[List[TemplateSectionCreate]] = None


class TemplateResponse(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    industry: Optional[str] = None
    sections: List[TemplateSectionResponse]
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True
