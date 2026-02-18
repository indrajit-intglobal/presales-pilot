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


def seed_generic_proposal_template(db: Database):
    """Seed the Generic Business Proposal template (19 sections) for Software Dev / System Integration projects."""
    template_id = "template-2"
    existing = db["templates"].find_one({"_id": template_id})
    if existing is not None:
        print("✓ Generic Business Proposal template already seeded")
        return

    now = datetime.utcnow()
    sections = [
        {
            "id": "gbp-sec-0", "order": 0,
            "title": "Cover Page",
            "content": (
                "Business Proposal cover with project name, client name, version number, date, "
                "presented by company details (name, tagline, website, email, phone), "
                "and a Statement of Confidentiality, Acknowledgment, Disclaimer, and Document Version Control table."
            ),
            "placeholders": [
                "{{project_name}}", "{{client_name}}", "{{company_name}}",
                "{{version}}", "{{date}}", "{{company_website}}",
                "{{company_email}}", "{{company_phone}}"
            ],
        },
        {
            "id": "gbp-sec-1", "order": 1,
            "title": "Executive Summary",
            "content": (
                "High-level summary including background of the project, current challenges faced by the client, "
                "proposed solution overview, key benefits, and major changes if this is a revision proposal."
            ),
            "placeholders": ["{{client_name}}", "{{project_name}}", "{{company_name}}"],
        },
        {
            "id": "gbp-sec-2", "order": 2,
            "title": "Project Objective",
            "content": (
                "Clearly define the primary objective, business goals, operational improvements, "
                "automation/efficiency goals, and compliance requirements. "
                "Include a Platform Overview subsection describing user-facing applications (Mobile/Web/Admin), "
                "automation flows, reporting features, notification systems, and security & compliance."
            ),
            "placeholders": ["{{project_name}}", "{{client_name}}"],
        },
        {
            "id": "gbp-sec-3", "order": 3,
            "title": "Scope of Work",
            "content": (
                "Define in-scope modules, roles & responsibilities, user types, and system workflows in a structured manner. "
                "Include a User Roles & Responsibilities table with columns: Role, Responsibilities, Platform Access. "
                "Example roles: End User, Admin, Operations, Super Admin."
            ),
            "placeholders": ["{{project_name}}"],
        },
        {
            "id": "gbp-sec-4", "order": 4,
            "title": "Functional Requirements",
            "content": (
                "Structure as a Feature Matrix table with columns: Req ID, Feature, Description, Technical Logic, Priority. "
                "Include requirements such as Create Request, View Requests, Cancel Request, etc. "
                "Each requirement must have a unique ID (FR-001, FR-002, ...) and priority (Must/Should/Could)."
            ),
            "placeholders": ["{{project_name}}"],
        },
        {
            "id": "gbp-sec-5", "order": 5,
            "title": "Integration Scenarios",
            "content": (
                "Describe all third-party integrations including: External System Integration (API-based integration, "
                "data format expectations, billing system integration, notification gateway integration) and "
                "Data Transmission details (frequency, trigger mechanism, error handling, retry mechanism, audit logs)."
            ),
            "placeholders": ["{{project_name}}"],
        },
        {
            "id": "gbp-sec-6", "order": 6,
            "title": "Client Dependencies",
            "content": (
                "List all items required from the client: API documentation, test environment, area master data, "
                "pricing rules, notification templates, role mapping, security access credentials."
            ),
            "placeholders": ["{{client_name}}"],
        },
        {
            "id": "gbp-sec-7", "order": 7,
            "title": "Assumptions",
            "content": (
                "Project-Specific Assumptions: scope limited to specific modules, cloud infrastructure provisioned, "
                "APIs accessible, network stable, no hardware installation included. "
                "General Terms: single point of contact, working hours, communication tools, support process."
            ),
            "placeholders": ["{{project_name}}", "{{client_name}}"],
        },
        {
            "id": "gbp-sec-8", "order": 8,
            "title": "Exclusions",
            "content": (
                "Out of scope items presented as a table with columns: Item, Description. "
                "Common exclusions: Invoice Generation (only data export), Hardware Installation, "
                "Multi-language support (English only), Legacy Modifications."
            ),
            "placeholders": ["{{project_name}}"],
        },
        {
            "id": "gbp-sec-9", "order": 9,
            "title": "Platform Specification",
            "content": (
                "Table format with columns: Platform, OS, Browser, Version. "
                "Cover Android (12+, Mobile Only), iOS (15+, Mobile Only), "
                "Web (Chrome, Safari, Edge — Latest 3 Versions)."
            ),
            "placeholders": ["{{project_name}}"],
        },
        {
            "id": "gbp-sec-10", "order": 10,
            "title": "Technology Stack",
            "content": (
                "Table format with columns: Technology, Purpose, Rationale. "
                "Cover Backend (API & Business Logic — Scalable), Database (Data storage — Secure), "
                "Frontend (Web dashboard — Interactive), Mobile (Android/iOS — Native performance)."
            ),
            "placeholders": ["{{project_name}}"],
        },
        {
            "id": "gbp-sec-11", "order": 11,
            "title": "Project Execution Plan",
            "content": (
                "Development Methodology: Agile Scrum (Sprint Planning, Daily Standups, Sprint Review, "
                "Sprint Retrospective, Product Backlog, Sprint Backlog). "
                "QA Process: Requirement Analysis, Test Plan Preparation, Test Case Design, Build Testing, "
                "Defect Logging, Regression Testing, UAT & Sign-off."
            ),
            "placeholders": ["{{project_name}}", "{{company_name}}"],
        },
        {
            "id": "gbp-sec-12", "order": 12,
            "title": "Team Composition",
            "content": (
                "Table format with columns: Role, Responsibility. "
                "Include: Project Manager (Timeline & Delivery), Tech Lead (Architecture), "
                "Backend Dev (APIs), Frontend Dev (Web), Mobile Dev (Android/iOS), QA Engineer (Testing)."
            ),
            "placeholders": ["{{company_name}}"],
        },
        {
            "id": "gbp-sec-13", "order": 13,
            "title": "Deliverables",
            "content": (
                "List all deliverables: Mobile Application (Android/iOS), Admin Web Portal, Backend APIs, "
                "Integration Modules, Reporting Module, Documentation, Deployment Support."
            ),
            "placeholders": ["{{project_name}}"],
        },
        {
            "id": "gbp-sec-14", "order": 14,
            "title": "Commercials & Payment Terms",
            "content": (
                "Time & Cost Estimation table (Phase, Timeline, Cost) covering Design, Development, UAT, Go-Live. "
                "Payment Milestones table (Milestone, %): Advance 30%, Design Completion 20%, "
                "Development 50% — 20%, Development Completion 20%, UAT & Go Live 10%."
            ),
            "placeholders": ["{{project_name}}", "{{client_name}}"],
        },
        {
            "id": "gbp-sec-15", "order": 15,
            "title": "Change Management",
            "content": (
                "All scope changes must follow: Formal Change Request Form, Impact Analysis (Cost & Timeline), "
                "Client Approval, Signed Confirmation. Include Change Request Template fields: "
                "Project Name, Change No, Requested By, Description, Scope/Cost/Timeline Impact, Approval Signatures."
            ),
            "placeholders": ["{{project_name}}", "{{client_name}}"],
        },
        {
            "id": "gbp-sec-16", "order": 16,
            "title": "Governance Model",
            "content": (
                "Communication Plan table (Type, Frequency, Owner): "
                "Weekly Status Report (Weekly, PM), Demo (Monthly, Tech Lead), "
                "Governance Meeting (Monthly, Stakeholders)."
            ),
            "placeholders": ["{{project_name}}", "{{company_name}}"],
        },
        {
            "id": "gbp-sec-17", "order": 17,
            "title": "Ownership & Escalation",
            "content": (
                "Ownership of Work: Client retains data/deliverable ownership, source code handover post payment, "
                "no IP claim by development team. "
                "Escalation Matrix table (Level, Role, Contact): "
                "L1 Project Manager, L2 Delivery Manager, L3 Account Manager, L4 Director."
            ),
            "placeholders": ["{{client_name}}", "{{company_name}}"],
        },
        {
            "id": "gbp-sec-18", "order": 18,
            "title": "Annexure",
            "content": (
                "Supporting documents: SOP — Development Methodology, QA Process, "
                "Technical Architecture, Contact Information."
            ),
            "placeholders": ["{{company_name}}"],
        },
    ]

    doc = {
        "_id": template_id,
        "name": "Generic Business Proposal",
        "description": "Comprehensive long-form business proposal template for Software Development / System Integration projects. Covers 19 sections from Cover Page through Annexure.",
        "industry": None,
        "sections": sections,
        "created_at": now,
        "updated_at": now,
    }
    db["templates"].insert_one(doc)
    print("✓ Seeded Generic Business Proposal template (19 sections)")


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
        seed_generic_proposal_template(db)
        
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
