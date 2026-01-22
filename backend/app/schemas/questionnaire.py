from typing import Optional, List, Any
from datetime import datetime
from pydantic import BaseModel, Field


class QuestionCreate(BaseModel):
    question: str
    type: str = "text"
    category: str = "General"
    required: bool = True
    options: Optional[List[str]] = None
    order: int = 0


class QuestionnaireBase(BaseModel):
    title: str = Field(default="Discovery Questionnaire", max_length=255)


class QuestionnaireCreate(QuestionnaireBase):
    project_id: str
    questions: List[QuestionCreate]


class QuestionResponse(BaseModel):
    id: str
    question: str
    type: str
    category: str
    required: bool
    options: Optional[List[str]] = None
    order: int
    answer: Optional[str] = None


class QuestionnaireResponse(BaseModel):
    id: str
    project_id: str
    title: str
    questions: List[QuestionResponse]
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class QuestionnaireUpdateResponse(BaseModel):
    id: str
    question_id: str
    answer: str
    updated_at: datetime
