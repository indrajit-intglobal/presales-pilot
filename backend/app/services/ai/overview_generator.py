"""
AI service to generate project overview summaries.
"""
from typing import List, Dict, Any
from pymongo.database import Database

from app.core.vertex_client import get_vertex_client


OVERVIEW_SYSTEM_PROMPT = """You are an expert project analyst. Generate detailed, comprehensive overview summaries for RFP projects based on the original RFP documents.

Your summaries should:
1. Base the overview entirely on the content provided from the original RFP documents
2. Provide a comprehensive understanding of the project scope, objectives, and context
3. Extract and highlight key information from the RFP document content
4. Mention specific details from the documents (client needs, project goals, scope, timeline mentions, etc.)
5. Be written as flowing paragraph text (not bullet points)
6. Be detailed and comprehensive (5-8 sentences or more as needed)
7. Focus on accurately representing what is described in the original RFP documents

IMPORTANT: You must base your response ONLY on the document content provided. Do not use generic statements or make assumptions beyond what is stated in the documents."""


OVERVIEW_PROMPT = """Generate a detailed, comprehensive project overview summary based on the original RFP document content provided below.

Project: {project_name}
Client: {client_name}
Industry: {industry}

Original RFP Document Content:
{document_content}

Generate a detailed paragraph overview that:
- Provides a comprehensive understanding based on the actual RFP document content
- Extracts and highlights key information directly from the documents
- Mentions specific details, objectives, scope, and context described in the documents
- Is written as flowing narrative text (no bullet points, no lists)
- Gives a complete, accurate picture of the project as described in the original RFP
- Uses specific information and details from the document content provided

Return only the overview paragraph text, no JSON formatting, no markdown. Base your response entirely on the document content provided."""


async def generate_project_overview(
    project: Dict[str, Any],
    requirements: List[Dict[str, Any]],
    db: Database
) -> str:
    """
    Generate an AI-powered overview summary for a project based on original RFP documents.
    
    Args:
        project: Project dictionary with name, client, industry, description
        requirements: List of requirement dictionaries
        db: Database connection
        
    Returns:
        Overview summary as a paragraph string
    """
    vertex_client = get_vertex_client()
    project_id = project.get("_id", "")
    
    # Fetch all processed documents for this project
    documents = list(db["documents"].find({
        "project_id": project_id,
        "status": "processed",
        "content": {"$exists": True, "$ne": None}
    }))
    
    # Combine document content (limit to reasonable size for LLM context)
    document_content_parts = []
    total_chars = 0
    max_chars = 12000  # Increased limit to get more comprehensive content
    
    for doc in documents:
        content = doc.get("content", "").strip()
        if content:
            doc_name = doc.get("name", "Unknown Document")
            # Take substantial portion from the beginning of each document
            # Beginning usually contains overview, executive summary, project description
            # Take first 4000 chars to get good coverage while staying within limits
            if len(content) > 4000:
                # Get first part (overview/intro) and try to get a middle section too
                content_sample = content[:4000] + "\n[... document continues ...]"
            else:
                content_sample = content
            
            document_content_parts.append(f"\n--- Document: {doc_name} ---\n{content_sample}")
            total_chars += len(content_sample)
            
            # Process up to 3 documents to get comprehensive coverage
            if len(document_content_parts) >= 3 or total_chars >= max_chars:
                break
    
    # Combine all document content
    if document_content_parts:
        document_content = "\n\n".join(document_content_parts)
    else:
        # Fallback: if no processed documents, use project description and requirements
        document_content = f"Project Description: {project.get('description', 'No description available')}\n\n"
        if requirements:
            req_summary = "\n".join([
                f"- {req.get('title', '')}: {req.get('description', '')}"
                for req in requirements[:10]
            ])
            document_content += f"Extracted Requirements:\n{req_summary}"
        else:
            document_content += "No requirements extracted yet."
    
    prompt = OVERVIEW_PROMPT.format(
        project_name=project.get("name", ""),
        client_name=project.get("client", ""),
        industry=project.get("industry", ""),
        document_content=document_content[:max_chars]  # Ensure we don't exceed limits
    )
    
    try:
        overview_text = await vertex_client.generate_text(
            prompt=prompt,
            system_prompt=OVERVIEW_SYSTEM_PROMPT,
            temperature=0.4,  # Lower temperature for more accurate extraction
            generation_config={
                "maxOutputTokens": 1024,  # Allow for detailed overviews
            }
        )
        
        return overview_text.strip()
    
    except Exception as e:
        # Fallback overview if AI generation fails
        import logging
        logger = logging.getLogger(__name__)
        logger.error(f"Error generating overview: {e}")
        
        if document_content_parts:
            # If we have documents but generation failed, provide basic summary
            return f"This project for {project.get('client', 'the client')} in the {project.get('industry', 'relevant')} industry involves work as described in the uploaded RFP documents. The documents outline the project scope, requirements, and objectives that need to be addressed through our proposed solution."
        else:
            return f"This project involves delivering solutions for {project.get('client', 'the client')} in the {project.get('industry', 'relevant')} industry. Please ensure RFP documents are uploaded and processed to generate a detailed overview based on the original document content."

