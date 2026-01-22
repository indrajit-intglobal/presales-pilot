import json
import logging
from typing import List, Dict, Any
from app.core.vertex_client import get_vertex_client

logger = logging.getLogger(__name__)

TEMPLATE_SYSTEM_PROMPT = """You are an expert proposal consultant who designs effective structure for business proposals. 
Your goal is to create a list of sections for a proposal template based on the template name and description.
Each section should have a clear title, a brief description of what to write in that section, and relevant placeholders (e.g., {{company_name}}, {{client_name}}, {{project_timeline}})."""

TEMPLATE_GENERATION_PROMPT = """Create a proposal template structure for:
Template Name: {name}
Description: {description}

Generate a JSON response with a list of sections.
Format:
{{
    "sections": [
        {{
            "title": "Section Title",
            "content": "Brief description of what goes here to guide the writer...",
            "placeholders": ["{{placeholder1}}", "{{placeholder2}}"]
        }}
    ]
}}

Ensure the sections follow a logical flow for a proposal of this type.
Return ONLY valid JSON."""

async def generate_template_sections(name: str, description: str) -> List[Dict[str, Any]]:
    """
    Generate template sections using Vertex AI.
    Returns a list of section dictionaries.
    """
    client = get_vertex_client()
    
    prompt = TEMPLATE_GENERATION_PROMPT.format(name=name, description=description)
    
    try:
        response = await client.generate_text(
            prompt=prompt,
            system_prompt=TEMPLATE_SYSTEM_PROMPT,
            temperature=0.7,
            max_tokens=2048
        )
        
        # Clean up response to ensure valid JSON
        cleaned_response = response.strip()
        if cleaned_response.startswith("```json"):
            cleaned_response = cleaned_response[7:]
        if cleaned_response.startswith("```"):
            cleaned_response = cleaned_response[3:]
        if cleaned_response.endswith("```"):
            cleaned_response = cleaned_response[:-3]
        
        cleaned_response = cleaned_response.strip()
            
        data = json.loads(cleaned_response)
        sections = data.get("sections", [])
        
        # Ensure order is set
        for i, section in enumerate(sections):
            section["order"] = i
            if "content" not in section:
                section["content"] = ""
            if "placeholders" not in section:
                section["placeholders"] = []
                
        return sections
        
    except Exception as e:
        logger.error(f"Failed to generate template sections: {e}")
        # Fallback to default sections if AI fails
        return [
            {
                "title": "Executive Summary", 
                "content": "Overview of the proposal and value proposition.", 
                "order": 0, 
                "placeholders": ["{{client_name}}", "{{project_name}}"]
            },
            {
                "title": "Understanding of Requirements", 
                "content": "Demonstrate understanding of client needs.", 
                "order": 1, 
                "placeholders": []
            },
            {
                "title": "Proposed Solution", 
                "content": "Detailed solution description.", 
                "order": 2, 
                "placeholders": ["{{solution_details}}"]
            },
            {
                "title": "Implementation Plan", 
                "content": "Timeline and milestones.", 
                "order": 3, 
                "placeholders": ["{{timeline}}"]
            },
            {
                "title": "Investment", 
                "content": "Pricing and commercial terms.", 
                "order": 4, 
                "placeholders": ["{{pricing}}"]
            }
        ]
