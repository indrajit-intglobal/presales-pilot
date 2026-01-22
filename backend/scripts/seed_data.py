"""
Seed script to populate the database with demo data for PresalePilot.
Run with: python -m scripts.seed_data
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from datetime import datetime, timedelta
from pymongo.database import Database

from app.database.mongo import get_mongo_client
from app.core.config import settings
from app.core.security import get_password_hash


def seed_users(db: Database):
    users = [
        {
            "_id": "user-analyst-1",
            "email": "analyst@indusnet.com",
            "name": "Sarah Chen",
            "password_hash": get_password_hash("password123"),
            "role": "analyst",
            "avatar": None,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow(),
        },
        {
            "_id": "user-analyst-2",
            "email": "david.kim@indusnet.com",
            "name": "David Kim",
            "password_hash": get_password_hash("password123"),
            "role": "analyst",
            "avatar": None,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow(),
        },
        {
            "_id": "user-manager-1",
            "email": "manager@indusnet.com",
            "name": "Michael Roberts",
            "password_hash": get_password_hash("password123"),
            "role": "manager",
            "avatar": None,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow(),
        },
    ]

    inserted = 0
    for user in users:
        existing = db["users"].find_one({"email": user["email"]})
        if existing is None:
            db["users"].insert_one(user)
            inserted += 1
    print(f"✓ Seeded users (inserted {inserted})")


def seed_projects(db: Database):
    now = datetime.utcnow()
    projects = [
        {
            "_id": "proj-1",
            "name": "Digital Transformation Initiative",
            "client": "TechCorp Global",
            "industry": "Technology",
            "description": "Comprehensive digital transformation project covering cloud migration, process automation, and data analytics implementation.",
            "status": "in-progress",
            "deadline": datetime.utcnow() + timedelta(days=30),
            "win_probability": 78.0,
            "owner_id": "user-analyst-1",
            "created_at": now,
            "updated_at": now,
        },
        {
            "_id": "proj-2",
            "name": "Cloud Migration Project",
            "client": "GlobalBank Corp",
            "industry": "Finance",
            "description": "Enterprise cloud migration for Fortune 500 bank infrastructure.",
            "status": "review",
            "deadline": datetime.utcnow() + timedelta(days=15),
            "win_probability": 85.0,
            "owner_id": "user-analyst-1",
            "created_at": now,
            "updated_at": now,
        },
        {
            "_id": "proj-3",
            "name": "Platform Modernization",
            "client": "HealthPlus Inc",
            "industry": "Healthcare",
            "description": "Legacy platform modernization with HIPAA-compliant cloud infrastructure.",
            "status": "draft",
            "deadline": datetime.utcnow() + timedelta(days=45),
            "win_probability": 62.0,
            "owner_id": "user-analyst-2",
            "created_at": now,
            "updated_at": now,
        },
        {
            "_id": "proj-4",
            "name": "AI Integration Suite",
            "client": "RetailMax Ltd",
            "industry": "Retail",
            "description": "AI-powered customer service and analytics platform implementation.",
            "status": "approved",
            "deadline": datetime.utcnow() - timedelta(days=5),
            "win_probability": 92.0,
            "owner_id": "user-analyst-1",
            "created_at": now,
            "updated_at": now,
        },
        {
            "_id": "proj-5",
            "name": "Security Overhaul",
            "client": "FinServe Group",
            "industry": "Finance",
            "description": "Complete security infrastructure upgrade and compliance implementation.",
            "status": "in-progress",
            "deadline": datetime.utcnow() + timedelta(days=60),
            "win_probability": 71.0,
            "owner_id": "user-analyst-2",
            "created_at": now,
            "updated_at": now,
        },
    ]

    inserted = 0
    for project in projects:
        existing = db["projects"].find_one({"_id": project["_id"]})
        if existing is None:
            db["projects"].insert_one(project)
            inserted += 1
    print(f"✓ Seeded projects (inserted {inserted})")


def seed_requirements(db: Database):
    now = datetime.utcnow()
    requirements = [
        {
            "_id": "req-1",
            "project_id": "proj-1",
            "title": "Cloud Infrastructure Migration",
            "description": "Migrate existing on-premise infrastructure to AWS cloud environment",
            "category": "technical",
            "priority": "high",
            "confidence": 94.0,
            "source": "Page 12, Section 3.1",
            "created_at": now,
            "updated_at": now,
        },
        {
            "_id": "req-2",
            "project_id": "proj-1",
            "title": "Data Analytics Platform",
            "description": "Implement real-time analytics dashboard with BI capabilities",
            "category": "functional",
            "priority": "high",
            "confidence": 88.0,
            "source": "Page 18, Section 4.2",
            "created_at": now,
            "updated_at": now,
        },
        {
            "_id": "req-3",
            "project_id": "proj-1",
            "title": "Process Automation",
            "description": "Automate key business processes using RPA and workflow engines",
            "category": "business",
            "priority": "medium",
            "confidence": 76.0,
            "source": "Page 24, Section 5.1",
            "created_at": now,
            "updated_at": now,
        },
        {
            "_id": "req-4",
            "project_id": "proj-1",
            "title": "GDPR Compliance",
            "description": "Ensure all data handling meets GDPR requirements",
            "category": "compliance",
            "priority": "high",
            "confidence": 92.0,
            "source": "Page 8, Section 2.3",
            "created_at": now,
            "updated_at": now,
        },
        {
            "_id": "req-5",
            "project_id": "proj-1",
            "title": "API Integration Layer",
            "description": "Build RESTful API layer for third-party integrations",
            "category": "technical",
            "priority": "medium",
            "confidence": 85.0,
            "source": "Page 30, Section 6.2",
            "created_at": now,
            "updated_at": now,
        },
    ]

    inserted = 0
    for req in requirements:
        existing = db["requirements"].find_one({"_id": req["_id"]})
        if existing is None:
            db["requirements"].insert_one(req)
            inserted += 1
    print(f"✓ Seeded requirements (inserted {inserted})")


def seed_case_studies(db: Database):
    now = datetime.utcnow()
    case_studies = [
        {
            "_id": "cs-1",
            "title": "Enterprise Cloud Migration for Fortune 500 Bank",
            "client": "GlobalBank Corp",
            "industry": "Finance",
            "summary": "Successfully migrated legacy banking infrastructure to AWS, achieving 40% cost reduction and 99.99% uptime.",
            "metrics_json": ["40% cost reduction", "99.99% uptime", "6-month delivery"],
            "tags": ["Cloud", "AWS", "Banking", "Migration"],
            "embedding_id": None,
            "index_status": "indexed",
            "relevance_score": None,
            "created_at": now,
            "updated_at": now,
        },
        {
            "_id": "cs-2",
            "title": "AI-Powered Customer Service Platform",
            "client": "RetailMax Ltd",
            "industry": "Retail",
            "summary": "Implemented conversational AI reducing support tickets by 60% while improving customer satisfaction scores.",
            "metrics_json": ["60% ticket reduction", "35% CSAT improvement", "$2M annual savings"],
            "tags": ["AI", "Customer Service", "Automation"],
            "embedding_id": None,
            "index_status": "indexed",
            "relevance_score": None,
            "created_at": now,
            "updated_at": now,
        },
        {
            "_id": "cs-3",
            "title": "Healthcare Data Platform Modernization",
            "client": "HealthPlus Inc",
            "industry": "Healthcare",
            "summary": "Built HIPAA-compliant data platform enabling real-time patient analytics across 200+ facilities.",
            "metrics_json": ["200+ facilities", "Real-time analytics", "HIPAA compliant"],
            "tags": ["Healthcare", "Data Platform", "Compliance"],
            "embedding_id": None,
            "index_status": "indexed",
            "relevance_score": None,
            "created_at": now,
            "updated_at": now,
        },
        {
            "_id": "cs-4",
            "title": "Supply Chain Optimization with IoT",
            "client": "ManufactureCo",
            "industry": "Manufacturing",
            "summary": "Deployed IoT sensors and ML models to optimize supply chain, reducing inventory costs by 25%.",
            "metrics_json": ["25% inventory cost reduction", "15% efficiency gain", "10,000+ sensors"],
            "tags": ["IoT", "Manufacturing", "ML", "Supply Chain"],
            "embedding_id": None,
            "index_status": "indexed",
            "relevance_score": None,
            "created_at": now,
            "updated_at": now,
        },
    ]

    inserted = 0
    for cs in case_studies:
        existing = db["case_studies"].find_one({"_id": cs["_id"]})
        if existing is None:
            db["case_studies"].insert_one(cs)
            inserted += 1
    print(f"✓ Seeded case studies (inserted {inserted})")


def seed_templates(db: Database):
    template_id = "template-1"
    existing = db["templates"].find_one({"_id": template_id})
    if existing is not None:
        print("✓ Templates already seeded")
        return

    now = datetime.utcnow()
    sections = [
        {"id": "sec-1", "title": "Executive Summary", "order": 0, "content": "", "placeholders": ["client_name", "project_name"]},
        {"id": "sec-2", "title": "Understanding of Requirements", "order": 1, "content": "", "placeholders": ["requirements_list"]},
        {"id": "sec-3", "title": "Proposed Solution", "order": 2, "content": "", "placeholders": ["solution_overview"]},
        {"id": "sec-4", "title": "Technical Approach", "order": 3, "content": "", "placeholders": ["technical_details"]},
        {"id": "sec-5", "title": "Project Timeline", "order": 4, "content": "", "placeholders": ["timeline"]},
        {"id": "sec-6", "title": "Team & Resources", "order": 5, "content": "", "placeholders": ["team_details"]},
        {"id": "sec-7", "title": "Risk Mitigation", "order": 6, "content": "", "placeholders": ["risks"]},
        {"id": "sec-8", "title": "Investment Summary", "order": 7, "content": "", "placeholders": ["pricing"]},
    ]

    doc = {
        "_id": template_id,
        "name": "Standard Proposal",
        "description": "Comprehensive proposal template with all standard sections",
        "industry": None,
        "sections": sections,
        "created_at": now,
        "updated_at": now,
    }
    db["templates"].insert_one(doc)
    print("✓ Seeded template with sections")


def main():
    """Run all seed functions."""
    print("\n🌱 Seeding PresalePilot database...\n")

    client = get_mongo_client()
    db = client[settings.MONGODB_DB_NAME]
    try:
        seed_users(db)
        seed_projects(db)
        seed_requirements(db)
        seed_case_studies(db)
        seed_templates(db)
        
        print("\n✅ Database seeding complete!\n")
        print("Demo credentials:")
        print("  Analyst: analyst@indusnet.com / password123")
        print("  Manager: manager@indusnet.com / password123\n")
        
    except Exception as e:
        print(f"\n❌ Error seeding database: {e}")
        raise
    finally:
        try:
            client.close()
        except Exception:
            pass


if __name__ == "__main__":
    main()
