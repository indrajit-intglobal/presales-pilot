"""
Enhanced LangGraph-based proposal generation workflow with specialized agents.
Aligned with UI design for best LLM responses through agent collaboration.
"""
from typing import TypedDict, List, Dict, Any, Optional, Annotated
from enum import Enum
import operator
import json
import uuid
import asyncio
import re

from langgraph.graph import StateGraph, END

from app.core.vertex_client import get_vertex_client
from app.services.rag_service import get_rag_service


class WorkflowState(TypedDict):
    project_id: str
    project_name: str
    client_name: str
    industry: str
    requirements: List[Dict[str, Any]]
    analyzed_requirements: Dict[str, Any]
    evidence: Annotated[List[Dict[str, Any]], operator.add]
    section_plan: Dict[str, Any]
    sections: Annotated[List[Dict[str, Any]], operator.add]
    case_study_links: Dict[str, List[str]]
    ai_suggestions: Dict[str, List[Dict[str, Any]]]
    quality_scores: Dict[str, float]
    confidence_score: float
    iteration: int
    max_iterations: int
    status: str
    errors: Annotated[List[str], operator.add]
    tone: str
    template_id: Optional[str]
    linked_case_studies: List[Dict[str, Any]]
    value_proposition: Optional[Dict[str, Any]]
    company_name: str
    # === NEW INDUSTRY-GRADE FIELDS ===
    win_themes: List[Dict[str, Any]]  # Competitive win themes
    competitive_positioning: Dict[str, Any]  # Differentiators and positioning
    compliance_status: Dict[str, Any]  # Requirement compliance tracking
    executive_summary_optimized: bool  # Flag for executive summary optimization
    template_sections: List[str]  # Section titles from selected template


class AgentType(str, Enum):
    REQUIREMENT_ANALYZER = "requirement_analyzer"
    RESEARCH = "research"
    SECTION_PLANNER = "section_planner"
    CONTENT_WRITER = "content_writer"
    CASE_STUDY_LINKER = "case_study_linker"
    QUALITY_REVIEWER = "quality_reviewer"
    ENHANCEMENT = "enhancement"
    # === NEW INDUSTRY-GRADE AGENTS ===
    COMPETITIVE_POSITIONING = "competitive_positioning"
    EXECUTIVE_SUMMARY_OPTIMIZER = "executive_summary_optimizer"
    COMPLIANCE_CHECKER = "compliance_checker"
    FINAL_POLISH = "final_polish"


async def requirement_analyzer_agent(state: WorkflowState) -> WorkflowState:
    """Analyze requirements deeply: categorize, prioritize, extract key themes."""
    try:
        vertex_client = get_vertex_client()
        
        requirements_text = "\n".join([
            f"- {r.get('title', '')}: {r.get('description', '')} (Priority: {r.get('priority', 'medium')}, Category: {r.get('category', 'functional')})"
            for r in state["requirements"]
        ])
        
        analysis_prompt = f"""Analyze these RFP requirements for a proposal project.

Project: {state['project_name']}
Client: {state['client_name']}
Industry: {state['industry']}

Requirements:
{requirements_text}

Provide a comprehensive analysis as JSON:
{{
  "key_themes": ["theme1", "theme2", ...],
  "critical_requirements": ["req1", "req2", ...],
  "technical_focus": "summary of technical requirements",
  "business_objectives": ["obj1", "obj2", ...],
  "compliance_needs": ["need1", "need2", ...],
  "prioritized_categories": {{
    "functional": ["req1", "req2"],
    "technical": ["req1", "req2"],
    "business": ["req1", "req2"],
    "compliance": ["req1", "req2"]
  }},
  "pain_points_inferred": ["pain1", "pain2", ...],
  "solution_areas": ["area1", "area2", ...]
}}

Return ONLY valid JSON."""

        response = await vertex_client.generate_text(
            prompt=analysis_prompt,
            system_prompt="You are an expert RFP analyst. Extract insights, themes, and priorities from requirements.",
            temperature=0.3,
            generation_config={
                "responseMimeType": "application/json",
                "maxOutputTokens": 2048,
            }
        )
        
        json_str = response.strip()
        if json_str.startswith("```json"):
            json_str = json_str[7:]
        if json_str.startswith("```"):
            json_str = json_str[3:]
        if json_str.endswith("```"):
            json_str = json_str[:-3]
        
        analyzed = json.loads(json_str.strip())
        
        return {
            **state,
            "analyzed_requirements": analyzed,
            "status": "requirements_analyzed"
        }
    
    except Exception as e:
        return {
            **state,
            "errors": [f"Requirement analyzer error: {str(e)}"],
            "analyzed_requirements": {},
            "status": "requirement_analysis_failed"
        }


