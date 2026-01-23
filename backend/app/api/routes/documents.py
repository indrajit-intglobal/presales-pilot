import os
import uuid
import aiofiles
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, BackgroundTasks
from datetime import datetime
from pymongo.database import Database

from app.database.mongo import get_db
from app.schemas.document import DocumentResponse, DocumentUploadResponse
from app.core.security import get_current_user_from_token
from app.core.rbac import require_permissions, Permission
from app.core.config import settings
from app.services.document_processor import process_document
from app.services.audit_service import create_audit_log

router = APIRouter()


@router.post("/upload", response_model=DocumentUploadResponse)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    project_id: str = Form(...),
    document_type: str = Form("rfp"),
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.DOCUMENT_UPLOAD))
):
    project = db["projects"].find_one({"_id": project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    max_size = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    content = await file.read()
    if len(content) > max_size:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File too large. Maximum size is {settings.MAX_UPLOAD_SIZE_MB}MB"
        )
    
    os.makedirs(settings.UPLOAD_DIRECTORY, exist_ok=True)
    file_ext = os.path.splitext(file.filename)[1]
    file_id = str(uuid.uuid4())
    file_path = os.path.join(settings.UPLOAD_DIRECTORY, f"{file_id}{file_ext}")
    
    async with aiofiles.open(file_path, 'wb') as f:
        await f.write(content)

    if document_type not in ["rfp", "proposal", "questionnaire", "case-study"]:
        document_type = "rfp"

    document_id = str(uuid.uuid4())
    now = datetime.utcnow()
    document_doc = {
        "_id": document_id,
        "project_id": project_id,
        "name": file.filename,
        "type": document_type,
        "content": None,
        "file_path": file_path,
        "file_size": len(content),
        "mime_type": file.content_type,
        "embedding_id": None,
        "status": "processing",
        "uploaded_at": now,
        "processed_at": None,
    }
    db["documents"].insert_one(document_doc)

    # Background task will open its own Mongo connection
    background_tasks.add_task(process_document, document_id, file_path)
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="upload",
        target_type="document",
        target_id=document_id,
        description=f"Uploaded document: {file.filename}",
        metadata={"project_id": project_id}
    )
    
    return DocumentUploadResponse(
        id=document_id,
        name=file.filename,
        status="processing",
        message="Document uploaded successfully. Processing in background."
    )


@router.get("", response_model=list)
async def list_all_documents(
    page: int = 1,
    per_page: int = 50,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.DOCUMENT_VIEW))
):
    """List all documents across all projects (for Knowledge Base)"""
    # Managers can see all docs, analysts see only their projects
    if current_user.get("role") == "manager":
        cursor = db["documents"].find().sort("uploaded_at", -1).skip((page - 1) * per_page).limit(per_page)
    else:
        # Get user's project IDs
        user_projects = db["projects"].find({"owner_id": current_user["sub"]}, {"_id": 1})
        project_ids = [p["_id"] for p in user_projects]
        cursor = db["documents"].find({"project_id": {"$in": project_ids}}).sort("uploaded_at", -1).skip((page - 1) * per_page).limit(per_page)
    
    results = []
    for doc in cursor:
        # Get project info for industry
        project = db["projects"].find_one({"_id": doc.get("project_id")})
        results.append({
            "id": doc.get("_id"),
            "name": doc.get("name"),
            "type": doc.get("type", "rfp"),
            "industry": project.get("industry", "General") if project else "General",
            "project_name": project.get("name", "Unknown") if project else "Unknown",
            "project_id": doc.get("project_id"),
            "status": doc.get("status", "processing"),
            "size": f"{(doc.get('file_size') or 0) / 1024:.1f} KB" if doc.get("file_size") else "0 B",
            "uploaded_at": doc.get("uploaded_at", datetime.utcnow()).isoformat() if doc.get("uploaded_at") else None,
            "tags": doc.get("tags", []),
        })
    return results


@router.get("/{document_id}", response_model=DocumentResponse)
async def get_document(
    document_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.DOCUMENT_VIEW))
):
    document = db["documents"].find_one({"_id": document_id})
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")
    
    project = db["projects"].find_one({"_id": document.get("project_id")})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")

    # Keep response shape stable
    return DocumentResponse(
        id=document.get("_id"),
        name=document.get("name"),
        type=document.get("type", "rfp"),
        status=document.get("status", "processing"),
        size=(f"{(document.get('file_size') or 0) / 1024:.1f} KB" if document.get("file_size") else "0 B"),
        uploaded_at=document.get("uploaded_at", datetime.utcnow()),
    )


@router.get("/{document_id}/content")
async def get_document_content(
    document_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.DOCUMENT_VIEW))
):
    document = db["documents"].find_one({"_id": document_id})
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")

    project = db["projects"].find_one({"_id": document.get("project_id")})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")

    return {
        "id": document.get("_id"),
        "project_id": document.get("project_id"),
        "name": document.get("name"),
        "type": document.get("type", "rfp"),
        "status": document.get("status", "processing"),
        "content": document.get("content") or "",
        "error_message": document.get("error_message"),
        "uploaded_at": document.get("uploaded_at"),
        "processed_at": document.get("processed_at"),
    }


@router.get("/project/{project_id}")
async def list_project_documents(
    project_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.DOCUMENT_VIEW))
):
    project = db["projects"].find_one({"_id": project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    
    if current_user.get("role") != "manager" and project.get("owner_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    documents = db["documents"].find({"project_id": project_id}).sort("uploaded_at", -1)
    return [
        DocumentResponse(
            id=d.get("_id"),
            name=d.get("name"),
            type=d.get("type", "rfp"),
            status=d.get("status", "processing"),
            size=(f"{(d.get('file_size') or 0) / 1024:.1f} KB" if d.get("file_size") else "0 B"),
            uploaded_at=d.get("uploaded_at", datetime.utcnow()),
        )
        for d in documents
    ]


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    document_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.DOCUMENT_DELETE))
):
    document = db["documents"].find_one({"_id": document_id})
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")
    
    if document.get("file_path") and os.path.exists(document["file_path"]):
        os.remove(document["file_path"])
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="delete",
        target_type="document",
        target_id=document_id,
        description=f"Deleted document: {document.get('name', '')}",
        metadata={"project_id": document.get("project_id")}
    )
    
    db["documents"].delete_one({"_id": document_id})
    return None
