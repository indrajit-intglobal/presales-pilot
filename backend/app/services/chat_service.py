import logging
from datetime import datetime
from typing import List, Optional
import uuid
from pymongo.database import Database

from app.services.websocket_manager import websocket_manager

logger = logging.getLogger(__name__)


async def get_or_create_conversation(
    db: Database,
    user1_id: str,
    user2_id: str
) -> str:
    """
    Get existing conversation between two users or create a new one.
    
    Args:
        db: MongoDB database instance
        user1_id: First user ID
        user2_id: Second user ID
        
    Returns:
        Conversation ID
    """
    # Sort IDs to ensure consistent conversation lookup
    participants = sorted([user1_id, user2_id])
    
    # Check if conversation already exists
    existing = db["conversations"].find_one({
        "participants": participants
    })
    
    if existing:
        return existing["_id"]
    
    # Create new conversation
    conversation_id = str(uuid.uuid4())
    conversation_doc = {
        "_id": conversation_id,
        "participants": participants,
        "last_message": None,
        "last_message_at": None,
        "created_at": datetime.utcnow(),
    }
    
    db["conversations"].insert_one(conversation_doc)
    logger.info(f"Created new conversation {conversation_id} between {user1_id} and {user2_id}")
    
    return conversation_id


async def send_message(
    db: Database,
    sender_id: str,
    sender_name: str,
    sender_role: str,
    content: str,
    conversation_id: Optional[str] = None,
    recipient_id: Optional[str] = None,
    message_type: str = "text"
) -> dict:
    """
    Create and send a chat message.
    
    Args:
        db: MongoDB database instance
        sender_id: ID of the user sending the message
        sender_name: Name of the sender
        sender_role: Role of the sender (analyst|manager)
        content: Message content
        conversation_id: Existing conversation ID (optional)
        recipient_id: Recipient user ID (for auto-creating conversation)
        message_type: Type of message (text|system)
        
    Returns:
        Created message document
    """
    # Get or create conversation
    if not conversation_id:
        if not recipient_id:
            raise ValueError("Either conversation_id or recipient_id must be provided")
        conversation_id = await get_or_create_conversation(db, sender_id, recipient_id)
    
    # Create message
    message_id = str(uuid.uuid4())
    now = datetime.utcnow()
    
    message_doc = {
        "_id": message_id,
        "conversation_id": conversation_id,
        "sender_id": sender_id,
        "sender_name": sender_name,
        "sender_role": sender_role,
        "content": content,
        "message_type": message_type,
        "read_by": [sender_id],  # Sender has read their own message
        "created_at": now,
    }
    
    # Save to database
    db["messages"].insert_one(message_doc)
    logger.info(f"Created message {message_id} in conversation {conversation_id}")
    
    # Update conversation last message
    db["conversations"].update_one(
        {"_id": conversation_id},
        {
            "$set": {
                "last_message": content[:100],  # Store first 100 chars
                "last_message_at": now,
            }
        }
    )
    
    # Get conversation participants to send to recipient
    conversation = db["conversations"].find_one({"_id": conversation_id})
    recipients = [p for p in conversation["participants"] if p != sender_id]
    
    # Broadcast via WebSocket to recipients
    message_data = {
        "id": message_id,
        "conversation_id": conversation_id,
        "sender_id": sender_id,
        "sender_name": sender_name,
        "sender_role": sender_role,
        "content": content,
        "message_type": message_type,
        "read_by": [sender_id],
        "created_at": now.isoformat(),
    }
    
    for recipient_id in recipients:
        await websocket_manager.send_chat_message(recipient_id, message_data)
    
    return message_doc


