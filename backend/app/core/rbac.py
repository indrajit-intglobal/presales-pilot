from enum import Enum
from typing import List, Set
from functools import wraps
from fastapi import HTTPException, status, Depends

from app.core.security import get_current_user_from_token


class UserRole(str, Enum):
    ANALYST = "analyst"
    MANAGER = "manager"


class Permission(str, Enum):
    # Project permissions
    PROJECT_CREATE = "project:create"
    PROJECT_VIEW = "project:view"
    PROJECT_VIEW_ALL = "project:view_all"
    PROJECT_EDIT = "project:edit"
    PROJECT_DELETE = "project:delete"
    
    # Document permissions
    DOCUMENT_UPLOAD = "document:upload"
    DOCUMENT_VIEW = "document:view"
    DOCUMENT_DELETE = "document:delete"
    
    # AI permissions
    AI_GENERATE_QUESTIONNAIRE = "ai:generate_questionnaire"
    AI_GENERATE_VALUE_PROP = "ai:generate_value_prop"
    AI_GENERATE_DRAFT = "ai:generate_draft"
    AI_EXTRACT_REQUIREMENTS = "ai:extract_requirements"
    AI_RECOMMEND_CASE_STUDIES = "ai:recommend_case_studies"
    
    # Draft permissions
    DRAFT_CREATE = "draft:create"
    DRAFT_EDIT = "draft:edit"
    DRAFT_SUBMIT = "draft:submit"
    DRAFT_APPROVE = "draft:approve"
    DRAFT_REJECT = "draft:reject"
    DRAFT_DELETE = "draft:delete"
    
    # Knowledge Base permissions
    KB_MANAGE = "kb:manage"
    KB_VIEW = "kb:view"
    
    # Template permissions
    TEMPLATE_MANAGE = "template:manage"
    TEMPLATE_VIEW = "template:view"
    
    # Analytics permissions
    ANALYTICS_VIEW = "analytics:view"
    
    # User management
    USER_MANAGE = "user:manage"


ROLE_PERMISSIONS: dict[UserRole, Set[Permission]] = {
    UserRole.ANALYST: {
        Permission.PROJECT_CREATE,
        Permission.PROJECT_VIEW,
        Permission.PROJECT_EDIT,
        Permission.PROJECT_DELETE,
        Permission.DOCUMENT_UPLOAD,
        Permission.DOCUMENT_VIEW,
        Permission.AI_GENERATE_QUESTIONNAIRE,
        Permission.AI_GENERATE_VALUE_PROP,
        Permission.AI_GENERATE_DRAFT,
        Permission.AI_EXTRACT_REQUIREMENTS,
        Permission.AI_RECOMMEND_CASE_STUDIES,
        Permission.DRAFT_CREATE,
        Permission.DRAFT_EDIT,
        Permission.DRAFT_SUBMIT,
        Permission.DRAFT_DELETE,
        Permission.KB_VIEW,
        Permission.TEMPLATE_VIEW,
    },
    UserRole.MANAGER: {
        Permission.PROJECT_VIEW,
        Permission.PROJECT_VIEW_ALL,
        Permission.PROJECT_EDIT,
        Permission.PROJECT_DELETE,
        Permission.DOCUMENT_VIEW,
        Permission.DOCUMENT_DELETE,
        Permission.AI_GENERATE_QUESTIONNAIRE,
        Permission.AI_GENERATE_VALUE_PROP,
        Permission.AI_EXTRACT_REQUIREMENTS,
        Permission.AI_RECOMMEND_CASE_STUDIES,
        Permission.DRAFT_APPROVE,
        Permission.DRAFT_REJECT,
        Permission.DRAFT_DELETE,
        Permission.KB_MANAGE,
        Permission.KB_VIEW,
        Permission.TEMPLATE_MANAGE,
        Permission.TEMPLATE_VIEW,
        Permission.ANALYTICS_VIEW,
        Permission.USER_MANAGE,
    },
}


def has_permission(role: UserRole, permission: Permission) -> bool:
    return permission in ROLE_PERMISSIONS.get(role, set())


def get_role_permissions(role: UserRole) -> Set[Permission]:
    return ROLE_PERMISSIONS.get(role, set())


class RBACChecker:
    def __init__(self, required_permissions: List[Permission]):
        self.required_permissions = required_permissions
    
    async def __call__(
        self, 
        current_user: dict = Depends(get_current_user_from_token)
    ) -> dict:
        user_role = UserRole(current_user.get("role", "analyst"))
        user_permissions = get_role_permissions(user_role)
        
        for permission in self.required_permissions:
            if permission not in user_permissions:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Insufficient permissions. Required: {permission.value}"
                )
        
        return current_user


def require_permissions(*permissions: Permission):
    return RBACChecker(list(permissions))


def require_role(*roles: UserRole):
    async def role_checker(
        current_user: dict = Depends(get_current_user_from_token)
    ) -> dict:
        user_role = current_user.get("role")
        if user_role not in [r.value for r in roles]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required roles: {[r.value for r in roles]}"
            )
        return current_user
    return role_checker
