import json
import uuid
from typing import List, Dict, Any, Optional
from pymongo.database import Database
import re

from app.core.vertex_client import get_vertex_client
from app.services.rag_service import get_rag_service
from app.workflows.proposal_workflow import run_proposal_workflow


PROPOSAL_SYSTEM_PROMPT = """You are an expert proposal writer for a technology consulting company. 
Your task is to generate professional proposal sections that:

1. Directly address client requirements
2. Are grounded in evidence and capabilities
3. Use professional, persuasive language
4. Include specific metrics and outcomes where possible
5. Maintain consistency across sections

IMPORTANT RULES:
- Only make claims that can be supported by evidence
- Reference case studies and past work when relevant
- Be specific and avoid generic statements
- Focus on client outcomes and value delivery"""


SECTION_GENERATION_PROMPT = """Generate content for the following proposal section.

Project: {project_name}
Client: {client_name}
Your Company Name: {company_name}
Industry: {industry}

Section: {section_title}

Requirements to address:
{requirements}

Relevant case studies and evidence:
{evidence}

Write professional proposal content for this section. The content should:
- Be 300-500 words
- Directly address relevant requirements
- Include specific value propositions
- Reference evidence where appropriate

Return only the section content as plain text, no JSON formatting."""


DEFAULT_SECTIONS = [
    "Executive Summary",
    "Understanding of Requirements",
    "Proposed Solution",
    "Technical Approach",
    "Project Timeline",
    "Team & Resources",
    "Risk Mitigation",
    "Pricing & Investment"
]


async def generate_proposal_sections(
    project: dict,
    requirements: List[dict],
    template_id: Optional[str],
    include_case_studies: bool,
    tone: str,
    db: Database
) -> Dict[str, Any]:
    """
    Generate proposal sections using the enhanced multi-agent workflow.
    This replaces the old single-pass approach with a sophisticated agent-based system.
    """
    try:
        # Use the new multi-agent workflow
        workflow_result = await run_proposal_workflow(
            project_id=project.get("_id", ""),
            project_name=project.get("name", ""),
            client_name=project.get("client", ""),
            industry=project.get("industry", ""),
            requirements=requirements,
            db=db,
            tone=tone,
            template_id=template_id,
            max_iterations=1
        )
        
        # Calculate total word count
        total_word_count = sum(s.get("word_count", 0) for s in workflow_result.get("sections", []))
        
        return {
            "sections": workflow_result.get("sections", []),
            "total_word_count": total_word_count,
            "confidence_score": workflow_result.get("confidence_score", 75),
            "linked_case_studies": workflow_result.get("linked_case_studies", []),
        }
    
    except Exception as e:
        # Fallback to simple generation if workflow fails
        import logging
        logger = logging.getLogger(__name__)
        logger.error(f"Workflow failed, using fallback: {e}", exc_info=True)
        
        # Fallback: Generate sections using simple approach
        vertex_client = get_vertex_client()
        sections_to_generate = DEFAULT_SECTIONS
        
        if template_id:
            template = db["templates"].find_one({"_id": template_id})
            if template is not None:
                sections_to_generate = [s.get("title", "") for s in (template.get("sections") or [])]
        
        generated_sections = []
        total_word_count = 0
        
        requirements_text = "\n".join([
            f"- {r.get('title', '')}: {r.get('description', '')}" for r in requirements[:15]
        ]) or "General requirements for this proposal."
        
        # Fetch company name
        company_name = "PresalePilot"
        try:
            org_config = db["app_config"].find_one({"_id": "organization"})
            if org_config and org_config.get("company_name"):
                company_name = org_config.get("company_name")
        except Exception:
            pass
        
        for i, section_title in enumerate(sections_to_generate):
            try:
                prompt = SECTION_GENERATION_PROMPT.format(
                    project_name=project.get('name', ''),
                    client_name=project.get('client', ''),
                    company_name=company_name,
                    industry=project.get('industry', ''),
                    section_title=section_title,
                    requirements=requirements_text,
                    evidence="No specific case studies available. Generate content based on general best practices."
                )
                
                content = await vertex_client.generate_text(
                    prompt=prompt,
                    system_prompt=PROPOSAL_SYSTEM_PROMPT,
                    temperature=0.5
                )
                
                word_count = len(content.split())
                total_word_count += word_count
                
                generated_sections.append({
                    "id": str(uuid.uuid4()),
                    "title": section_title,
                    "content": content.strip(),
                    "order": i,
                    "word_count": word_count,
                    "status": "ai-generated"
                })
                
                if i < len(sections_to_generate) - 1:
                    import asyncio
                    await asyncio.sleep(0.5)
            
            except Exception as section_error:
                logger.error(f"Error generating section {section_title}: {section_error}")
                generated_sections.append({
                    "id": str(uuid.uuid4()),
                    "title": section_title,
                    "content": f"[Content generation failed for {section_title}. Please write manually.]",
                    "order": i,
                    "word_count": 0,
                    "status": "draft"
                })
        
        linked_case_studies = []
        if include_case_studies:
            cursor = db["case_studies"].find({"industry": project.get("industry")}).limit(3)
            linked_case_studies = [{"id": cs.get("_id"), "title": cs.get("title")} for cs in cursor]
        
        return {
            "sections": generated_sections,
            "total_word_count": total_word_count,
            "confidence_score": min(85, 60 + len(requirements) * 2),
            "linked_case_studies": linked_case_studies,
        }
