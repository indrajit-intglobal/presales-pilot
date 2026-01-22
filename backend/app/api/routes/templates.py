from typing import Optional, List
from datetime import datetime
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.database import Database

from app.database.mongo import get_db
from app.schemas.template import TemplateCreate, TemplateUpdate, TemplateResponse, TemplateSectionResponse
from app.core.rbac import require_permissions, Permission

router = APIRouter()


@router.get("", response_model=List[TemplateResponse])
async def list_templates(
    industry: Optional[str] = None,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.TEMPLATE_VIEW))
):
    filter_q: dict = {}
    if industry:
        filter_q["industry"] = industry

    templates = db["templates"].find(filter_q).sort("created_at", -1)
    return [_build_template_response(t) for t in templates]


@router.post("", response_model=TemplateResponse, status_code=status.HTTP_201_CREATED)
async def create_template(
    template_data: TemplateCreate,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.TEMPLATE_MANAGE))
):
    template_id = str(uuid.uuid4())
    now = datetime.utcnow()

    sections = []
    for i, section_data in enumerate(template_data.sections or []):
        sections.append(
            {
                "id": str(uuid.uuid4()),
                "title": section_data.title,
                "content": section_data.content,
                "order": section_data.order if section_data.order is not None else i,
                "placeholders": section_data.placeholders,
            }
        )

    doc = {
        "_id": template_id,
        "name": template_data.name,
        "description": template_data.description,
        "industry": template_data.industry,
        "sections": sorted(sections, key=lambda s: s.get("order", 0)),
        "created_at": now,
        "updated_at": now,
    }
    db["templates"].insert_one(doc)
    return _build_template_response(doc)


@router.get("/{template_id}", response_model=TemplateResponse)
async def get_template(
    template_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.TEMPLATE_VIEW))
):
    template = db["templates"].find_one({"_id": template_id})
    if template is None:
        raise HTTPException(status_code=404, detail="Template not found")

    return _build_template_response(template)


@router.patch("/{template_id}", response_model=TemplateResponse)
async def update_template(
    template_id: str,
    template_data: TemplateUpdate,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.TEMPLATE_MANAGE))
):
    template = db["templates"].find_one({"_id": template_id})
    if template is None:
        raise HTTPException(status_code=404, detail="Template not found")

    update_data = template_data.model_dump(exclude_unset=True)

    update_doc: dict = {}
    if "name" in update_data:
        update_doc["name"] = update_data["name"]
    if "description" in update_data:
        update_doc["description"] = update_data["description"]
    if "industry" in update_data:
        update_doc["industry"] = update_data["industry"]

    if "sections" in update_data and update_data["sections"] is not None:
        new_sections = []
        for i, section_data in enumerate(update_data["sections"]):
            new_sections.append(
                {
                    "id": str(uuid.uuid4()),
                    "title": section_data.title,
                    "content": section_data.content,
                    "order": section_data.order if section_data.order is not None else i,
                    "placeholders": section_data.placeholders,
                }
            )
        update_doc["sections"] = sorted(new_sections, key=lambda s: s.get("order", 0))

    update_doc["updated_at"] = datetime.utcnow()
    db["templates"].update_one({"_id": template_id}, {"$set": update_doc})
    template = db["templates"].find_one({"_id": template_id})
    return _build_template_response(template)


@router.delete("/{template_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_template(
    template_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_permissions(Permission.TEMPLATE_MANAGE))
):
    template = db["templates"].find_one({"_id": template_id})
    if template is None:
        raise HTTPException(status_code=404, detail="Template not found")

    db["templates"].delete_one({"_id": template_id})
    return None


def _build_template_response(template: dict) -> TemplateResponse:
    sections = template.get("sections") or []
    section_responses = [
        TemplateSectionResponse(
            id=s.get("id", ""),
            title=s.get("title", ""),
            content=s.get("content", ""),
            order=int(s.get("order", 0)),
            placeholders=s.get("placeholders") or [],
        )
        for s in sorted(sections, key=lambda x: x.get("order", 0))
    ]

    return TemplateResponse(
        id=template.get("_id"),
        name=template.get("name"),
        description=template.get("description"),
        industry=template.get("industry"),
        sections=section_responses,
        created_at=template.get("created_at", datetime.utcnow()),
        updated_at=template.get("updated_at", datetime.utcnow()),
    )