async def research_agent(state: WorkflowState) -> WorkflowState:
    """Research Agent: Retrieves and validates evidence using RAG with enhanced queries."""
    try:
        rag_service = get_rag_service()
        analyzed = state.get("analyzed_requirements", {})
        
        # Build multiple research queries from analyzed requirements
        queries = []
        
        # Query 1: Industry + themes
        themes = analyzed.get("key_themes", [])
        if themes:
            queries.append(f"{state['industry']} {' '.join(themes[:3])}")
        
        # Query 2: Technical focus
        tech_focus = analyzed.get("technical_focus", "")
        if tech_focus:
            queries.append(f"{state['industry']} {tech_focus}")
        
        # Query 3: Business objectives
        objectives = analyzed.get("business_objectives", [])
        if objectives:
            queries.append(f"{' '.join(objectives[:2])} {state['industry']}")
        
        # Query 4: Solution areas
        solution_areas = analyzed.get("solution_areas", [])
        if solution_areas:
            queries.append(f"{' '.join(solution_areas[:2])} {state['industry']}")
        
        # Query 5: Project-specific
        query_parts = [state["industry"], state["project_name"]]
        for req in state["requirements"][:5]:
            query_parts.append(req.get("title", ""))
        queries.append(" ".join(query_parts))
        
        # Perform parallel searches
        all_results = []
        for query in queries[:4]:  # Limit to 4 queries
            try:
                results = await rag_service.search(query, top_k=5)
                all_results.extend(results)
            except Exception:
                continue
        
        # Deduplicate and rank by relevance
        seen_ids = set()
        evidence = []
        for result in all_results:
            result_id = result.get("id", "")
            if result_id and result_id not in seen_ids:
                seen_ids.add(result_id)
                relevance = 1 - result.get("distance", 1.0)
                evidence.append({
                    "content": result.get("content", ""),
                    "metadata": result.get("metadata", {}),
                    "relevance": relevance,
                    "source": result_id,
                    "query_match": True
                })
        
        # Sort by relevance
        evidence.sort(key=lambda x: x.get("relevance", 0), reverse=True)
        
        return {
            **state,
            "evidence": evidence[:15],  # Top 15 most relevant
            "status": "research_complete"
        }
    
    except Exception as e:
        return {
            **state,
            "errors": [f"Research agent error: {str(e)}"],
            "evidence": [],
            "status": "research_failed"
        }


async def section_planner_agent(state: WorkflowState, db=None) -> WorkflowState:
    """Plan optimal section structure and content strategy for each section."""
    try:
        vertex_client = get_vertex_client()
        analyzed = state.get("analyzed_requirements", {})
        template_id = state.get("template_id")
        
        # Try to fetch template sections from database
        sections_to_plan = []
        
        if template_id and db:
            try:
                template = db["templates"].find_one({"_id": template_id})
                if template and template.get("sections"):
                    sections_to_plan = [s.get("title", "") for s in template.get("sections", []) if s.get("title")]
            except Exception:
                pass
        
        # Fallback to defaults if no template or template has no sections
        if not sections_to_plan:
            sections_to_plan = [
                "Executive Summary",
                "Company Overview",
                "Understanding of Requirements",
                "Proposed Solution",
                "Technical Approach",
                "Project Timeline",
                "Team & Resources",
                "Pricing & Investment"
            ]
        
        planning_prompt = f"""Create a CONCISE content plan for each proposal section.

Project: {state['project_name']}
Client: {state['client_name']}
Industry: {state['industry']}

Key Themes: {', '.join(analyzed.get('key_themes', [])[:3])}
Critical Requirements: {', '.join(analyzed.get('critical_requirements', [])[:3])}
Business Objectives: {', '.join(analyzed.get('business_objectives', [])[:3])}

Sections to plan:
{json.dumps(sections_to_plan)}

For each section, provide BRIEF planning (keep content compact):
{{
  "sections": [
    {{
      "title": "section title",
      "content_strategy": "1-2 sentence strategy",
      "key_points": ["point1", "point2"],
      "requirements_to_address": ["req1", "req2"],
      "evidence_to_use": ["evidence_type1"],
      "word_count_target": 250,
      "tone_guidance": "professional"
    }}
  ]
}}

IMPORTANT: You MUST generate a plan entry for EVERY section listed above ({len(sections_to_plan)} sections total). Do NOT merge, skip, or omit any section.
Keep word_count_target between 200-400 words per section.
Return ONLY valid JSON."""

        response = await vertex_client.generate_text(
            prompt=planning_prompt,
            system_prompt="You are a proposal strategist. Create brief, focused content plans. Keep sections concise.",
            temperature=0.4,
            generation_config={
                "responseMimeType": "application/json",
                "maxOutputTokens": 8192,
            }
        )
        
        json_str = response.strip()
        if json_str.startswith("```json"):
            json_str = json_str[7:]
        if json_str.startswith("```"):
            json_str = json_str[3:]
        if json_str.endswith("```"):
            json_str = json_str[:-3]
        
        plan_data = json.loads(json_str.strip())
        
        return {
            **state,
            "section_plan": plan_data,
            "status": "planning_complete"
        }
    
    except Exception as e:
        return {
            **state,
            "errors": [f"Section planner error: {str(e)}"],
            "section_plan": {},
            "status": "planning_failed"
        }


