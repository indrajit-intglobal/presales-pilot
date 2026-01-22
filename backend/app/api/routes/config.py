"""
Configuration endpoints.
"""
from typing import Dict, List, Any, Optional
from datetime import datetime
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.database import Database

from app.database.mongo import get_db
from app.core.config_data import get_industries, get_template_defaults, get_config, get_analytics_settings, get_rag_settings
from app.core.rbac import require_permissions, Permission
from app.core.security import get_current_user_from_token

router = APIRouter()


class AnalyticsSettings(BaseModel):
    avg_project_value: Optional[int] = Field(None, ge=0, description="Average project value in dollars")
    currency: Optional[str] = Field(None, max_length=3, description="Currency code")


class RAGSettings(BaseModel):
    embedding_model: Optional[str] = Field(None, description="Embedding model name")
    top_k: Optional[int] = Field(None, ge=1, le=20, description="Number of results to retrieve")
    auto_reindex: Optional[bool] = Field(None, description="Auto-reindex on document upload")


class OrganizationSettings(BaseModel):
    company_name: Optional[str] = Field(None, max_length=200, description="Company name for proposals")
    tagline: Optional[str] = Field(None, max_length=500, description="Company tagline or description")
    contact_email: Optional[str] = Field(None, max_length=100, description="Contact email")
    contact_phone: Optional[str] = Field(None, max_length=50, description="Contact phone")
    address: Optional[str] = Field(None, max_length=500, description="Company address")


@router.get("/industries", response_model=List[str])
async def list_industries():
    """
    Get list of supported industries.
    """
    return get_industries()


@router.get("/templates/defaults", response_model=Dict[str, Any])
async def get_default_template():
    """
    Get default template structure with sections and placeholders.
    """
    return get_template_defaults()


@router.get("/", response_model=Dict[str, Any])
async def get_all_config():
    """
    Get all configuration data.
    """
    return get_config()


@router.get("/analytics", response_model=Dict[str, Any])
async def get_analytics_config(
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user_from_token)
):
    """
    Get analytics configuration (avg project value, etc).
    Returns stored config or defaults.
    """
    stored = db["app_config"].find_one({"_id": "analytics"})
    if stored:
        return {k: v for k, v in stored.items() if k != "_id"}
    return get_analytics_settings()


@router.patch("/analytics", response_model=Dict[str, Any])
async def update_analytics_config(
    settings: AnalyticsSettings,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.USER_MANAGE))
):
    """
    Update analytics configuration (managers only).
    """
    # Get current settings
    current = db["app_config"].find_one({"_id": "analytics"})
    if not current:
        current = get_analytics_settings()
    
    # Build update
    update_data = {k: v for k, v in settings.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No fields to update")
    
    update_data["updated_at"] = datetime.utcnow()
    
    # Upsert
    db["app_config"].update_one(
        {"_id": "analytics"},
        {"$set": update_data},
        upsert=True
    )
    
    result = db["app_config"].find_one({"_id": "analytics"})
    return {k: v for k, v in result.items() if k != "_id"}


@router.get("/rag", response_model=Dict[str, Any])
async def get_rag_config(
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.USER_MANAGE))
):
    """
    Get RAG configuration (managers only).
    """
    stored = db["app_config"].find_one({"_id": "rag"})
    if stored:
        return {k: v for k, v in stored.items() if k != "_id"}
    return get_rag_settings()


@router.patch("/rag", response_model=Dict[str, Any])
async def update_rag_config(
    settings: RAGSettings,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.USER_MANAGE))
):
    """
    Update RAG configuration (managers only).
    """
    # Get current settings
    current = db["app_config"].find_one({"_id": "rag"})
    if not current:
        current = get_rag_settings()
    
    # Build update
    update_data = {k: v for k, v in settings.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No fields to update")
    
    update_data["updated_at"] = datetime.utcnow()
    
    # Upsert
    db["app_config"].update_one(
        {"_id": "rag"},
        {"$set": update_data},
        upsert=True
    )
    
    result = db["app_config"].find_one({"_id": "rag"})
    return {k: v for k, v in result.items() if k != "_id"}


@router.get("/organization", response_model=Dict[str, Any])
async def get_organization_config(
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user_from_token)
):
    """
    Get organization settings (company details for proposals).
    Accessible by all authenticated users.
    """
    stored = db["app_config"].find_one({"_id": "organization"})
    if stored:
        return {k: v for k, v in stored.items() if k != "_id"}
    # Return defaults
    return {
        "company_name": "Your Company Name",
        "tagline": "",
        "contact_email": "",
        "contact_phone": "",
        "address": ""
    }


@router.patch("/organization", response_model=Dict[str, Any])
async def update_organization_config(
    settings: OrganizationSettings,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.USER_MANAGE))
):
    """
    Update organization settings (managers only).
    """
    # Get current settings
    current = db["app_config"].find_one({"_id": "organization"})
    if not current:
        current = {
            "company_name": "Your Company Name",
            "tagline": "",
            "contact_email": "",
            "contact_phone": "",
            "address": ""
        }
    
    # Build update
    update_data = {k: v for k, v in settings.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No fields to update")
    
    update_data["updated_at"] = datetime.utcnow()
    
    # Upsert
    db["app_config"].update_one(
        {"_id": "organization"},
        {"$set": update_data},
        upsert=True
    )
    
    result = db["app_config"].find_one({"_id": "organization"})
    return {k: v for k, v in result.items() if k != "_id"}
