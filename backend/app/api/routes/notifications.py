from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pymongo.database import Database

from app.database.mongo import get_db
from app.schemas.notification import NotificationResponse, NotificationUpdate, UnreadCountResponse
from app.core.security import get_current_user_from_token
from app.services import notification_service

router = APIRouter()


@router.get("", response_model=List[NotificationResponse])
async def list_notifications(
    unread_only: bool = Query(False, description="Return only unread notifications"),
    limit: int = Query(50, ge=1, le=100, description="Maximum number of notifications to return"),
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user_from_token)
):
    """Get notifications for the current user"""
    notifications = notification_service.get_user_notifications(
        db=db,
        user_id=current_user["sub"],
        unread_only=unread_only,
        limit=limit
    )
    
    return [
        NotificationResponse(
            id=n["_id"],
            user_id=n["user_id"],
            type=n["type"],
            title=n["title"],
            message=n["message"],
            metadata=n.get("metadata"),
            read=n["read"],
            created_at=n["created_at"]
        )
        for n in notifications
    ]


@router.get("/unread-count", response_model=UnreadCountResponse)
async def get_unread_count(
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user_from_token)
):
    """Get count of unread notifications for the current user"""
    count = notification_service.get_unread_count(
        db=db,
        user_id=current_user["sub"]
    )
    return UnreadCountResponse(count=count)


@router.patch("/{notification_id}/read", status_code=status.HTTP_204_NO_CONTENT)
async def mark_notification_as_read(
    notification_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user_from_token)
):
    """Mark a notification as read"""
    success = notification_service.mark_as_read(
        db=db,
        notification_id=notification_id,
        user_id=current_user["sub"]
    )
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found"
        )
    
    return None


@router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_notification(
    notification_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user_from_token)
):
    """Delete a notification"""
    success = notification_service.delete_notification(
        db=db,
        notification_id=notification_id,
        user_id=current_user["sub"]
    )
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found"
        )
    
    return None
