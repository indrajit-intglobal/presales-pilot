import json
import uuid
from typing import List, Dict, Any
from datetime import datetime
from pymongo.database import Database
import logging
import re

from app.core.vertex_client import get_vertex_client


logger = logging.getLogger(__name__)


EXTRACTION_SYSTEM_PROMPT = """You are an expert RFP analyst helping pre-sales business analysts understand client requirements. Your task is to extract requirements from RFP documents with sufficient detail for analysts to plan proposals.

For each requirement you identify, provide DETAILED and ACTIONABLE information:

1. title: A concise, specific title (NOT the same as description). Use clear action-oriented language.

2. description: A COMPREHENSIVE explanation written for an analyst to understand:
   - What exactly is being requested
   - The business context and why this matters to the client  
   - Any constraints, conditions, or acceptance criteria mentioned
   - Technical specifications if applicable
   - Integration points with other systems mentioned
   This should be 2-5 sentences, NOT just repeating the title.

3. category: One of "functional", "technical", "business", "compliance"

4. priority: One of "high", "medium", "low" based on:
   - "must", "shall", "mandatory", "required" = high
   - "should", "recommended" = medium  
   - "may", "optional", "nice to have" = low

5. confidence: A score from 0 to 100 based on how explicitly stated the requirement is

6. source: Specific location in document (e.g., "Section 3.1", "Page 5, Paragraph 2", "Requirements Table Row 4")

Return the requirements as a JSON array. Be thorough - extract ALL requirements including implicit ones, but ensure each is actionable and distinct."""


EXTRACTION_USER_PROMPT = """Analyze the following document content and extract all requirements.

Document: {document_name}
Content:
{content}

IMPORTANT: For each requirement, the "description" field must be DIFFERENT from and MORE DETAILED than the "title". 
The description should explain the full context, business rationale, and any technical specifications.

Return a JSON array of requirements with the structure:
[
  {{
    "title": "string - concise action-oriented title (e.g., 'Implement SSO Authentication')",
    "description": "string - comprehensive 2-5 sentence explanation of what is required, why it matters, and how success will be measured",
    "category": "functional|technical|business|compliance",
    "priority": "high|medium|low",
    "confidence": number (0-100),
    "source": "string - specific document location"
  }}
]

Only return the JSON array, no other text."""


EXTRACTION_USER_PROMPT_RETRY = """Analyze the following document content and extract all explicit requirements.

Document: {document_name}
Content:
{content}

Rules:
- Output MUST be a JSON array (no markdown, no prose).
- Do NOT return an empty array unless there are truly zero requirements.
- Prefer extracting numbered/bulleted requirements, "must/shall/should" statements, scope items, deliverables, integrations, compliance, timelines, SLAs, and submission criteria.

Return a JSON array of objects with the structure:
[
  {{
    "title": "string",
    "description": "string",
    "category": "functional|technical|business|compliance",
    "priority": "high|medium|low",
    "confidence": number,
    "source": "string"
  }}
]
"""


def _chunk_text(text: str, max_chars: int = 8000, max_chunks: int = 4) -> List[str]:
    t = (text or "").strip()
    if not t:
        return []
    if len(t) <= max_chars:
        return [t]

    chunks: List[str] = []
    start = 0
    while start < len(t) and len(chunks) < max_chunks:
        end = min(len(t), start + max_chars)
        # try to split at a paragraph boundary
        boundary = t.rfind("\n\n", start, end)
        if boundary != -1 and boundary > start + 500:
            end = boundary
        chunk = t[start:end].strip()
        if chunk:
            chunks.append(chunk)
        start = end
    return chunks


def _extract_json_array_candidate(raw: str) -> str:
    if not raw:
        return ""
    s = raw.strip()
    if s.startswith("```json"):
        s = s[7:]
    if s.startswith("```"):
        s = s[3:]
    if s.endswith("```"):
        s = s[:-3]
    s = s.strip()
    start = s.find("[")
    end = s.rfind("]")
    if start != -1 and end != -1 and end > start:
        return s[start : end + 1].strip()
    return s


def _repair_common_json_issues(raw: str) -> str:
    # Remove trailing commas before ] or }
    fixed = re.sub(r",\s*(\]|\})", r"\1", raw)
    return fixed


def _parse_requirements_json(raw: str) -> List[Dict[str, Any]]:
    candidate = _extract_json_array_candidate(raw)
    if not candidate:
        return []
    try:
        data = json.loads(candidate)
    except json.JSONDecodeError:
        candidate2 = _repair_common_json_issues(candidate)
        data = json.loads(candidate2)

    if not isinstance(data, list):
        return []
    out: List[Dict[str, Any]] = []
    for item in data:
        if isinstance(item, dict):
            out.append(item)
    return out


def _preview(text: str, n: int = 400) -> str:
    t = (text or "").replace("\n", " ")
    return t[:n]


