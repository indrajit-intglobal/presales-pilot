import json
import logging
from typing import List, Dict, Any, Optional
from pymongo.database import Database

from app.core.vertex_client import get_vertex_client
from app.services.rag_service import get_rag_service

logger = logging.getLogger(__name__)


VALUE_PROP_SYSTEM_PROMPT = """You are an expert value proposition strategist. Your task is to generate compelling value propositions that:

1. Clearly articulate unique benefits
2. Address specific client pain points
3. Quantify value where possible
4. Differentiate from competitors
5. Connect to business outcomes

Structure your response with:
- Main value proposition statement
- Key differentiators (3-5)
- Quantified benefits
- Risk mitigation points"""


VALUE_PROP_USER_PROMPT = """Generate a value proposition for the following opportunity.

Project: {project_name}
Client: {client_name}
Industry: {industry}

Key Requirements:
{requirements}

Relevant Capabilities and Case Studies:
{evidence}

Focus Areas: {focus_areas}

Return a JSON object with this structure:
{{
  "main_proposition": "string - The main value proposition statement (2-3 sentences)",
  "differentiators": [
    {{
      "title": "string",
      "description": "string",
      "impact": "string - quantified if possible"
    }}
  ],
  "quantified_benefits": [
    {{
      "metric": "string",
      "value": "string",
      "context": "string"
    }}
  ],
  "risk_mitigation": [
    {{
      "risk": "string",
      "mitigation": "string"
    }}
  ],
  "recommended_emphasis": ["string - top 3 points to emphasize in proposal"]
}}

Only return the JSON object, no other text."""


async def generate_value_proposition(
    project: dict,
    requirements: List[dict],
    focus_areas: Optional[List[str]],
    db: Database
) -> Dict[str, Any]:
    logger.info(
        "[VALUE_PROP] Starting generation for project_id=%s, project_name=%s",
        project.get("_id"),
        project.get("name"),
    )
    
    vertex_client = get_vertex_client()
    
    requirements_text = "\n".join([
        f"- [{(req.get('category') or 'functional')}] {req.get('title', '')}: {req.get('description', '')}"
        for req in requirements[:15]
    ])
    
    if not requirements_text.strip():
        requirements_text = "(No specific requirements extracted yet)"
    
    # Try RAG search for relevant evidence, but fallback gracefully if unavailable
    evidence_text = ""
    try:
        rag_service = get_rag_service()
        query = f"{project.get('industry', '')} {project.get('name', '')} value proposition capabilities"
        logger.info("[VALUE_PROP] Searching RAG with query: %s", query[:100])
        search_results = await rag_service.search(query, top_k=3)
        evidence_text = "\n".join([r.get("content", "") for r in search_results if r.get("content")])
        logger.info("[VALUE_PROP] RAG search returned %d results", len(search_results) if search_results else 0)
    except Exception as e:
        logger.warning("[VALUE_PROP] RAG search failed (will continue without evidence): %s", str(e))
        evidence_text = ""
    
    if not evidence_text:
        evidence_text = f"Industry expertise in {project.get('industry', 'technology')} sector with proven delivery capabilities and best practices."
    
    focus_text = ", ".join(focus_areas) if focus_areas else "Overall solution value"
    
    prompt = VALUE_PROP_USER_PROMPT.format(
        project_name=project.get('name', ''),
        client_name=project.get('client', ''),
        industry=project.get('industry', ''),
        requirements=requirements_text,
        evidence=evidence_text,
        focus_areas=focus_text
    )
    
    logger.info("[VALUE_PROP] Sending request to Vertex AI")
    
    try:
        response = await vertex_client.generate_text(
            prompt=prompt,
            system_prompt=VALUE_PROP_SYSTEM_PROMPT,
            temperature=0.4,
            generation_config={
                "responseMimeType": "application/json",
                "maxOutputTokens": 2048,
            },
        )
        
        logger.info("[VALUE_PROP] Received response, length=%d", len(response) if response else 0)
        
        json_str = response.strip()
        if json_str.startswith("```json"):
            json_str = json_str[7:]
        if json_str.startswith("```"):
            json_str = json_str[3:]
        if json_str.endswith("```"):
            json_str = json_str[:-3]
        
        value_prop = json.loads(json_str.strip())
        
        logger.info("[VALUE_PROP] Successfully parsed value proposition for project_id=%s", project.get("_id"))
        
        return {
            "project_id": project.get("_id"),
            "project_name": project.get("name"),
            "client": project.get("client"),
            "value_proposition": value_prop
        }
    
    except json.JSONDecodeError as e:
        logger.error("[VALUE_PROP] JSON parse error: %s. Response preview: %s", str(e), (response[:200] if response else "empty"))
        return {
            "project_id": project.get("_id"),
            "project_name": project.get("name"),
            "client": project.get("client"),
            "value_proposition": {
                "main_proposition": "A tailored solution to meet your specific needs.",
                "differentiators": [],
                "quantified_benefits": [],
                "risk_mitigation": [],
                "recommended_emphasis": []
            },
            "warning": "Value proposition generation encountered an issue. Using fallback template."
        }
    except Exception as e:
        logger.error("[VALUE_PROP] Generation failed: %s", str(e), exc_info=True)
        return {
            "project_id": project.get("_id"),
            "project_name": project.get("name"),
            "client": project.get("client"),
            "value_proposition": None,
            "error": f"Value proposition generation failed: {str(e)}"
        }
