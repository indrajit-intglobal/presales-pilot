from typing import List, Optional
import hashlib
import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, Query, HTTPException, status
from pymongo.database import Database

from app.database.mongo import get_db
from app.schemas.user import (
    UserResponse, 
    UserProfileUpdate, 
    UserPreferences, 
    UserPreferencesUpdate,
    NotificationPreferences,
    SecurityPreferences,
    UserCreateByAdmin,
    UserRoleUpdate,
)
from app.core.security import get_current_user_from_token
from app.core.rbac import require_permissions, Permission
from app.services.audit_service import create_audit_log

router = APIRouter()


@router.get("/", response_model=List[UserResponse])
async def list_users(
    role: Optional[str] = Query(None, description="Filter users by role"),
    current_user: dict = Depends(get_current_user_from_token),
    db: Database = Depends(get_db)
):
    """
    List users, optionally filtered by role.
    """
    query = {}
    if role:
        query["role"] = role
    
    users_cursor = db["users"].find(query)
    users = []
    for user in users_cursor:
        users.append(UserResponse(
            id=user["_id"],
            email=user["email"],
            name=user.get("name", ""),
            role=user.get("role", "analyst"),
            avatar=user.get("avatar"),
            created_at=user.get("created_at"),
        ))
    return users


@router.post("/", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_user(
    user_data: UserCreateByAdmin,
    current_user: dict = Depends(require_permissions(Permission.USER_MANAGE)),
    db: Database = Depends(get_db)
):
    """
    Create a new user (managers only).
    """
    # Check if email already exists
    existing = db["users"].find_one({"email": user_data.email})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Hash password
    password_hash = hashlib.sha256(user_data.password.encode()).hexdigest()
    
    user_id = str(uuid.uuid4())
    now = datetime.utcnow()
    
    new_user = {
        "_id": user_id,
        "email": user_data.email,
        "name": user_data.name,
        "password_hash": password_hash,
        "role": user_data.role,
        "created_at": now,
        "updated_at": now,
    }
    
    db["users"].insert_one(new_user)
    
    # Audit log
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="user_created",
        description=f"Created user {user_data.email} with role {user_data.role}",
        target_type="user",
        target_id=user_id
    )
    
    return UserResponse(
        id=user_id,
        email=user_data.email,
        name=user_data.name,
        role=user_data.role,
        avatar=None,
        created_at=now
    )


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(
    user_id: str,
    current_user: dict = Depends(require_permissions(Permission.USER_MANAGE)),
    db: Database = Depends(get_db)
):
    """
    Delete a user (managers only). Cannot delete yourself.
    """
    # Prevent self-deletion
    if user_id == current_user["sub"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete your own account"
        )
    
    # Check user exists
    user = db["users"].find_one({"_id": user_id})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Delete user
    db["users"].delete_one({"_id": user_id})
    
    # Also delete their preferences
    db["user_preferences"].delete_one({"user_id": user_id})
    
    # Audit log
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="user_deleted",
        description=f"Deleted user {user.get('email')}",
        target_type="user",
        target_id=user_id
    )
    
    return None


@router.patch("/{user_id}/role", response_model=UserResponse)
async def update_user_role(
    user_id: str,
    role_data: UserRoleUpdate,
    current_user: dict = Depends(require_permissions(Permission.USER_MANAGE)),
    db: Database = Depends(get_db)
):
    """
    Update a user's role (managers only). Cannot change your own role.
    """
    # Prevent self-role-change
    if user_id == current_user["sub"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot change your own role"
        )
    
    # Find user
    user = db["users"].find_one({"_id": user_id})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    old_role = user.get("role", "analyst")
    
    # Update role
    db["users"].update_one(
        {"_id": user_id},
        {"$set": {"role": role_data.role, "updated_at": datetime.utcnow()}}
    )
    
    # Audit log
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="user_role_changed",
        description=f"Changed {user.get('email')} role from {old_role} to {role_data.role}",
        target_type="user",
        target_id=user_id
    )
    
    return UserResponse(
        id=user_id,
        email=user["email"],
        name=user.get("name", ""),
        role=role_data.role,
        avatar=user.get("avatar"),
        created_at=user.get("created_at")
    )

async def update_profile(
    profile_data: UserProfileUpdate,
    current_user: dict = Depends(get_current_user_from_token),
    db: Database = Depends(get_db)
):
    """
    Update current user's profile information.
    """
    user_id = current_user["sub"]
    
    # Build update document with only provided fields
    update_data = {}
    if profile_data.name is not None:
        update_data["name"] = profile_data.name
    if profile_data.avatar is not None:
        update_data["avatar"] = profile_data.avatar
    if profile_data.title is not None:
        update_data["title"] = profile_data.title
    if profile_data.department is not None:
        update_data["department"] = profile_data.department
    if profile_data.bio is not None:
        update_data["bio"] = profile_data.bio
    if profile_data.phone is not None:
        update_data["phone"] = profile_data.phone
    
    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields to update"
        )
    
    update_data["updated_at"] = datetime.utcnow()
    
    # Update user
    result = db["users"].update_one(
        {"_id": user_id},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Get updated user
    user = db["users"].find_one({"_id": user_id})
    
    # Create audit log
    await create_audit_log(
        db=db,
        actor_id=user_id,
        action="profile_updated",
        description=f"User {user['email']} updated profile"
    )
    
    return UserResponse(
        id=user["_id"],
        email=user["email"],
        name=user.get("name", ""),
        role=user.get("role", "analyst"),
        avatar=user.get("avatar"),
        created_at=user.get("created_at"),
    )


@router.get("/me/preferences", response_model=UserPreferences)
async def get_preferences(
    current_user: dict = Depends(get_current_user_from_token),
    db: Database = Depends(get_db)
):
    """
    Get current user's preferences.
    """
    user_id = current_user["sub"]
    
    prefs = db["user_preferences"].find_one({"user_id": user_id})
    
    if not prefs:
        # Return default preferences
        return UserPreferences()
    
    return UserPreferences(
        notifications=NotificationPreferences(**prefs.get("notifications", {})),
        security=SecurityPreferences(**prefs.get("security", {}))
    )


@router.patch("/me/preferences", response_model=UserPreferences)
async def update_preferences(
    preferences: UserPreferencesUpdate,
    current_user: dict = Depends(get_current_user_from_token),
    db: Database = Depends(get_db)
):
    """
    Update current user's preferences.
    """
    user_id = current_user["sub"]
    
    # Build update document
    update_data = {}
    if preferences.notifications is not None:
        update_data["notifications"] = preferences.notifications.model_dump()
    if preferences.security is not None:
        update_data["security"] = preferences.security.model_dump()
    
    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No preferences to update"
        )
    
    update_data["updated_at"] = datetime.utcnow()
    
    # Upsert preferences
    db["user_preferences"].update_one(
        {"user_id": user_id},
        {"$set": update_data, "$setOnInsert": {"user_id": user_id, "created_at": datetime.utcnow()}},
        upsert=True
    )
    
    # Get updated preferences
    prefs = db["user_preferences"].find_one({"user_id": user_id})
    
    return UserPreferences(
        notifications=NotificationPreferences(**prefs.get("notifications", {})),
        security=SecurityPreferences(**prefs.get("security", {}))
    )