def _generate_contextual_description(requirement_text: str, category: str, priority: str) -> str:
    """Generate a meaningful description that preserves the actual requirement text with brief context."""
    text = requirement_text.strip()
    
    # The actual requirement text IS the description - don't replace it with boilerplate
    if len(text) < 20:
        # Very short text - add minimal context
        category_label = {
            "functional": "functional capability",
            "technical": "technical specification", 
            "business": "business requirement",
            "compliance": "compliance requirement",
        }.get(category, "requirement")
        return f"This {category_label} requires: {text}"
    
    # For longer text, use it directly as the description
    # Just ensure it ends properly and add a brief priority hint if high priority
    description = text.rstrip(".,;:") + "."
    
    if priority == "high":
        description += " [High Priority - Must be addressed in proposal]"
    
    return description


def _heuristic_extract_requirements(content_full: str, document_name: str) -> List[Dict[str, Any]]:
    text = (content_full or "").strip()
    if not text:
        return []

    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    keywords = ("must", "shall", "required", "mandatory", "should", "need to")
    bullet_re = re.compile(r"^(?:[-*•]|\d+\.|\d+\)|\(?[a-zA-Z]\)|[a-zA-Z]\.)\s+(.+)$")

    candidates: List[str] = []
    for ln in lines:
        m = bullet_re.match(ln)
        candidate = m.group(1).strip() if m else ln
        low = candidate.lower()
        if any(k in low for k in keywords) or m:
            if 8 <= len(candidate) <= 400:
                candidates.append(candidate)

    seen = set()
    out: List[Dict[str, Any]] = []
    for c in candidates:
        key = c.lower()
        if key in seen:
            continue
        seen.add(key)

        low = c.lower()
        if any(w in low for w in ("hipaa", "gdpr", "pci", "soc", "iso", "compliance", "regulatory")):
            category = "compliance"
        elif any(w in low for w in ("api", "integration", "hl7", "fhir", "pacs", "lis", "kubernetes", "cloud", "security", "encryption")):
            category = "technical"
        elif any(w in low for w in ("budget", "cost", "pricing", "payment", "commercial")):
            category = "business"
        else:
            category = "functional"

        if any(w in low for w in ("must", "shall", "mandatory", "required")):
            priority = "high"
            confidence = 70
        elif "should" in low:
            priority = "medium"
            confidence = 60
        else:
            priority = "medium"
            confidence = 55

        words = re.split(r"\s+", c)
        title = " ".join(words[:8]).strip()
        if len(words) > 8:
            title = title.rstrip(".,;:") + "…"
        if not title:
            title = "Requirement"

        # Generate a contextual description instead of just using the raw text
        description = _generate_contextual_description(c, category, priority)

        out.append(
            {
                "title": title,
                "description": description,
                "category": category,
                "priority": priority,
                "confidence": confidence,
                "source": f"Heuristic from {document_name}",
            }
        )

        if len(out) >= 30:
            break
    return out


