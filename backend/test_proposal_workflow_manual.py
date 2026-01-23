"""Test proposal workflow to see what's being returned"""
import asyncio
from app.database.mongo import get_mongo_client
from app.core.config import settings
from app.workflows.proposal_workflow import run_proposal_workflow

async def test_workflow():
    client = get_mongo_client()
    db = client[settings.MONGODB_DB_NAME]
    
    # Get a project with requirements
    project = db["projects"].find_one()
    if not project:
        print("No projects found")
        return
    
    print(f"Project: {project['name']}")
    
    requirements = list(db["requirements"].find({"project_id": project["_id"]}))
    print(f"Requirements found: {len(requirements)}")
    
    if len(requirements) == 0:
        print("No requirements found - cannot generate proposal")
        return
    
    print("\nRunning proposal workflow...")
    
    try:
        result = await run_proposal_workflow(
            project_id=project["_id"],
            project_name=project["name"],
            client_name=project.get("client", "Client"),
            industry=project.get("industry", "Technology"),
            requirements=requirements[:10],  # Limit to 10 for testing
            db=db,
            tone="professional",
            template_id=None,
            max_iterations=1
        )
        
        print(f"\nWorkflow result:")
        print(f"Status: {result.get('status')}")
        print(f"Sections count: {len(result.get('sections', []))}")
        print(f"Confidence score: {result.get('confidence_score')}")
        print(f"Errors: {result.get('errors', [])}")
        
        sections = result.get('sections', [])
        if sections:
            print(f"\nFirst section:")
            first = sections[0]
            print(f"  Title: {first.get('title')}")
            print(f"  Content length: {len(first.get('content', ''))}")
            print(f"  Word count: {first.get('word_count', 0)}")
            if first.get('content'):
                print(f"  Content preview: {first['content'][:150]}...")
        else:
            print("\nNO SECTIONS GENERATED!")
            
    except Exception as e:
        print(f"\nWorkflow failed with error: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(test_workflow())
