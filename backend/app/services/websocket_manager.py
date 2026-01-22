import logging
from typing import Dict, List
from fastapi import WebSocket
import json

logger = logging.getLogger(__name__)


class WebSocketManager:
    """Manages WebSocket connections for real-time notifications"""
    
    def __init__(self):
        # Dictionary mapping user_id to list of WebSocket connections
        # Supports multiple connections per user (multiple tabs/devices)
        self.active_connections: Dict[str, List[WebSocket]] = {}
    
    async def connect(self, user_id: str, websocket: WebSocket):
        """Register a new WebSocket connection for a user"""
        await websocket.accept()
        
        if user_id not in self.active_connections:
            self.active_connections[user_id] = []
        
        self.active_connections[user_id].append(websocket)
        logger.info(f"WebSocket connected for user {user_id}. Total connections: {len(self.active_connections[user_id])}")
    
    def disconnect(self, user_id: str, websocket: WebSocket):
        """Remove a WebSocket connection for a user"""
        if user_id in self.active_connections:
            try:
                self.active_connections[user_id].remove(websocket)
                logger.info(f"WebSocket disconnected for user {user_id}. Remaining connections: {len(self.active_connections[user_id])}")
                
                # Clean up empty lists
                if not self.active_connections[user_id]:
                    del self.active_connections[user_id]
            except ValueError:
                logger.warning(f"Attempted to disconnect non-existent WebSocket for user {user_id}")
    
    async def send_notification(self, user_id: str, notification_data: dict):
        """
        Send a notification to all active WebSocket connections for a user.
        
        Args:
            user_id: The ID of the user to send the notification to
            notification_data: The notification payload to send
        """
        if user_id not in self.active_connections:
            logger.debug(f"User {user_id} has no active WebSocket connections")
            return
        
        # List to track dead connections
        dead_connections = []
        
        # Send to all connections for this user
        for connection in self.active_connections[user_id]:
            try:
                await connection.send_json({
                    "type": "notification",
                    "data": notification_data
                })
                logger.debug(f"Sent notification to user {user_id}")
            except Exception as e:
                logger.error(f"Error sending notification to user {user_id}: {e}")
                dead_connections.append(connection)
        
        # Clean up dead connections
        for connection in dead_connections:
            self.disconnect(user_id, connection)
    
    async def send_chat_message(self, user_id: str, message_data: dict):
        """
        Send a chat message to all active WebSocket connections for a user.
        
        Args:
            user_id: The ID of the user to send the message to
            message_data: The chat message payload to send
        """
        if user_id not in self.active_connections:
            logger.debug(f"User {user_id} has no active WebSocket connections for chat")
            return
        
        # List to track dead connections
        dead_connections = []
        
        # Send to all connections for this user
        for connection in self.active_connections[user_id]:
            try:
                await connection.send_json({
                    "type": "chat_message",
                    "data": message_data
                })
                logger.debug(f"Sent chat message to user {user_id}")
            except Exception as e:
                logger.error(f"Error sending chat message to user {user_id}: {e}")
                dead_connections.append(connection)
        
        # Clean up dead connections
        for connection in dead_connections:
            self.disconnect(user_id, connection)
    
    async def broadcast_to_all(self, message_data: dict):
        """
        Broadcast a message to all connected users.
        
        Args:
            message_data: The message payload to broadcast
        """
        for user_id in list(self.active_connections.keys()):
            await self.send_notification(user_id, message_data)
    
    def get_active_users(self) -> List[str]:
        """Get list of user IDs with active connections"""
        return list(self.active_connections.keys())
    
    def get_connection_count(self, user_id: str) -> int:
        """Get number of active connections for a user"""
        return len(self.active_connections.get(user_id, []))


# Global WebSocket manager instance
websocket_manager = WebSocketManager()
