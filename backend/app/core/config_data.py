"""
Configuration data management utilities.
"""
from typing import Dict, List, Any

# Application configuration data
CONFIG_DATA = {
    "industries": [
        "Technology",
        "Finance",
        "Healthcare",
        "Retail",
        "Manufacturing",
        "Banking & Finance",
        "Telecommunications",
        "Government",
        "Insurance",
        "Education",
        "Energy & Utilities",
        "Transportation & Logistics",
        "Media & Entertainment",
        "Real Estate",
        "Professional Services",
        "Other"
    ],
    "template_defaults": {
        "sections": [
            {
                "title": "Executive Summary",
                "content": "",
                "order": 0,
                "placeholders": ["{{company_name}}", "{{project_name}}"]
            },
            {
                "title": "Understanding of Requirements",
                "content": "",
                "order": 1,
                "placeholders": ["{{client_name}}", "{{requirements_summary}}"]
            },
            {
                "title": "Proposed Solution",
                "content": "",
                "order": 2,
                "placeholders": ["{{solution_overview}}", "{{key_benefits}}"]
            },
            {
                "title": "Implementation Approach",
                "content": "",
                "order": 3,
                "placeholders": ["{{timeline}}", "{{methodology}}"]
            },
            {
                "title": "Team & Resources",
                "content": "",
                "order": 4,
                "placeholders": ["{{team_members}}", "{{roles}}"]
            },
            {
                "title": "Pricing & Commercial Terms",
                "content": "",
                "order": 5,
                "placeholders": ["{{pricing}}", "{{payment_terms}}"]
            }
        ]
    },
    "analytics_settings": {
        "avg_project_value": 100000,  # Default $100k per project
        "currency": "USD"
    },
    "rag_settings": {
        "embedding_model": "text-embedding-ada-002",
        "top_k": 5,
        "auto_reindex": True
    }
}


def get_industries() -> List[str]:
    """Get list of supported industries."""
    return CONFIG_DATA["industries"]


def get_template_defaults() -> Dict[str, Any]:
    """Get default template structure."""
    return CONFIG_DATA["template_defaults"]


def get_analytics_settings() -> Dict[str, Any]:
    """Get analytics settings (default values)."""
    return CONFIG_DATA["analytics_settings"]


def get_rag_settings() -> Dict[str, Any]:
    """Get RAG settings (default values)."""
    return CONFIG_DATA["rag_settings"]


def get_config() -> Dict[str, Any]:
    """Get all configuration data."""
    return CONFIG_DATA

