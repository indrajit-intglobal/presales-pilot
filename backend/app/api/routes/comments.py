"""
Comments API for proposal collaboration.
Supports threaded comments on proposal sections with @mentions and resolution tracking.
"""
from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from pymongo.database import Database
import uuid
import re

from app.database.mongo import get_db
from app.core.rbac import require_permissions, Permission
from app.services.audit_service import create_audit_log


router = APIRouter()


class CommentCreate(BaseModel):
    project_id: str
    draft_id: Optional[str] = None
    section_id: Optional[str] = None
    content: str
    parent_id: Optional[str] = None  # For replies


class CommentUpdate(BaseModel):
    content: str


class CommentResponse(BaseModel):
    id: str
    project_id: str
    draft_id: Optional[str]
    section_id: Optional[str]
    parent_id: Optional[str]
    author_id: str
    author_name: str
    content: str
    mentions: List[str]
    resolved: bool
    resolved_by: Optional[str]
    resolved_by_name: Optional[str]
    created_at: str
    updated_at: str
    replies: List["CommentResponse"] = []


def extract_mentions(content: str) -> List[str]:
    """Extract @mentioned usernames from content."""
    pattern = r'@(\w+)'
    return list(set(re.findall(pattern, content)))


def build_comment_response(comment: dict, db: Database, include_replies: bool = True) -> dict:
    """Build comment response with author info and optional replies."""
    author = db["users"].find_one({"_id": comment.get("author_id")})
    resolved_by_user = None
    if comment.get("resolved_by"):
        resolved_by_user = db["users"].find_one({"_id": comment.get("resolved_by")})
    
    response = {
        "id": comment.get("_id"),
        "project_id": comment.get("project_id"),
        "draft_id": comment.get("draft_id"),
        "section_id": comment.get("section_id"),
        "parent_id": comment.get("parent_id"),
        "author_id": comment.get("author_id"),
        "author_name": author.get("name") if author else "Unknown",
        "content": comment.get("content", ""),
        "mentions": comment.get("mentions", []),
        "resolved": comment.get("resolved", False),
        "resolved_by": comment.get("resolved_by"),
        "resolved_by_name": resolved_by_user.get("name") if resolved_by_user else None,
        "created_at": (comment.get("created_at") or datetime.utcnow()).isoformat(),
        "updated_at": (comment.get("updated_at") or datetime.utcnow()).isoformat(),
        "replies": []
    }
    
    if include_replies and not comment.get("parent_id"):
        # Fetch replies for top-level comments
        replies = db["comments"].find({"parent_id": comment.get("_id")}).sort("created_at", 1)
        response["replies"] = [build_comment_response(r, db, include_replies=False) for r in replies]
    
    return response


@router.get("/project/{project_id}", response_model=List[CommentResponse])
async def list_project_comments(
    project_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_VIEW))
):
    """Get all comments for a project (top-level only, with replies nested)."""
    project = db["projects"].find_one({"_id": project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    
    # Get top-level comments only
    comments = db["comments"].find({
        "project_id": project_id,
        "parent_id": None
    }).sort("created_at", -1)
    
    return [build_comment_response(c, db) for c in comments]


@router.get("/draft/{draft_id}/section/{section_id}", response_model=List[CommentResponse])
async def list_section_comments(
    draft_id: str,
    section_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.DOCUMENT_VIEW))
):
    """Get all comments for a specific proposal section."""
    comments = db["comments"].find({
        "draft_id": draft_id,
        "section_id": section_id,
        "parent_id": None
    }).sort("created_at", -1)
    
    return [build_comment_response(c, db) for c in comments]