async def content_writer_agent(state: WorkflowState) -> WorkflowState:
    """Content Writer Agent: Generates high-quality section content following the plan."""
    try:
        vertex_client = get_vertex_client()
        section_plan = state.get("section_plan", {})
        evidence = state.get("evidence", [])
        analyzed = state.get("analyzed_requirements", {})
        tone = state.get("tone", "professional")
        
        sections_planned = section_plan.get("sections", [])
        if not sections_planned:
            # Use template sections from state if available (populated by run_proposal_workflow)
            template_section_titles = state.get("template_sections", [])
            if template_section_titles:
                sections_planned = [{"title": title} for title in template_section_titles]
            else:
                sections_planned = [{"title": title} for title in [
                    "Executive Summary", "Company Overview", "Understanding of Requirements",
                    "Proposed Solution", "Technical Approach", "Project Timeline",
                    "Team & Resources", "Pricing & Investment"
                ]]
        
        # Prepare evidence summary
        evidence_summary = "\n\n".join([
            f"Evidence {i+1} (Relevance: {e.get('relevance', 0):.2f}):\n{e.get('content', '')[:500]}"
            for i, e in enumerate(evidence[:5])
        ])
        
        # Prepare value proposition context if available
        value_prop = state.get("value_proposition", {})
        # Ensure value_prop is a dict, not a string or None
        if not isinstance(value_prop, dict):
            value_prop = {}
        value_prop_context = ""
        if value_prop:
            vp_parts = []
            if value_prop.get("main_proposition"):
                vp_parts.append(f"Main Value Proposition: {value_prop.get('main_proposition')}")
            if value_prop.get("differentiators"):
                diff_list = [f"- {d.get('title', '')}: {d.get('description', '')}" for d in value_prop.get('differentiators', [])[:3]]
                vp_parts.append(f"Key Differentiators:\n{chr(10).join(diff_list)}")
            if value_prop.get("recommended_emphasis"):
                vp_parts.append(f"Points to Emphasize: {', '.join(value_prop.get('recommended_emphasis', [])[:3])}")
            value_prop_context = "\n\n".join(vp_parts)
        
        # Prepare default requirements summary (will be customized per section if needed)
        default_requirements_summary = "\n".join([
            f"- {r.get('title', '')}: {r.get('description', '')}"
            for r in state["requirements"][:20]
        ])
        
        generated_sections = []
        
        for i, plan_item in enumerate(sections_planned):
            section_title = plan_item.get("title", "")
            strategy = plan_item.get("content_strategy", "")
            key_points = plan_item.get("key_points", [])
            reqs_to_address = plan_item.get("requirements_to_address", [])
            word_target = plan_item.get("word_count_target", 400)
            tone_guidance = plan_item.get("tone_guidance", tone)
            
            # Special formatting instructions for specific sections
            format_instructions = ""
            section_requirements_summary = default_requirements_summary
            
            if section_title.lower() == "company overview":
                format_instructions = """
IMPORTANT FORMATTING REQUIREMENT:
- Write as a continuous paragraph (NOT bullet points)
- Use smooth transitions between sentences
- Flow naturally from company background to capabilities to value proposition
- Maximum 2-3 paragraphs total
- No lists, no bullet points, just flowing narrative text"""
            
            elif section_title.lower() == "understanding of requirements" or section_title.lower() == "understanding requirements":
                # Prepare detailed requirements for this section
                detailed_requirements = []
                for req in state["requirements"][:30]:  # Include more requirements here
                    req_text = f"• {req.get('title', '')}"
                    description = req.get('description', '')
                    if description:
                        req_text += f": {description}"
                    category = req.get('category', 'functional')
                    priority = req.get('priority', 'medium')
                    req_text += f" [{category.upper()}, {priority.upper()} Priority]"
                    detailed_requirements.append(req_text)
                
                format_instructions = f"""
IMPORTANT FORMATTING REQUIREMENT:
- Start with a brief introductory paragraph (2-3 sentences) summarizing your understanding
- Then list requirements as detailed bullet points with full descriptions
- Each bullet point should be on its own line with proper formatting
- Include requirement category and priority in brackets
- Use this format for each requirement:
{chr(10).join(detailed_requirements[:15])}
- Ensure each requirement point includes the title, description, category, and priority"""
                
                # Use detailed requirements for this section
                section_requirements_summary = "\n".join(detailed_requirements)
            
            writing_prompt = f"""Write a professional proposal section following this plan.

Project: {state['project_name']}
Client: {state['client_name']}
Your Company Name: {state.get('company_name', 'TechCorp')}
Industry: {state['industry']}

Section: {section_title}

Content Strategy: {strategy}

Key Points to Include:
{chr(10).join(f"- {p}" for p in key_points[:8])}

Requirements to Address:
{chr(10).join(f"- {r}" for r in reqs_to_address[:10]) if reqs_to_address and section_title.lower() != "understanding of requirements" and section_title.lower() != "understanding requirements" else section_requirements_summary[:1500]}

Relevant Evidence:
{evidence_summary[:2000]}

{f"Value Proposition Context (USE THIS TO TAILOR THE CONTENT):{chr(10)}{value_prop_context}" if value_prop_context else ""}

Key Themes from Analysis:
{', '.join(analyzed.get('key_themes', [])[:5])}

Tone: {tone_guidance}
Target Length: {word_target} words
{format_instructions}

Write compelling, specific content that:
1. Directly addresses the requirements
2. Uses evidence and metrics where appropriate
3. Follows the content strategy
4. Matches the specified tone
5. Is persuasive and client-focused
6. Incorporates the value proposition and differentiators where relevant

Return only the section content as plain text (no markdown, no JSON)."""

            content = await vertex_client.generate_text(
                prompt=writing_prompt,
                system_prompt="""You are a senior consultant at a top-tier strategy firm (McKinsey, Bain, BCG).

WRITING PRINCIPLES:
1. **Pyramid Principle**: Lead with the answer, then support with evidence
2. **Quantified Outcomes**: Include specific metrics, percentages, timeframes
3. **Client-Centric**: Every sentence should answer "Why should the client care?"
4. **Active Voice**: Use decisive language ("We will deliver..." not "We aim to...")
5. **Evidence-Based**: Every claim must be backed by proof points or case studies

FORBIDDEN:
- Generic statements ("world-class", "cutting-edge" without proof)
- Passive voice ("it is believed that...")
- Filler words ("basically", "essentially", "in order to")
- Vague timelines ("soon", "quickly") - use specific dates/durations

TARGET: 200-300 words per section. Be CONCISE but IMPACTFUL. Every word must earn its place.""",
                temperature=0.5
            )
            
            word_count = len(content.split())
            generated_sections.append({
                "id": str(uuid.uuid4()),
                "title": section_title,
                "content": content.strip(),
                "order": i,
                "word_count": word_count,
                "status": "ai-generated"
            })
            
            # Rate limiting between sections - increased to prevent 429 errors
            if i < len(sections_planned) - 1:
                await asyncio.sleep(2.0)
        
        return {
            **state,
            "sections": generated_sections,
            "status": "writing_complete"
        }
    
    except Exception as e:
        return {
            **state,
            "errors": [f"Content writer error: {str(e)}"],
            "status": "writing_failed"
        }


