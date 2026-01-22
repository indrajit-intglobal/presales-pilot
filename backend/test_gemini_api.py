"""
Test script to validate Vertex AI REST API connection and proposal generation workflow
"""
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from app.core.vertex_client import get_vertex_client
from app.core.config import settings


async def test_vertex_ai_api():
    """Test basic Vertex AI REST API connectivity"""
    print("=" * 60)
    print("Testing Vertex AI REST API Connection")
    print("=" * 60)
    
    print(f"\n✓ Project ID configured: {bool(settings.VERTEX_PROJECT_ID)}")
    print(f"✓ API Key configured: {bool(settings.VERTEX_API_KEY)}")
    print(f"✓ Location: {settings.VERTEX_LOCATION}")
    print(f"✓ Model: {settings.VERTEX_MODEL}")
    api_url = f"https://{settings.VERTEX_LOCATION}-aiplatform.googleapis.com/v1/projects/{settings.VERTEX_PROJECT_ID}/locations/{settings.VERTEX_LOCATION}/publishers/google/models/{settings.VERTEX_MODEL}:generateContent"
    print(f"✓ API URL: {api_url}")
    
    try:
        vertex_client = get_vertex_client()
        print("\n✓ Vertex client initialized")
        
        # Test simple text generation
        print("\n[TEST 1] Simple text generation...")
        response = await vertex_client.generate_text(
            prompt="Write a one-sentence description of cloud computing.",
            temperature=0.3
        )
        print(f"✓ Response received ({len(response)} chars)")
        print(f"  Sample: {response[:100]}...")
        
        # Test with system prompt
        print("\n[TEST 2] Text generation with system prompt...")
        response = await vertex_client.generate_text(
            prompt="Explain the benefits of microservices architecture.",
            system_prompt="You are a technical consultant. Be concise and professional.",
            temperature=0.5
        )
        print(f"✓ Response received ({len(response)} chars)")
        print(f"  Sample: {response[:100]}...")
        
        # Test proposal section generation
        print("\n[TEST 3] Proposal section generation...")
        proposal_prompt = """Write a professional proposal section for:
Project: Healthcare Management System
Client: City Hospital
Industry: Healthcare

Section: Executive Summary

Requirements to address:
- Patient record management
- Appointment scheduling
- Billing integration

Write 200-300 words of professional proposal content."""
        
        response = await vertex_client.generate_text(
            prompt=proposal_prompt,
            system_prompt="You are an expert proposal writer. Write compelling, evidence-based content.",
            temperature=0.5
        )
        print(f"✓ Proposal section generated ({len(response)} chars, ~{len(response.split())} words)")
        print(f"\n--- Generated Content ---")
        print(response[:500])
        if len(response) > 500:
            print(f"... ({len(response) - 500} more chars)")
        
        print("\n" + "=" * 60)
        print("✅ ALL TESTS PASSED - Vertex AI REST API is working correctly!")
        print("=" * 60)
        return True
        
    except Exception as e:
        print(f"\n❌ ERROR: {type(e).__name__}: {e}")
        import traceback
        traceback.print_exc()
        return False


async def test_proposal_workflow():
    """Test the complete proposal generation workflow"""
    print("\n\n" + "=" * 60)
    print("Testing Proposal Generation Workflow")
    print("=" * 60)
    
    try:
        from app.workflows.proposal_workflow import run_proposal_workflow
        
        # Mock project data
        test_requirements = [
            {
                "title": "User Authentication",
                "description": "Secure login system with multi-factor authentication",
                "category": "security"
            },
            {
                "title": "Data Analytics Dashboard",
                "description": "Real-time analytics and reporting capabilities",
                "category": "functional"
            },
            {
                "title": "API Integration",
                "description": "RESTful API for third-party integrations",
                "category": "technical"
            }
        ]
        
        print("\n[WORKFLOW TEST] Running proposal workflow...")
        print(f"  Project: Test Healthcare System")
        print(f"  Requirements: {len(test_requirements)}")
        
        result = await run_proposal_workflow(
            project_id="test-project-123",
            project_name="Healthcare Management System",
            client_name="City Hospital",
            industry="Healthcare",
            requirements=test_requirements,
            max_iterations=1
        )
        
        print(f"\n✓ Workflow completed")
        print(f"  Status: {result.get('status')}")
        print(f"  Sections generated: {len(result.get('sections', []))}")
        print(f"  Confidence score: {result.get('confidence_score')}")
        print(f"  Evidence count: {result.get('evidence_count')}")
        print(f"  Iterations: {result.get('iterations')}")
        
        if result.get('errors'):
            print(f"  Errors: {result.get('errors')}")
        
        # Display section titles
        if result.get('sections'):
            print("\n  Generated sections:")
            for section in result.get('sections', []):
                word_count = section.get('word_count', 0)
                print(f"    - {section.get('title')}: {word_count} words")
        
        print("\n" + "=" * 60)
        print("✅ WORKFLOW TEST PASSED!")
        print("=" * 60)
        return True
        
    except Exception as e:
        print(f"\n❌ WORKFLOW ERROR: {type(e).__name__}: {e}")
        import traceback
        traceback.print_exc()
        return False


async def main():
    """Run all tests"""
    print("\n🚀 Starting Vertex AI REST API and Workflow Tests\n")
    
    # Test 1: Basic API
    api_test = await test_vertex_ai_api()
    
    # Test 2: Workflow (only if API test passed)
    workflow_test = False
    if api_test:
        workflow_test = await test_proposal_workflow()
    
    # Summary
    print("\n\n" + "=" * 60)
    print("TEST SUMMARY")
    print("=" * 60)
    print(f"Vertex AI API Test: {'✅ PASSED' if api_test else '❌ FAILED'}")
    print(f"Workflow Test: {'✅ PASSED' if workflow_test else '❌ FAILED'}")
    print("=" * 60)
    
    return api_test and workflow_test


if __name__ == "__main__":
    success = asyncio.run(main())
    sys.exit(0 if success else 1)