@router.post("", response_model=CommentResponse, status_code=status.HTTP_201_CREATED)
async def create_comment(
    comment_data: CommentCreate,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_VIEW))
):
    """Create a new comment or reply."""
    # Validate project exists
    project = db["projects"].find_one({"_id": comment_data.project_id})
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    
    # If replying, validate parent exists
    if comment_data.parent_id:
        parent = db["comments"].find_one({"_id": comment_data.parent_id})
        if parent is None:
            raise HTTPException(status_code=404, detail="Parent comment not found")
    
    # Extract mentions
    mentions = extract_mentions(comment_data.content)
    
    now = datetime.utcnow()
    comment_id = str(uuid.uuid4())
    
    comment_doc = {
        "_id": comment_id,
        "project_id": comment_data.project_id,
        "draft_id": comment_data.draft_id,
        "section_id": comment_data.section_id,
        "parent_id": comment_data.parent_id,
        "author_id": current_user["sub"],
        "content": comment_data.content,
        "mentions": mentions,
        "resolved": False,
        "resolved_by": None,
        "created_at": now,
        "updated_at": now
    }
    
    db["comments"].insert_one(comment_doc)
    
    # Create audit log
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="comment_create",
        target_type="project",
        target_id=comment_data.project_id,
        description=f"Added comment{' (reply)' if comment_data.parent_id else ''}"
    )
    
    return build_comment_response(comment_doc, db)


@router.post("/{comment_id}/reply", response_model=CommentResponse, status_code=status.HTTP_201_CREATED)
async def reply_to_comment(
    comment_id: str,
    comment_data: CommentCreate,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_VIEW))
):
    """Reply to an existing comment."""
    parent = db["comments"].find_one({"_id": comment_id})
    if parent is None:
        raise HTTPException(status_code=404, detail="Comment not found")
    
    # Set parent_id to the comment we're replying to
    comment_data.parent_id = comment_id
    comment_data.project_id = parent.get("project_id")
    comment_data.draft_id = parent.get("draft_id")
    comment_data.section_id = parent.get("section_id")
    
    return await create_comment(comment_data, db, current_user)


@router.patch("/{comment_id}", response_model=CommentResponse)
async def update_comment(
    comment_id: str,
    update_data: CommentUpdate,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_VIEW))
):
    """Update a comment's content (author only)."""
    comment = db["comments"].find_one({"_id": comment_id})
    if comment is None:
        raise HTTPException(status_code=404, detail="Comment not found")
    
    if comment.get("author_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Can only edit your own comments")
    
    mentions = extract_mentions(update_data.content)
    
    db["comments"].update_one(
        {"_id": comment_id},
        {
            "$set": {
                "content": update_data.content,
                "mentions": mentions,
                "updated_at": datetime.utcnow()
            }
        }
    )
    
    updated = db["comments"].find_one({"_id": comment_id})
    return build_comment_response(updated, db)


@router.patch("/{comment_id}/resolve", response_model=CommentResponse)
async def resolve_comment(
    comment_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_VIEW))
):
    """Mark a comment thread as resolved."""
    comment = db["comments"].find_one({"_id": comment_id})
    if comment is None:
        raise HTTPException(status_code=404, detail="Comment not found")
    
    new_resolved = not comment.get("resolved", False)
    
    db["comments"].update_one(
        {"_id": comment_id},
        {
            "$set": {
                "resolved": new_resolved,
                "resolved_by": current_user["sub"] if new_resolved else None,
                "updated_at": datetime.utcnow()
            }
        }
    )
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="comment_resolve" if new_resolved else "comment_unresolve",
        target_type="comment",
        target_id=comment_id,
        description=f"{'Resolved' if new_resolved else 'Reopened'} comment thread"
    )
    
    updated = db["comments"].find_one({"_id": comment_id})
    return build_comment_response(updated, db)


@router.delete("/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_comment(
    comment_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.PROJECT_VIEW))
):
    """Delete a comment (author or manager only)."""
    comment = db["comments"].find_one({"_id": comment_id})
    if comment is None:
        raise HTTPException(status_code=404, detail="Comment not found")
    
    is_author = comment.get("author_id") == current_user["sub"]
    is_manager = current_user.get("role") == "manager"
    
    if not is_author and not is_manager:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Delete comment and all its replies
    db["comments"].delete_many({
        "$or": [
            {"_id": comment_id},
            {"parent_id": comment_id}
        ]
    })
    
    await create_audit_log(
        db=db,
        actor_id=current_user["sub"],
        action="comment_delete",
        target_type="comment",
        target_id=comment_id,
        description="Deleted comment"
    )
