from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


class MessageCreate(BaseModel):
    """Schema for creating a new message"""
    conversation_id: Optional[str] = None
    recipient_id: Optional[str] = None  # For 1-on-1, auto-create conversation
    content: str = Field(..., min_length=1, max_length=5000)
    message_type: str = "text"


class MessageResponse(BaseModel):
    """Schema for message response"""
    id: str
    conversation_id: str
    sender_id: str
    sender_name: str
    sender_role: str
    content: str
    message_type: str
    read_by: List[str]
    created_at: str
    is_own_message: bool = False

    class Config:
        from_attributes = True


class ConversationParticipant(BaseModel):
    """Participant information in a conversation"""
    id: str
    name: str
    email: str
    role: str
    avatar: Optional[str] = None


class ConversationResponse(BaseModel):
    """Schema for conversation response"""
    id: str
    participant: ConversationParticipant
    last_message: Optional[str] = None
    last_message_at: Optional[str] = None
    unread_count: int = 0
    created_at: str

    class Config:
        from_attributes = True


class TypingIndicator(BaseModel):
    """Schema for typing indicator"""
    conversation_id: str
    user_id: str
    is_typing: bool


class ReadReceipt(BaseModel):
    """Schema for read receipt"""
    message_id: str
    user_id: str