async def case_study_linker_agent(state: WorkflowState, db) -> WorkflowState:
    """Intelligently link relevant case studies to proposal sections."""
    try:
        evidence = state.get("evidence", [])
        sections = state.get("sections", [])
        
        # Extract case study IDs from evidence metadata
        case_study_ids = set()
        for ev in evidence:
            metadata = ev.get("metadata", {})
            cs_id = metadata.get("case_study_id") or metadata.get("document_id")
            if cs_id:
                case_study_ids.add(cs_id)
        
        # Get case studies from database
        linked_case_studies = []
        if case_study_ids:
            cursor = db["case_studies"].find({"_id": {"$in": list(case_study_ids)}})
            linked_case_studies = [
                {"id": cs.get("_id"), "title": cs.get("title")}
                for cs in cursor
            ]
        else:
            # Fallback: get case studies by industry
            cursor = db["case_studies"].find({"industry": state.get("industry")}).limit(3)
            linked_case_studies = [
                {"id": cs.get("_id"), "title": cs.get("title")}
                for cs in cursor
            ]
        
        # Link case studies to sections based on content similarity
        case_study_links = {}
        
        for section in sections:
            section_title = section.get("title", "").lower()
            section_content = section.get("content", "")[:500].lower()
            
            relevant_case_studies = []
            
            # Simple keyword matching based on section type
            for ev in evidence[:10]:
                metadata = ev.get("metadata", {})
                cs_id = metadata.get("case_study_id") or metadata.get("document_id")
                if cs_id and ev.get("relevance", 0) > 0.7:
                    relevant_case_studies.append(cs_id)
                    if len(relevant_case_studies) >= 2:
                        break
            
            # Fallback: link first available case studies
            if not relevant_case_studies and linked_case_studies:
                relevant_case_studies = [cs["id"] for cs in linked_case_studies[:2]]
            
            case_study_links[section.get("id", "")] = relevant_case_studies[:2]
        
        return {
            **state,
            "case_study_links": case_study_links,
            "linked_case_studies": linked_case_studies,
            "status": "linking_complete"
        }
    
    except Exception as e:
        return {
            **state,
            "errors": [f"Case study linker error: {str(e)}"],
            "case_study_links": {},
            "linked_case_studies": [],
            "status": "linking_failed"
        }


async def quality_reviewer_agent(state: WorkflowState) -> WorkflowState:
    """Quality Reviewer Agent: Reviews content quality and generates scores."""
    try:
        vertex_client = get_vertex_client()
        sections = state.get("sections", [])
        analyzed = state.get("analyzed_requirements", {})
        
        quality_scores = {}
        total_score = 0
        
        # Review each section
        for section in sections[:4]:  # Review first 4 sections in detail
            section_title = section.get("title", "")
            section_content = section.get("content", "")[:800]
            
            review_prompt = f"""Review this proposal section for quality.

Section: {section_title}

Content:
{section_content}

Key Themes to Address: {', '.join(analyzed.get('key_themes', [])[:5])}

Provide a JSON review:
{{
  "quality_score": 0-100,
  "strengths": ["strength1", ...],
  "weaknesses": ["weakness1", ...],
  "completeness": "how well it addresses requirements",
  "persuasiveness": "assessment of persuasiveness"
}}

Return ONLY valid JSON."""

            try:
                response = await vertex_client.generate_text(
                    prompt=review_prompt,
                    system_prompt="You are a senior proposal quality reviewer. Be thorough and constructive.",
                    temperature=0.3,
                    generation_config={
                        "responseMimeType": "application/json",
                        "maxOutputTokens": 1024,
                    }
                )
                
                json_str = response.strip()
                if json_str.startswith("```json"):
                    json_str = json_str[7:]
                if json_str.startswith("```"):
                    json_str = json_str[3:]
                if json_str.endswith("```"):
                    json_str = json_str[:-3]
                
                review_data = json.loads(json_str.strip())
                score = review_data.get("quality_score", 75)
                quality_scores[section.get("id", "")] = score
                total_score += score
            except Exception:
                quality_scores[section.get("id", "")] = 75
                total_score += 75
        
        # Calculate overall confidence score
        if quality_scores:
            avg_score = total_score / len(quality_scores)
        else:
            avg_score = 75
        
        # Boost score based on evidence and requirements coverage
        evidence_count = len(state.get("evidence", []))
        requirements_count = len(state.get("requirements", []))
        boost = min(10, (evidence_count * 0.5) + (requirements_count * 0.3))
        
        confidence_score = min(95, avg_score + boost)
        
        return {
            **state,
            "quality_scores": quality_scores,
            "confidence_score": confidence_score,
            "status": "review_complete"
        }
    
    except Exception as e:
        return {
            **state,
            "errors": [f"Quality reviewer error: {str(e)}"],
            "quality_scores": {},
            "confidence_score": 70,
            "status": "review_failed"
        }