async def extract_requirements_from_documents(
    documents: List[dict],
    project: dict,
    db: Database
) -> List[Dict[str, Any]]:
    vertex_client = get_vertex_client()
    all_requirements = []

    logger.info(
        "[EXTRACT_REQUIREMENTS] start project_id=%s documents=%s",
        project.get("_id"),
        len(documents),
    )
    
    for document in documents:
        content_full = document.get("content") or ""
        if not content_full:
            logger.warning(
                "[EXTRACT_REQUIREMENTS] skip empty content doc_id=%s name=%s status=%s",
                document.get("_id"),
                document.get("name"),
                document.get("status"),
            )
            continue

        logger.info(
            "[EXTRACT_REQUIREMENTS] processing doc_id=%s name=%s content_len=%s",
            document.get("_id"),
            document.get("name"),
            len(content_full),
        )
        
        chunks = _chunk_text(content_full, max_chars=8000, max_chunks=4)
        if not chunks:
            continue

        inserted_before = len(all_requirements)
        deduped: List[Dict[str, Any]] = []

        try:
            doc_requirements: List[Dict[str, Any]] = []
            for idx, content in enumerate(chunks):
                prompt = EXTRACTION_USER_PROMPT.format(
                    document_name=document.get("name", ""),
                    content=content,
                )

                response = await vertex_client.generate_text(
                    prompt=prompt,
                    system_prompt=EXTRACTION_SYSTEM_PROMPT,
                    temperature=0.1,
                    generation_config={
                        "responseMimeType": "application/json",
                        "maxOutputTokens": 2048,
                    },
                )

                logger.info(
                    "[EXTRACT_REQUIREMENTS] chunk raw response doc_id=%s chunk=%s/%s resp_len=%s resp_preview=%s",
                    document.get("_id"),
                    idx + 1,
                    len(chunks),
                    len(response or ""),
                    _preview(response),
                )

                if not (response or "").strip():
                    raise RuntimeError("Vertex AI returned empty response")

                parsed = _parse_requirements_json(response)

                # Retry once with a stricter prompt if we got nothing.
                if len(parsed) == 0:
                    retry_prompt = EXTRACTION_USER_PROMPT_RETRY.format(
                        document_name=document.get("name", ""),
                        content=content,
                    )
                    retry_response = await vertex_client.generate_text(
                        prompt=retry_prompt,
                        system_prompt=EXTRACTION_SYSTEM_PROMPT,
                        temperature=0.1,
                        generation_config={
                            "responseMimeType": "application/json",
                            "maxOutputTokens": 2048,
                        },
                    )
                    logger.info(
                        "[EXTRACT_REQUIREMENTS] chunk retry raw response doc_id=%s chunk=%s/%s resp_len=%s resp_preview=%s",
                        document.get("_id"),
                        idx + 1,
                        len(chunks),
                        len(retry_response or ""),
                        _preview(retry_response),
                    )
                    if (retry_response or "").strip():
                        parsed = _parse_requirements_json(retry_response)

                logger.info(
                    "[EXTRACT_REQUIREMENTS] chunk parsed doc_id=%s chunk=%s/%s count=%s",
                    document.get("_id"),
                    idx + 1,
                    len(chunks),
                    len(parsed),
                )
                doc_requirements.extend(parsed)

            # Deduplicate within a document by (title, description)
            seen_keys = set()
            for r in doc_requirements:
                title = str(r.get("title") or "").strip().lower()
                desc = str(r.get("description") or "").strip().lower()
                key = (title, desc)
                if not title and not desc:
                    continue
                if key in seen_keys:
                    continue
                seen_keys.add(key)
                deduped.append(r)

            logger.info(
                "[EXTRACT_REQUIREMENTS] parsed requirements doc_id=%s count=%s",
                document.get("_id"),
                len(deduped),
            )

        except Exception as e:
            logger.exception(
                "[EXTRACT_REQUIREMENTS] vertex ai extraction failed; will try heuristic fallback doc_id=%s name=%s err=%s",
                document.get("_id"),
                document.get("name"),
                str(e),
            )
            deduped = []

        # Always fallback to heuristic if nothing was extracted (or Vertex AI failed).
        if len(deduped) == 0:
            fallback = _heuristic_extract_requirements(
                content_full=content_full,
                document_name=document.get("name", ""),
            )
            logger.info(
                "[EXTRACT_REQUIREMENTS] heuristic fallback doc_id=%s count=%s",
                document.get("_id"),
                len(fallback),
            )
            deduped = fallback

        for req_data in deduped:
            try:
                category = req_data.get("category", "functional").lower()
                if category not in ["functional", "technical", "business", "compliance"]:
                    category = "functional"
                
                priority = req_data.get("priority", "medium").lower()
                if priority not in ["high", "medium", "low"]:
                    priority = "medium"

                requirement_id = str(uuid.uuid4())
                now = datetime.utcnow()
                doc = {
                    "_id": requirement_id,
                    "project_id": project.get("_id"),
                    "title": req_data.get("title", "Untitled Requirement"),
                    "description": req_data.get("description", ""),
                    "category": category,
                    "priority": priority,
                    "confidence": float(min(100, max(0, req_data.get("confidence", 75)))),
                    "source": req_data.get("source", f"From {document.get('name', '')}"),
                    "created_at": now,
                    "updated_at": now,
                }
                db["requirements"].insert_one(doc)
                all_requirements.append({
                    "id": requirement_id,
                    "title": doc["title"],
                    "description": doc["description"],
                    "category": category,
                    "priority": priority,
                    "confidence": doc["confidence"],
                    "source": doc["source"],
                })
            except Exception as e:
                logger.exception(
                    "[EXTRACT_REQUIREMENTS] insert error doc_id=%s name=%s err=%s",
                    document.get("_id"),
                    document.get("name"),
                    str(e),
                )
                continue
    
    logger.info(
        "[EXTRACT_REQUIREMENTS] done project_id=%s total_requirements=%s",
        project.get("_id"),
        len(all_requirements),
    )

    # Calculate and update win probability after extracting requirements
    try:
        from app.services.ai.win_probability_analyzer import update_project_win_probability
        win_prob = await update_project_win_probability(project.get("_id"), db)
        logger.info(
            "[EXTRACT_REQUIREMENTS] updated win probability project_id=%s win_prob=%s",
            project.get("_id"),
            win_prob,
        )
    except Exception as e:
        logger.error(
            "[EXTRACT_REQUIREMENTS] failed to calculate win probability project_id=%s err=%s",
            project.get("_id"),
            str(e),
        )

    return all_requirements
