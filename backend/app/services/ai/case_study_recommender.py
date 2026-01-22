from typing import List, Dict, Any, Optional
from pymongo.database import Database

from app.services.rag_service import get_rag_service


async def recommend_case_studies(
    project: dict,
    requirements: List[dict],
    max_results: int,
    industry_filter: Optional[str],
    db: Database
) -> List[Dict[str, Any]]:
    rag_service = get_rag_service()
    
    query_parts = [
        project.get("industry", ""),
        project.get("name", ""),
        project.get("client", ""),
    ]
    
    for req in requirements[:5]:
        query_parts.append(req.get("title", ""))
    
    query = " ".join(query_parts)
    
    filters = {"type": "case_study"}
    if industry_filter:
        filters["industry"] = industry_filter
    
    search_results = await rag_service.search(
        query=query,
        top_k=max_results * 2,
        filters=filters
    )
    
    case_study_ids = set()
    recommendations = []
    
    for result in search_results:
        cs_id = result.get("metadata", {}).get("case_study_id")
        if not cs_id or cs_id in case_study_ids:
            continue
        
        case_study_ids.add(cs_id)
        
        case_study = db["case_studies"].find_one({"_id": cs_id})
        if case_study is None:
            continue
        
        distance = result.get("distance", 1.0)
        relevance_score = max(0, min(100, (1 - distance) * 100))
        
        match_reasons = []
        if (case_study.get("industry") or "").lower() == (project.get("industry") or "").lower():
            match_reasons.append(f"Same industry: {case_study.get('industry')}")
            relevance_score = min(100, relevance_score + 10)
        
        for req in requirements:
            if (req.get("title") or "").lower() in (case_study.get("summary") or "").lower():
                match_reasons.append(f"Addresses requirement: {req.get('title')}")
                relevance_score = min(100, relevance_score + 5)
        
        if not match_reasons:
            match_reasons.append("General relevance based on project context")
        
        recommendations.append({
            "case_study": {
                "id": case_study.get("_id"),
                "title": case_study.get("title"),
                "client": case_study.get("client"),
                "industry": case_study.get("industry"),
                "summary": case_study.get("summary"),
                "metrics": case_study.get("metrics_json") or [],
                "tags": case_study.get("tags") or [],
                "index_status": case_study.get("index_status", "processing"),
            },
            "relevance_score": round(relevance_score, 1),
            "match_reasons": match_reasons[:3]
        })
        
        if len(recommendations) >= max_results:
            break
    
    # Filter by relevance score threshold
    recommendations = [r for r in recommendations if r["relevance_score"] > 50]

    
    recommendations.sort(key=lambda x: x["relevance_score"], reverse=True)
    
    return recommendations
