from typing import Optional
from datetime import datetime
from pydantic import BaseModel, Field


class DocumentBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    type: str = "rfp"


class DocumentCreate(DocumentBase):
    project_id: str
    content: Optional[str] = None
    file_path: Optional[str] = None


class DocumentResponse(BaseModel):
    id: str
    name: str
    type: str
    status: str
    size: Optional[str] = None
    uploaded_at: datetime
    
    class Config:
        from_attributes = True
    
    @classmethod
    def from_orm_with_size(cls, doc):
        size = "0 B"
        if doc.file_size:
            s = doc.file_size
            for unit in ["B", "KB", "MB", "GB"]:
                if s < 1024:
                    size = f"{s:.1f} {unit}"
                    break
                s /= 1024
        return cls(
            id=doc.id,
            name=doc.name,
            type=doc.type.value if hasattr(doc.type, 'value') else doc.type,
            status=doc.status.value if hasattr(doc.status, 'value') else doc.status,
            size=size,
            uploaded_at=doc.uploaded_at,
        )


class DocumentUploadResponse(BaseModel):
    id: str
    name: str
    status: str
    message: str
