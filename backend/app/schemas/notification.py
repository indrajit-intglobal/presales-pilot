from datetime import datetime
from typing import Optional, Dict, Any
from pydantic import BaseModel, Field


class NotificationCreate(BaseModel):
    """Internal schema for creating notifications"""
    user_id: str
    type: str
    title: str
    message: str
    metadata: Optional[Dict[str, Any]] = None


class NotificationResponse(BaseModel):
    """Response schema for notifications"""
    id: str
    user_id: str
    type: str
    title: str
    message: str
    metadata: Optional[Dict[str, Any]] = None
    read: bool
    created_at: datetime

    class Config:
        from_attributes = True


class NotificationUpdate(BaseModel):
    """Schema for updating notification read status"""
    read: bool = Field(default=True)


class UnreadCountResponse(BaseModel):
    """Response schema for unread count"""
    count: int