async def enhancement_agent(state: WorkflowState) -> WorkflowState:
    """Enhancement Agent: Generates AI suggestions for content improvement."""
    try:
        vertex_client = get_vertex_client()
        sections = state.get("sections", [])
        ai_suggestions = {}
        
        # Generate suggestions for first 3 sections
        for section in sections[:3]:
            section_id = section.get("id", "")
            section_content = section.get("content", "")[:1000]
            section_title = section.get("title", "")
            
            enhancement_prompt = f"""Generate AI improvement suggestions for this proposal section.

Section: {section_title}

Content:
{section_content}

Provide 2-3 specific suggestions as JSON:
{{
  "suggestions": [
    {{
      "type": "improvement|expansion|alternative",
      "original_text": "text to improve",
      "suggested_text": "improved text",
      "reason": "why this improves the content",
      "confidence": 0-100
    }}
  ]
}}

Focus on:
- Making language more persuasive
- Adding specific metrics or data
- Improving clarity
- Strengthening value propositions

Return ONLY valid JSON."""

            try:
                response = await vertex_client.generate_text(
                    prompt=enhancement_prompt,
                    system_prompt="You are a proposal enhancement specialist. Generate actionable improvement suggestions.",
                    temperature=0.5,
                    generation_config={
                        "responseMimeType": "application/json",
                        "maxOutputTokens": 2048,
                    }
                )
                
                json_str = response.strip()
                if json_str.startswith("```json"):
                    json_str = json_str[7:]
                if json_str.startswith("```"):
                    json_str = json_str[3:]
                if json_str.endswith("```"):
                    json_str = json_str[:-3]
                
                enhancement_data = json.loads(json_str.strip())
                suggestions = enhancement_data.get("suggestions", [])
                
                # Format suggestions for UI
                formatted_suggestions = []
                for i, sug in enumerate(suggestions[:3]):
                    formatted_suggestions.append({
                        "id": f"{section_id}_sug_{i}",
                        "type": sug.get("type", "improvement"),
                        "originalText": sug.get("original_text", ""),
                        "suggestedText": sug.get("suggested_text", ""),
                        "reason": sug.get("reason", ""),
                        "confidence": sug.get("confidence", 75),
                        "applied": False
                    })
                
                ai_suggestions[section_id] = formatted_suggestions
            except Exception:
                ai_suggestions[section_id] = []
        
        return {
            **state,
            "ai_suggestions": ai_suggestions,
            "status": "enhancement_complete"
        }
    
    except Exception as e:
        return {
            **state,
            "errors": [f"Enhancement agent error: {str(e)}"],
            "ai_suggestions": {},
            "status": "enhancement_failed"
        }


# ============================================================================
# NEW INDUSTRY-GRADE AGENTS
# ============================================================================

async def competitive_positioning_agent(state: WorkflowState) -> WorkflowState:
    """
    Competitive Positioning Agent: Identifies key differentiators and win themes.
    Uses McKinsey-style strategic positioning analysis.
    """
    try:
        vertex_client = get_vertex_client()
        analyzed = state.get("analyzed_requirements", {})
        evidence = state.get("evidence", [])
        value_prop = state.get("value_proposition", {}) or {}
        
        # Build context from evidence and requirements
        evidence_summary = "\n".join([
            f"- {e.get('content', '')[:200]}" for e in evidence[:5]
        ])
        
        positioning_prompt = f"""You are a McKinsey-level strategy consultant analyzing competitive positioning for a proposal.

Project: {state['project_name']}
Client: {state['client_name']}
Industry: {state['industry']}
Your Company: {state.get('company_name', 'TechCorp')}

Client's Key Pain Points:
{chr(10).join(analyzed.get('pain_points_inferred', ['Not specified'])[:5])}

Client's Business Objectives:
{chr(10).join(analyzed.get('business_objectives', ['Not specified'])[:5])}

Your Company's Capabilities (from evidence):
{evidence_summary}

Existing Value Proposition:
{value_prop.get('main_proposition', 'Not specified')}

Generate a strategic competitive positioning analysis as JSON:
{{
    "win_themes": [
        {{
            "theme": "Theme name (e.g., 'Proven Industry Expertise')",
            "rationale": "Why this theme resonates with the client",
            "proof_points": ["Specific evidence point 1", "Evidence point 2"],
            "client_benefit": "How this benefits the client specifically"
        }}
    ],
    "key_differentiators": [
        {{
            "differentiator": "What makes you different",
            "vs_competition": "How this compares to typical competitors",
            "quantified_value": "Specific metric or outcome (e.g., '30% faster delivery')"
        }}
    ],
    "positioning_statement": "A single compelling sentence that captures your unique value for this client",
    "recommended_emphasis": ["Key point 1 to emphasize throughout proposal", "Key point 2"],
    "risks_to_address": ["Potential client concern 1", "Concern 2"]
}}

Generate 3-5 win themes and 3-4 differentiators. Be SPECIFIC and QUANTIFIED where possible.
Return ONLY valid JSON."""

        response = await vertex_client.generate_text(
            prompt=positioning_prompt,
            system_prompt="You are a senior strategy consultant specializing in competitive positioning and win strategy. Be specific, quantified, and client-focused.",
            temperature=0.4,
            generation_config={
                "responseMimeType": "application/json",
                "maxOutputTokens": 3000,
            }
        )
        
        json_str = response.strip()
        if json_str.startswith("```json"):
            json_str = json_str[7:]
        if json_str.startswith("```"):
            json_str = json_str[3:]
        if json_str.endswith("```"):
            json_str = json_str[:-3]
        
        positioning_data = json.loads(json_str.strip())
        
        return {
            **state,
            "win_themes": positioning_data.get("win_themes", []),
            "competitive_positioning": positioning_data,
            "status": "positioning_complete"
        }
    
    except Exception as e:
        return {
            **state,
            "errors": [f"Competitive positioning error: {str(e)}"],
            "win_themes": [],
            "competitive_positioning": {},
            "status": "positioning_failed"
        }


