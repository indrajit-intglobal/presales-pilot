from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pymongo.database import Database

from app.database.mongo import get_db
from app.core.security import get_current_user_from_token
from app.schemas.message import (
    MessageCreate,
    MessageResponse,
    ConversationResponse,
    TypingIndicator
)
from app.services import chat_service

router = APIRouter()


@router.post("/messages", response_model=MessageResponse)
async def send_message(
    message: MessageCreate,
    current_user: dict = Depends(get_current_user_from_token),
    db: Database = Depends(get_db)
):
    """
    Send a chat message.
    Creates a new conversation if needed or sends to existing conversation.
    """
    try:
        # Validate that at least one of conversation_id or recipient_id is provided
        if not message.conversation_id and not message.recipient_id:
            raise HTTPException(
                status_code=400,
                detail="Either conversation_id or recipient_id must be provided"
            )
        
        # Send message
        message_doc = await chat_service.send_message(
            db=db,
            sender_id=current_user["sub"],
            sender_name=current_user.get("name", current_user.get("email", "Unknown")),
            sender_role=current_user.get("role", "analyst"),
            content=message.content,
            conversation_id=message.conversation_id,
            recipient_id=message.recipient_id,
            message_type=message.message_type
        )
        
        # Convert to response
        return MessageResponse(
            id=message_doc["_id"],
            conversation_id=message_doc["conversation_id"],
            sender_id=message_doc["sender_id"],
            sender_name=message_doc["sender_name"],
            sender_role=message_doc["sender_role"],
            content=message_doc["content"],
            message_type=message_doc["message_type"],
            read_by=message_doc["read_by"],
            created_at=message_doc["created_at"].isoformat(),
            is_own_message=True
        )
    
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to send message: {str(e)}")


@router.get("/messages", response_model=List[MessageResponse])
async def get_messages(
    conversation_id: str = Query(..., description="Conversation ID"),
    limit: int = Query(50, ge=1, le=100, description="Max number of messages"),
    before: Optional[str] = Query(None, description="Message ID to fetch before (for pagination)"),
    current_user: dict = Depends(get_current_user_from_token),
    db: Database = Depends(get_db)
):
    """
    Get message history for a conversation.
    Supports pagination using the 'before' parameter.
    """
    try:
        messages = await chat_service.get_conversation_messages(
            db=db,
            conversation_id=conversation_id,
            user_id=current_user["sub"],
            limit=limit,
            before=before
        )
        
        # Convert to response format
        return [
            MessageResponse(
                id=msg["_id"],
                conversation_id=msg["conversation_id"],
                sender_id=msg["sender_id"],
                sender_name=msg["sender_name"],
                sender_role=msg["sender_role"],
                content=msg["content"],
                message_type=msg["message_type"],
                read_by=msg["read_by"],
                created_at=msg["created_at"].isoformat(),
                is_own_message=msg["sender_id"] == current_user["sub"]
            )
            for msg in messages
        ]
    
    except ValueError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch messages: {str(e)}")


@router.get("/conversations", response_model=List[ConversationResponse])
async def get_conversations(
    current_user: dict = Depends(get_current_user_from_token),
    db: Database = Depends(get_db)
):
    """
    Get all conversations for the current user.
    Returns list of conversations with participant info and unread count.
    """
    try:
        conversations = await chat_service.get_user_conversations(
            db=db,
            user_id=current_user["sub"]
        )
        
        return conversations
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch conversations: {str(e)}")


@router.patch("/messages/{message_id}/read")
async def mark_message_as_read(
    message_id: str,
    current_user: dict = Depends(get_current_user_from_token),
    db: Database = Depends(get_db)
):
    """
    Mark a message as read by the current user.
    Sends a read receipt to the sender via WebSocket.
    """
    try:
        success = await chat_service.mark_message_read(
            db=db,
            message_id=message_id,
            user_id=current_user["sub"]
        )
        
        if success:
            return {"message": "Message marked as read"}
        else:
            return {"message": "Message already marked as read"}
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to mark message as read: {str(e)}")


@router.post("/typing")
async def send_typing_indicator(
    typing: TypingIndicator,
    current_user: dict = Depends(get_current_user_from_token),
    db: Database = Depends(get_db)
):
    """
    Send typing indicator to conversation participants.
    """
    try:
        await chat_service.send_typing_indicator(
            db=db,
            conversation_id=typing.conversation_id,
            user_id=current_user["sub"],
            is_typing=typing.is_typing
        )
        
        return {"message": "Typing indicator sent"}
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to send typing indicator: {str(e)}")
