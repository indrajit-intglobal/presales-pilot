"""
AI service to calculate Win Probability for RFP projects.
Analyzes requirements, timeline, and project metadata to estimate likelihood of winning.
"""
import json
import logging
from typing import Dict, Any, List, Optional
from datetime import datetime
from pymongo.database import Database

from app.core.vertex_client import get_vertex_client

logger = logging.getLogger(__name__)


WIN_PROBABILITY_SYSTEM_PROMPT = """You are an expert RFP analyst specializing in bid/no-bid decisions and win probability assessment.

Your task is to analyze RFP project details and estimate the probability of winning the contract.

Consider these factors:
1. REQUIREMENT CLARITY (25%): Are requirements well-defined, specific, and measurable?
2. TIMELINE FEASIBILITY (20%): Is the deadline realistic given the scope?
3. SCOPE COMPLETENESS (20%): Is the project scope complete with clear deliverables?
4. INDUSTRY ALIGNMENT (15%): Is it a standard industry with known best practices?
5. COMPETITIVE POSITION (20%): Are there indicators of exclusivity or strong fit?

Return your analysis as valid JSON only, no markdown formatting."""


WIN_PROBABILITY_PROMPT = """Analyze this RFP project and estimate the win probability (0-100%).

PROJECT DETAILS:
- Name: {project_name}
- Client: {client_name}
- Industry: {industry}
- Deadline: {deadline}
- Days Until Deadline: {days_until_deadline}

REQUIREMENTS EXTRACTED ({requirement_count} total):
{requirements_summary}

PROJECT DESCRIPTION:
{description}

Analyze the above and return a JSON object with this exact structure:
{{
    "win_probability": <number 0-100>,
    "confidence": "<low|medium|high>",
    "factors": {{
        "requirement_clarity": <number 0-100>,
        "timeline_feasibility": <number 0-100>,
        "scope_completeness": <number 0-100>,
        "industry_alignment": <number 0-100>,
        "competitive_position": <number 0-100>
    }},
    "rationale": "<brief 1-2 sentence explanation>"
}}

Return ONLY the JSON object, no other text."""


async def calculate_win_probability(
    project: Dict[str, Any],
    requirements: List[Dict[str, Any]],
    db: Database
) -> Dict[str, Any]:
    """
    Calculate AI-powered win probability for a project.
    
    Args:
        project: Project dictionary with name, client, industry, deadline, description
        requirements: List of extracted requirements
        db: Database connection
        
    Returns:
        Dictionary with win_probability, confidence, factors, and rationale
    """
    vertex_client = get_vertex_client()
    
    # Calculate days until deadline
    deadline = project.get("deadline")
    days_until_deadline = "Not specified"
    if deadline:
        try:
            if isinstance(deadline, str):
                deadline_dt = datetime.fromisoformat(deadline.replace("Z", "+00:00"))
            else:
                deadline_dt = deadline
            delta = (deadline_dt - datetime.utcnow()).days
            days_until_deadline = f"{delta} days" if delta > 0 else "Past due"
        except Exception:
            pass
    
    # Summarize requirements
    req_summary_parts = []
    for i, req in enumerate(requirements[:15], 1):  # Limit to 15 for context
        title = req.get("title", "Untitled")
        priority = req.get("priority", "medium")
        category = req.get("category", "general")
        req_summary_parts.append(f"{i}. [{priority.upper()}] {title} ({category})")
    
    requirements_summary = "\n".join(req_summary_parts) if req_summary_parts else "No requirements extracted yet."
    
    prompt = WIN_PROBABILITY_PROMPT.format(
        project_name=project.get("name", "Unknown"),
        client_name=project.get("client", "Unknown"),
        industry=project.get("industry", "Unknown"),
        deadline=str(deadline) if deadline else "Not specified",
        days_until_deadline=days_until_deadline,
        requirement_count=len(requirements),
        requirements_summary=requirements_summary,
        description=project.get("description", "No description provided.")[:2000]
    )
    
    try:
        response_text = await vertex_client.generate_text(
            prompt=prompt,
            system_prompt=WIN_PROBABILITY_SYSTEM_PROMPT,
            temperature=0.3,  # Low temperature for consistent scoring
            generation_config={
                "maxOutputTokens": 512,
            }
        )
        
        # Parse JSON response
        response_text = response_text.strip()
        # Remove markdown code blocks if present
        if response_text.startswith("```"):
            response_text = response_text.split("```")[1]
            if response_text.startswith("json"):
                response_text = response_text[4:]
        
        result = json.loads(response_text)
        
        # Validate and normalize
        win_prob = max(0, min(100, int(result.get("win_probability", 50))))
        
        logger.info(f"Calculated win probability for project {project.get('_id')}: {win_prob}%")
        
        return {
            "win_probability": win_prob,
            "confidence": result.get("confidence", "medium"),
            "factors": result.get("factors", {}),
            "rationale": result.get("rationale", "Analysis completed.")
        }
        
    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse win probability response: {e}")
        # Return default values
        return _calculate_fallback_probability(project, requirements)
        
    except Exception as e:
        logger.error(f"Error calculating win probability: {e}")
        return _calculate_fallback_probability(project, requirements)


def _calculate_fallback_probability(
    project: Dict[str, Any],
    requirements: List[Dict[str, Any]]
) -> Dict[str, Any]:
    """
    Calculate a basic win probability when AI fails.
    Uses simple heuristics based on available data.
    """
    score = 50  # Base score
    
    # Bonus for having requirements
    if requirements:
        score += min(20, len(requirements) * 2)  # Up to +20
    
    # Bonus for having deadline (shows organized client)
    if project.get("deadline"):
        score += 5
    
    # Bonus for description completeness
    desc = project.get("description", "")
    if len(desc) > 200:
        score += 10
    elif len(desc) > 50:
        score += 5
    
    # Cap at 75 for fallback (since we're not using AI)
    score = min(75, max(20, score))
    
    return {
        "win_probability": score,
        "confidence": "low",
        "factors": {
            "requirement_clarity": 50 if requirements else 30,
            "timeline_feasibility": 60 if project.get("deadline") else 40,
            "scope_completeness": min(70, 30 + len(project.get("description", "")) // 10),
            "industry_alignment": 50,
            "competitive_position": 50
        },
        "rationale": "Estimated using basic heuristics. More detailed analysis requires AI."
    }


async def update_project_win_probability(
    project_id: str,
    db: Database
) -> Optional[int]:
    """
    Recalculate and update win probability for a project.
    
    Args:
        project_id: The project ID to update
        db: Database connection
        
    Returns:
        The calculated win probability, or None if failed
    """
    project = db["projects"].find_one({"_id": project_id})
    if not project:
        logger.warning(f"Project {project_id} not found for win probability update")
        return None
    
    requirements = list(db["requirements"].find({"project_id": project_id}))
    
    result = await calculate_win_probability(project, requirements, db)
    
    # Update project document
    db["projects"].update_one(
        {"_id": project_id},
        {"$set": {
            "win_probability": result["win_probability"],
            "win_probability_factors": result.get("factors"),
            "win_probability_rationale": result.get("rationale"),
            "updated_at": datetime.utcnow()
        }}
    )
    
    logger.info(f"Updated project {project_id} win probability to {result['win_probability']}%")
    
    return result["win_probability"]