async def executive_summary_optimizer(state: WorkflowState) -> WorkflowState:
    """
    Executive Summary Optimizer: Rewrites executive summary using 
    Situation-Complication-Resolution (SCR) framework for maximum impact.
    """
    try:
        vertex_client = get_vertex_client()
        sections = state.get("sections", [])
        positioning = state.get("competitive_positioning", {})
        win_themes = state.get("win_themes", [])
        analyzed = state.get("analyzed_requirements", {})
        
        # Find the executive summary section
        exec_summary_idx = None
        exec_summary_content = ""
        for i, section in enumerate(sections):
            if "executive" in section.get("title", "").lower() and "summary" in section.get("title", "").lower():
                exec_summary_idx = i
                exec_summary_content = section.get("content", "")
                break
        
        if exec_summary_idx is None:
            # No executive summary found, skip optimization
            return {
                **state,
                "executive_summary_optimized": False,
                "status": "exec_summary_not_found"
            }
        
        # Build win themes summary
        themes_summary = "\n".join([
            f"- {t.get('theme', '')}: {t.get('rationale', '')}"
            for t in win_themes[:3]
        ])
        
        optimization_prompt = f"""You are a senior partner at a top-tier consulting firm (McKinsey/Bain/BCG).
Rewrite this executive summary using the SITUATION-COMPLICATION-RESOLUTION (SCR) framework.

Project: {state['project_name']}
Client: {state['client_name']}
Industry: {state['industry']}
Your Company: {state.get('company_name', 'TechCorp')}

CURRENT EXECUTIVE SUMMARY:
{exec_summary_content}

KEY WIN THEMES TO INCORPORATE:
{themes_summary}

POSITIONING STATEMENT:
{positioning.get('positioning_statement', 'Not available')}

CLIENT'S KEY PAIN POINTS:
{chr(10).join(analyzed.get('pain_points_inferred', [])[:3])}

REWRITE REQUIREMENTS:
1. **SITUATION** (2-3 sentences): Acknowledge the client's current state and strategic context
2. **COMPLICATION** (2-3 sentences): Articulate the challenges and urgency they face
3. **RESOLUTION** (3-4 sentences): Present your solution as the clear answer, with specific outcomes

STYLE REQUIREMENTS:
- Use confident, authoritative language ("We will deliver..." not "We hope to...")
- Include at least ONE quantified outcome (percentage, timeframe, or metric)
- Make the client the hero of the story
- Be concise but impactful (250-350 words maximum)
- End with a compelling call to action

Write the optimized executive summary as plain text. No JSON, no markdown headers."""

        optimized_content = await vertex_client.generate_text(
            prompt=optimization_prompt,
            system_prompt="You are a McKinsey senior partner writing executive summaries. Your writing is crisp, confident, and client-focused. You never use filler words or vague language.",
            temperature=0.5
        )
        
        # Update the executive summary section
        updated_sections = []
        for i, section in enumerate(sections):
            if i == exec_summary_idx:
                updated_section = {
                    **section,
                    "content": optimized_content.strip(),
                    "word_count": len(optimized_content.split()),
                    "status": "ai-optimized"
                }
                updated_sections.append(updated_section)
            else:
                updated_sections.append(section)
        
        return {
            **state,
            "sections": updated_sections,
            "executive_summary_optimized": True,
            "status": "exec_summary_optimized"
        }
    
    except Exception as e:
        return {
            **state,
            "errors": [f"Executive summary optimizer error: {str(e)}"],
            "executive_summary_optimized": False,
            "status": "exec_summary_optimization_failed"
        }


