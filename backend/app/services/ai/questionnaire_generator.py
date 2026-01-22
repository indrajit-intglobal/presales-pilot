import json
import uuid
from typing import List, Dict, Any
from datetime import datetime
from pymongo.database import Database
import re

from app.core.vertex_client import get_vertex_client


QUESTIONNAIRE_SYSTEM_PROMPT = """You are an expert pre-sales consultant conducting discovery for a client engagement. Your task is to generate discovery questions that are SPECIFIC to this particular RFP document.

Generate questions that will help gather critical information from the client to:
1. Clarify ambiguous requirements mentioned in their RFP
2. Understand technical constraints and existing infrastructure
3. Identify business priorities and decision criteria
4. Uncover compliance needs and regulatory requirements
5. Define success criteria and KPIs for this project

CRITICAL: Your questions must be SPECIFIC, not generic. Each question should:
- Reference specific terminology, systems, or processes mentioned in the RFP
- Use the client's industry language (healthcare terms, financial terms, etc.)
- Build on the context from the extracted requirements
- Feel tailored to THIS client, not a template question

AVOID generic questions like:
- "What are your business goals?" 
- "What is your timeline?"
- "What is your budget?"

INSTEAD ask specific questions like:
- "You mentioned migrating from [specific system] - what customizations need to be preserved?"
- "Regarding the [specific compliance requirement], what certifications do you currently hold?"
- "For the [specific integration] with [mentioned system], what API versions are supported?" """


QUESTIONNAIRE_USER_PROMPT = """Based on the following project context and RFP requirements, generate {max_questions} discovery questions that are SPECIFIC to this client's needs.

Project: {project_name}
Client: {client_name}
Industry: {industry}

Extracted Requirements from RFP:
{requirements}

Original RFP Content (key excerpts):
{document_content}

Generate questions that:
1. Reference SPECIFIC systems, processes, or requirements mentioned above
2. Use terminology from the RFP document
3. Help clarify ambiguous points in the requirements
4. Will provide actionable answers for our proposal

Return a JSON array of questions with the structure:
[
  {{
    "question": "string - a specific question referencing client context",
    "type": "text|multiline|select|number|date",
    "category": "string (e.g., Technical, Business, Compliance)",
    "required": boolean,
    "options": ["array of options if type is select, otherwise null"]
  }}
]

Only return the JSON array, no other text."""


def _extract_json_array(raw: str) -> str:
    s = (raw or "").strip()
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
        return s[start : end + 1]
    return s


def _repair_json(raw: str) -> str:
    # remove trailing commas before ] or }
    return re.sub(r",\s*(\]|\})", r"\1", raw)


async def generate_questionnaire_from_requirements(
    requirements: List[dict],
    project: dict,
    max_questions: int,
    db: Database,
    documents: List[dict] = None
) -> Dict[str, Any]:
    import logging
    logger = logging.getLogger(__name__)
    
    vertex_client = get_vertex_client()
    
    # Handle empty requirements gracefully
    if not requirements:
        logger.warning("generate_questionnaire_from_requirements called with no requirements")
        raise ValueError("No requirements provided to generate questionnaire")
    
    requirements_text = "\n".join([
        f"- [{(req.get('category') or 'functional')}] {req.get('title', '')}: {req.get('description', '')}"
        for req in requirements[:20]
    ])
    
    # Extract key excerpts from documents for context
    document_content = ""
    if documents:
        for doc in documents[:3]:  # Limit to 3 documents to avoid token limits
            content = doc.get("content", "") or ""
            # Take first 2000 chars of each document for context
            if content:
                doc_name = doc.get("name", "Document")
                excerpt = content[:2000].strip()
                if len(content) > 2000:
                    excerpt += "..."
                document_content += f"\n--- From {doc_name} ---\n{excerpt}\n"
    
    if not document_content:
        document_content = "(No original document content available - generate questions based on requirements only)"
    
    prompt = QUESTIONNAIRE_USER_PROMPT.format(
        max_questions=max_questions,
        project_name=project.get("name", ""),
        client_name=project.get("client", ""),
        industry=project.get("industry", ""),
        requirements=requirements_text,
        document_content=document_content
    )
    
    logger.info(
        "Generating questionnaire for project=%s with %d requirements, max_questions=%d",
        project.get("_id"),
        len(requirements),
        max_questions,
    )
    
    try:
        response = await vertex_client.generate_text(
            prompt=prompt,
            system_prompt=QUESTIONNAIRE_SYSTEM_PROMPT,
            temperature=0.2,
            generation_config={
                "responseMimeType": "application/json",
                "maxOutputTokens": 2048,
            },
        )
        
        logger.debug("AI response received, length=%d", len(response) if response else 0)

        candidate = _extract_json_array(response)
        try:
            questions_data = json.loads(candidate)
        except json.JSONDecodeError as json_err:
            logger.warning("Initial JSON parse failed, attempting repair: %s", str(json_err))
            questions_data = json.loads(_repair_json(candidate))

        if not isinstance(questions_data, list):
            raise ValueError("Questionnaire generation returned non-list JSON")
        
        formatted_questions = []
        for i, q in enumerate(questions_data):
            formatted_questions.append({
                "id": str(uuid.uuid4()),
                "question": q.get("question", ""),
                "type": q.get("type", "text"),
                "category": q.get("category", "General"),
                "required": q.get("required", True),
                "options": q.get("options"),
                "order": i
            })

        questionnaire_id = str(uuid.uuid4())
        now = datetime.utcnow()
        questionnaire_doc = {
            "_id": questionnaire_id,
            "project_id": project.get("_id"),
            "title": f"Discovery Questionnaire - {project.get('name', '')}",
            "questions_json": formatted_questions,
            "responses_json": None,
            "created_at": now,
            "updated_at": now,
        }
        db["questionnaires"].insert_one(questionnaire_doc)
        
        logger.info(
            "Questionnaire generated successfully: id=%s, questions=%d",
            questionnaire_id,
            len(formatted_questions),
        )
        
        return {
            "id": questionnaire_id,
            "title": questionnaire_doc["title"],
            "questions": formatted_questions,
            "total_questions": len(formatted_questions)
        }
    
    except Exception as e:
        logger.error("Questionnaire generation failed: %s", str(e), exc_info=True)
        # Raise so API route can surface a non-200 and UI doesn't look 'stuck'.
        raise RuntimeError(f"Questionnaire generation failed: {e}")