async def get_conversation_messages(
    db: Database,
    conversation_id: str,
    user_id: str,
    limit: int = 50,
    before: Optional[str] = None
) -> List[dict]:
    """
    Get messages from a conversation.
    
    Args:
        db: MongoDB database instance
        conversation_id: Conversation ID
        user_id: User ID (for authorization check)
        limit: Maximum number of messages to return
        before: Message ID to fetch messages before (for pagination)
        
    Returns:
        List of message documents
    """
    # Verify user is participant
    conversation = db["conversations"].find_one({"_id": conversation_id})
    if not conversation or user_id not in conversation["participants"]:
        raise ValueError("User not authorized for this conversation")
    
    # Build query
    query = {"conversation_id": conversation_id}
    if before:
        # Get timestamp of 'before' message
        before_msg = db["messages"].find_one({"_id": before})
        if before_msg:
            query["created_at"] = {"$lt": before_msg["created_at"]}
    
    # Fetch messages
    messages = db["messages"].find(query).sort("created_at", -1).limit(limit)
    messages_list = list(messages)
    
    # Reverse to get chronological order
    messages_list.reverse()
    
    return messages_list


async def mark_message_read(
    db: Database,
    message_id: str,
    user_id: str
) -> bool:
    """
    Mark a message as read by a user.
    
    Args:
        db: MongoDB database instance
        message_id: Message ID
        user_id: User ID
        
    Returns:
        True if successful
    """
    result = db["messages"].update_one(
        {
            "_id": message_id,
            "read_by": {"$ne": user_id}  # Only update if not already read
        },
        {
            "$addToSet": {"read_by": user_id}
        }
    )
    
    if result.modified_count > 0:
        logger.info(f"User {user_id} marked message {message_id} as read")
        
        # Send read receipt via WebSocket
        message = db["messages"].find_one({"_id": message_id})
        if message and message["sender_id"] != user_id:
            await websocket_manager.send_chat_message(
                message["sender_id"],
                {
                    "type": "read_receipt",
                    "message_id": message_id,
                    "user_id": user_id
                }
            )
        
        return True
    
    return False


async def get_user_conversations(
    db: Database,
    user_id: str
) -> List[dict]:
    """
    Get all conversations for a user.
    
    Args:
        db: MongoDB database instance
        user_id: User ID
        
    Returns:
        List of conversation documents with participant info
    """
    # Find conversations where user is a participant
    conversations = db["conversations"].find({
        "participants": user_id
    }).sort("last_message_at", -1)
    
    conversations_list = []
    
    for conv in conversations:
        # Get other participant
        other_participant_id = [p for p in conv["participants"] if p != user_id][0]
        other_user = db["users"].find_one({"_id": other_participant_id})
        
        if not other_user:
            continue
        
        # Count unread messages
        unread_count = db["messages"].count_documents({
            "conversation_id": conv["_id"],
            "sender_id": {"$ne": user_id},
            "read_by": {"$ne": user_id}
        })
        
        conversations_list.append({
            "id": conv["_id"],
            "participant": {
                "id": other_user["_id"],
                "name": other_user.get("name", other_user["email"]),
                "email": other_user["email"],
                "role": other_user.get("role", "analyst"),
                "avatar": other_user.get("avatar"),
            },
            "last_message": conv.get("last_message"),
            "last_message_at": conv.get("last_message_at").isoformat() if conv.get("last_message_at") else None,
            "unread_count": unread_count,
            "created_at": conv["created_at"].isoformat(),
        })
    
    return conversations_list


async def send_typing_indicator(
    db: Database,
    conversation_id: str,
    user_id: str,
    is_typing: bool
):
    """
    Send typing indicator to conversation participants.
    
    Args:
        db: MongoDB database instance
        conversation_id: Conversation ID
        user_id: User who is typing
        is_typing: Whether user is typing or stopped
    """
    # Get conversation
    conversation = db["conversations"].find_one({"_id": conversation_id})
    if not conversation or user_id not in conversation["participants"]:
        return
    
    # Get recipients (other participants)
    recipients = [p for p in conversation["participants"] if p != user_id]
    
    # Send typing indicator
    typing_data = {
        "type": "typing",
        "conversation_id": conversation_id,
        "user_id": user_id,
        "is_typing": is_typing
    }
    
    for recipient_id in recipients:
        await websocket_manager.send_chat_message(recipient_id, typing_data)