async def compliance_checker_agent(state: WorkflowState) -> WorkflowState:
    """
    Compliance Checker Agent: Verifies all RFP requirements are addressed.
    Generates a compliance matrix and identifies gaps.
    """
    try:
        vertex_client = get_vertex_client()
        requirements = state.get("requirements", [])
        sections = state.get("sections", [])
        
        # Combine all section content for analysis
        all_content = "\n\n".join([
            f"=== {s.get('title', '')} ===\n{s.get('content', '')}"
            for s in sections
        ])
        
        # Prepare requirements list
        requirements_list = "\n".join([
            f"{i+1}. [{r.get('category', 'general').upper()}] {r.get('title', '')}: {r.get('description', '')[:150]}"
            for i, r in enumerate(requirements[:30])
        ])
        
        compliance_prompt = f"""Analyze whether this proposal addresses all the RFP requirements.

REQUIREMENTS TO CHECK:
{requirements_list}

PROPOSAL CONTENT:
{all_content[:8000]}

For each requirement, determine if it is:
- FULLY_ADDRESSED: Requirement is clearly and completely addressed
- PARTIALLY_ADDRESSED: Requirement is mentioned but not fully covered
- NOT_ADDRESSED: Requirement is not mentioned or addressed

Return a JSON compliance report:
{{
    "compliance_matrix": [
        {{
            "requirement_index": 1,
            "requirement_title": "Requirement title",
            "status": "FULLY_ADDRESSED|PARTIALLY_ADDRESSED|NOT_ADDRESSED",
            "evidence": "Quote or reference from proposal that addresses this",
            "recommendation": "If not fully addressed, what should be added"
        }}
    ],
    "overall_compliance_score": 0-100,
    "critical_gaps": ["List of critical requirements not addressed"],
    "recommendations": ["Top 3 recommendations to improve compliance"]
}}

Be thorough but practical. Focus on the most important requirements.
Return ONLY valid JSON."""

        response = await vertex_client.generate_text(
            prompt=compliance_prompt,
            system_prompt="You are a proposal compliance auditor. Be thorough and identify any gaps in requirement coverage.",
            temperature=0.3,
            generation_config={
                "responseMimeType": "application/json",
                "maxOutputTokens": 4000,
            }
        )
        
        json_str = response.strip()
        if json_str.startswith("```json"):
            json_str = json_str[7:]
        if json_str.startswith("```"):
            json_str = json_str[3:]
        if json_str.endswith("```"):
            json_str = json_str[:-3]
        
        compliance_data = json.loads(json_str.strip())
        
        return {
            **state,
            "compliance_status": compliance_data,
            "status": "compliance_check_complete"
        }
    
    except Exception as e:
        return {
            **state,
            "errors": [f"Compliance checker error: {str(e)}"],
            "compliance_status": {},
            "status": "compliance_check_failed"
        }


async def final_polish_agent(state: WorkflowState) -> WorkflowState:
    """
    Final Polish Agent: Ensures professional consistency across all sections.
    Checks terminology, tone, and flow.
    """
    try:
        vertex_client = get_vertex_client()
        sections = state.get("sections", [])
        tone = state.get("tone", "professional")
        company_name = state.get("company_name", "TechCorp")
        
        polished_sections = []
        
        for section in sections:
            section_content = section.get("content", "")
            section_title = section.get("title", "")
            
            # Skip if content is too short
            if len(section_content) < 100:
                polished_sections.append(section)
                continue
            
            polish_prompt = f"""Polish this proposal section for professional consistency.

SECTION: {section_title}

CONTENT:
{section_content}

REQUIREMENTS:
1. Ensure consistent use of company name: "{company_name}"
2. Replace any passive voice with active voice where appropriate
3. Ensure all acronyms are defined on first use
4. Maintain {tone} tone throughout
5. Remove any filler words (e.g., "basically", "essentially", "in order to")
6. Ensure confident language ("will" instead of "would", "can" instead of "could")
7. Fix any grammatical errors

IMPORTANT:
- Preserve the original meaning and structure
- Do not add new information
- Keep the same approximate length
- Return ONLY the polished content, no commentary

Return the polished section content as plain text."""

            polished_content = await vertex_client.generate_text(
                prompt=polish_prompt,
                system_prompt="You are a professional editor specializing in business proposals. Polish content for clarity and professionalism without changing the meaning.",
                temperature=0.3
            )
            
            polished_sections.append({
                **section,
                "content": polished_content.strip(),
                "word_count": len(polished_content.split()),
                "status": "polished"
            })
            
            # Rate limiting
            await asyncio.sleep(1.0)
        
        return {
            **state,
            "sections": polished_sections,
            "status": "polish_complete"
        }
    
    except Exception as e:
        return {
            **state,
            "errors": [f"Final polish error: {str(e)}"],
            "status": "polish_failed"
        }


def should_continue(state: WorkflowState) -> str:
    """Determine if workflow should continue or end."""
    status = state.get("status", "")
    
    # Check for failures
    if "failed" in status:
        return "end"
    
    # If we've completed all steps, end
    if status == "enhancement_complete":
        return "end"
    
    return "continue"


