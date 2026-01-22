from typing import Optional
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field


class UserBase(BaseModel):
    email: EmailStr
    name: str = Field(..., min_length=2, max_length=255)


class UserCreate(UserBase):
    password: str = Field(..., min_length=6)
    role: str = "analyst"


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    role: str
    avatar: Optional[str] = None
    created_at: datetime
    
    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: Optional[int] = None
    user: UserResponse


class UserProfileUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=255)
    avatar: Optional[str] = Field(None, max_length=500)
    title: Optional[str] = Field(None, max_length=255)
    department: Optional[str] = Field(None, max_length=255)
    bio: Optional[str] = Field(None, max_length=1000)
    phone: Optional[str] = Field(None, max_length=50)


class NotificationPreferences(BaseModel):
    email_notifications: bool = True
    proposal_updates: bool = True
    team_activity: bool = False
    weekly_digest: bool = False


class SecurityPreferences(BaseModel):
    two_factor_enabled: bool = False
    session_timeout_minutes: int = 60


class UserPreferences(BaseModel):
    notifications: NotificationPreferences = NotificationPreferences()
    security: SecurityPreferences = SecurityPreferences()


class UserPreferencesUpdate(BaseModel):
    notifications: Optional[NotificationPreferences] = None
    security: Optional[SecurityPreferences] = None


class UserCreateByAdmin(BaseModel):
    """Schema for admin to create a new user"""
    email: EmailStr
    name: str = Field(..., min_length=2, max_length=255)
    password: str = Field(..., min_length=6)
    role: str = Field(default="analyst", pattern="^(analyst|manager)$")


class UserRoleUpdate(BaseModel):
    """Schema for updating a user's role"""
    role: str = Field(..., pattern="^(analyst|manager)$")
