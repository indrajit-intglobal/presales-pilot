import logging
from datetime import datetime
from typing import List, Optional, Dict, Any
import uuid
from pymongo.database import Database

from app.services.websocket_manager import websocket_manager

logger = logging.getLogger(__name__)


async def create_notification(
    db: Database,
    user_id: str,
    notification_type: str,
    title: str,
    message: str,
    metadata: Optional[Dict[str, Any]] = None
) -> dict:
    """
    Create a notification, save it to the database, and send it via WebSocket.
    
    Args:
        db: MongoDB database instance
        user_id: ID of the user to notify
        notification_type: Type of notification (e.g., 'proposal_submitted')
        title: Notification title
        message: Notification message
        metadata: Additional metadata (draft_id, project_id, etc.)
    
    Returns:
        Created notification document
    """
    notification_id = str(uuid.uuid4())
    now = datetime.utcnow()
    
    notification_doc = {
        "_id": notification_id,
        "user_id": user_id,
        "type": notification_type,
        "title": title,
        "message": message,
        "metadata": metadata or {},
        "read": False,
        "created_at": now,
    }
    
    # Save to database
    db["notifications"].insert_one(notification_doc)
    logger.info(f"Created notification {notification_id} for user {user_id}: {title}")
    
    # Send via WebSocket
    await websocket_manager.send_notification(user_id, {
        "id": notification_id,
        "type": notification_type,
        "title": title,
        "message": message,
        "metadata": metadata or {},
        "read": False,
        "created_at": now.isoformat(),
    })
    
    return notification_doc


def get_user_notifications(
    db: Database,
    user_id: str,
    unread_only: bool = False,
    limit: int = 50
) -> List[dict]:
    """
    Get notifications for a user.
    
    Args:
        db: MongoDB database instance
        user_id: ID of the user
        unread_only: If True, only return unread notifications
        limit: Maximum number of notifications to return
    
    Returns:
        List of notification documents
    """
    query = {"user_id": user_id}
    if unread_only:
        query["read"] = False
    
    notifications = db["notifications"].find(query).sort("created_at", -1).limit(limit)
    return list(notifications)


def mark_as_read(db: Database, notification_id: str, user_id: str) -> bool:
    """
    Mark a notification as read.
    
    Args:
        db: MongoDB database instance
        notification_id: ID of the notification
        user_id: ID of the user (for authorization)
    
    Returns:
        True if successful, False otherwise
    """
    result = db["notifications"].update_one(
        {"_id": notification_id, "user_id": user_id},
        {"$set": {"read": True}}
    )
    
    if result.modified_count > 0:
        logger.info(f"Marked notification {notification_id} as read for user {user_id}")
        return True
    
    return False


def delete_notification(db: Database, notification_id: str, user_id: str) -> bool:
    """
    Delete a notification.
    
    Args:
        db: MongoDB database instance
        notification_id: ID of the notification
        user_id: ID of the user (for authorization)
    
    Returns:
        True if successful, False otherwise
    """
    result = db["notifications"].delete_one(
        {"_id": notification_id, "user_id": user_id}
    )
    
    if result.deleted_count > 0:
        logger.info(f"Deleted notification {notification_id} for user {user_id}")
        return True
    
    return False


def get_unread_count(db: Database, user_id: str) -> int:
    """
    Get count of unread notifications for a user.
    
    Args:
        db: MongoDB database instance
        user_id: ID of the user
    
    Returns:
        Count of unread notifications
    """
    count = db["notifications"].count_documents({
        "user_id": user_id,
        "read": False
    })
    return count