def create_proposal_workflow(db) -> StateGraph:
    """Create the enhanced LangGraph workflow for proposal generation with industry-grade agents."""
    workflow = StateGraph(WorkflowState)
    
    # Add all agents as nodes
    workflow.add_node("analyze_requirements", requirement_analyzer_agent)
    workflow.add_node("research", research_agent)
    
    # Section planner needs db to fetch templates
    async def section_planner_wrapper(state: WorkflowState) -> WorkflowState:
        return await section_planner_agent(state, db)
    
    workflow.add_node("plan_sections", section_planner_wrapper)
    
    # === NEW: Competitive Positioning Agent (after planning, before writing) ===
    workflow.add_node("competitive_positioning", competitive_positioning_agent)
    
    workflow.add_node("write_content", content_writer_agent)
    
    # Case study linker needs db, so we create a wrapper with closure
    async def case_study_linker_wrapper(state: WorkflowState) -> WorkflowState:
        return await case_study_linker_agent(state, db)
    
    workflow.add_node("link_case_studies", case_study_linker_wrapper)
    workflow.add_node("review_quality", quality_reviewer_agent)
    workflow.add_node("enhance", enhancement_agent)
    
    # === NEW: Industry-Grade Agents ===
    workflow.add_node("executive_summary_optimizer", executive_summary_optimizer)
    workflow.add_node("compliance_checker", compliance_checker_agent)
    workflow.add_node("final_polish", final_polish_agent)
    
    # Define the workflow path - ENHANCED PIPELINE
    # Step 1: Analyzing RFP requirements
    workflow.set_entry_point("analyze_requirements")
    
    # Step 2: Processing knowledge base
    workflow.add_edge("analyze_requirements", "research")
    
    # Step 3: Planning sections
    workflow.add_edge("research", "plan_sections")
    
    # Step 3.5: NEW - Competitive positioning (win themes, differentiators)
    workflow.add_edge("plan_sections", "competitive_positioning")
    
    # Step 4: Generating proposal sections (now informed by positioning)
    workflow.add_edge("competitive_positioning", "write_content")
    
    # Step 5: Link case studies
    workflow.add_edge("write_content", "link_case_studies")
    
    # Step 6: Quality review
    workflow.add_edge("link_case_studies", "review_quality")
    
    # Step 7: Generate AI suggestions for enhancement
    workflow.add_edge("review_quality", "enhance")
    
    # Step 8: NEW - Optimize Executive Summary with SCR framework
    workflow.add_edge("enhance", "executive_summary_optimizer")
    
    # Step 9: NEW - Compliance check (verify all requirements addressed)
    workflow.add_edge("executive_summary_optimizer", "compliance_checker")
    
    # Step 10: NEW - Final polish (consistency, tone, grammar)
    workflow.add_edge("compliance_checker", "final_polish")
    
    # End workflow
    workflow.add_edge("final_polish", END)
    
    return workflow.compile()


async def run_proposal_workflow(
    project_id: str,
    project_name: str,
    client_name: str,
    industry: str,
    requirements: List[Dict[str, Any]],
    db,
    tone: str = "professional",
    template_id: Optional[str] = None,
    max_iterations: int = 1
) -> Dict[str, Any]:
    """Execute the full proposal generation workflow."""
    
    # Fetch saved value proposition from project
    value_proposition = None
    try:
        project = db["projects"].find_one({"_id": project_id})
        if project and project.get("value_proposition"):
            value_proposition = project.get("value_proposition")
    except Exception:
        pass
        
    # Fetch company name from config
    company_name = "PresalePilot"
    try:
        org_config = db["app_config"].find_one({"_id": "organization"})
        if org_config and org_config.get("company_name"):
            company_name = org_config.get("company_name")
    except Exception:
        pass
    
    # Pre-fetch template section titles so they're available throughout the workflow
    template_section_titles = []
    if template_id:
        try:
            template = db["templates"].find_one({"_id": template_id})
            if template and template.get("sections"):
                template_section_titles = [
                    s.get("title", "") for s in template.get("sections", []) if s.get("title")
                ]
        except Exception:
            pass
    
    initial_state: WorkflowState = {
        "project_id": project_id,
        "project_name": project_name,
        "client_name": client_name,
        "industry": industry,
        "requirements": requirements,
        "analyzed_requirements": {},
        "evidence": [],
        "section_plan": {},
        "sections": [],
        "case_study_links": {},
        "ai_suggestions": {},
        "quality_scores": {},
        "confidence_score": 0.0,
        "iteration": 0,
        "max_iterations": max_iterations,
        "status": "started",
        "errors": [],
        "tone": tone,
        "template_id": template_id,
        "linked_case_studies": [],
        "value_proposition": value_proposition,
        "company_name": company_name,
        # NEW: Industry-grade fields
        "win_themes": [],
        "competitive_positioning": {},
        "compliance_status": {},
        "executive_summary_optimized": False,
        "template_sections": template_section_titles,
    }
    
    import logging
    _wf_logger = logging.getLogger(__name__)
    _wf_logger.info(
        "[WORKFLOW] Starting proposal workflow template_id=%s template_sections=%d",
        template_id,
        len(template_section_titles),
    )
    
    workflow = create_proposal_workflow(db)
    
    final_state = await workflow.ainvoke(initial_state)
    
    # Format sections with case study links and AI suggestions
    formatted_sections = []
    case_study_links = final_state.get("case_study_links", {})
    ai_suggestions = final_state.get("ai_suggestions", {})
    
    # Deduplicate sections by title (keep only first occurrence)
    seen_titles = set()
    raw_sections = final_state.get("sections", [])
    
    for section in raw_sections:
        title = section.get("title", "")
        if title in seen_titles:
            continue  # Skip duplicate sections
        seen_titles.add(title)
        
        section_id = section.get("id", "")
        formatted_section = {
            "id": section.get("id", str(uuid.uuid4())),
            "title": title,
            "content": section.get("content", ""),
            "order": len(formatted_sections),  # Reorder based on unique sections
            "word_count": section.get("word_count", 0),
            "status": section.get("status", "ai-generated"),
            "linked_case_studies": case_study_links.get(section_id, []),
            "ai_suggestions": ai_suggestions.get(section_id, [])
        }
        formatted_sections.append(formatted_section)
        
        # Limit to 10 sections max
        if len(formatted_sections) >= 25:
            break
    
    return {
        "project_id": final_state["project_id"],
        "sections": formatted_sections,
        "confidence_score": final_state.get("confidence_score", 75),
        "linked_case_studies": final_state.get("linked_case_studies", []),
        "evidence_count": len(final_state.get("evidence", [])),
        "status": final_state.get("status", "completed"),
        "errors": final_state.get("errors", [])
    }
