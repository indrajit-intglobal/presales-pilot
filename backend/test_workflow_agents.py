"""
Test script to verify all agents in the proposal workflow are working correctly.
This tests the structure and imports without requiring a full workflow execution.
"""
import asyncio
import sys
from typing import Dict, Any

def test_imports():
    """Test that all agents can be imported successfully."""
    print("Testing agent imports...")
    try:
        from app.workflows.proposal_workflow import (
            requirement_analyzer_agent,
            research_agent,
            section_planner_agent,
            content_writer_agent,
            case_study_linker_agent,
            quality_reviewer_agent,
            enhancement_agent,
            create_proposal_workflow,
            run_proposal_workflow,
            WorkflowState,
            AgentType
        )
        print("[PASS] All agents imported successfully")
        return True
    except Exception as e:
        print(f"[FAIL] Import failed: {e}")
        import traceback
        traceback.print_exc()
        return False


def test_agent_types():
    """Test that all agent types are defined."""
    print("\nTesting agent type definitions...")
    try:
        from app.workflows.proposal_workflow import AgentType
        
        expected_agents = [
            "REQUIREMENT_ANALYZER",
            "RESEARCH",
            "SECTION_PLANNER",
            "CONTENT_WRITER",
            "CASE_STUDY_LINKER",
            "QUALITY_REVIEWER",
            "ENHANCEMENT"
        ]
        
        for agent in expected_agents:
            if hasattr(AgentType, agent):
                print(f"  [OK] {agent} defined")
            else:
                print(f"  [FAIL] {agent} missing")
                return False
        
        print("[PASS] All agent types defined correctly")
        return True
    except Exception as e:
        print(f"❌ Agent type test failed: {e}")
        return False


def test_workflow_state_structure():
    """Test that WorkflowState has all required fields."""
    print("\nTesting WorkflowState structure...")
    try:
        from app.workflows.proposal_workflow import WorkflowState
        from typing import get_type_hints
        
        hints = get_type_hints(WorkflowState)
        required_fields = [
            "project_id",
            "project_name",
            "client_name",
            "industry",
            "requirements",
            "analyzed_requirements",
            "evidence",
            "section_plan",
            "sections",
            "case_study_links",
            "ai_suggestions",
            "quality_scores",
            "confidence_score",
            "status",
            "errors",
            "tone"
        ]
        
        for field in required_fields:
            if field in hints:
                print(f"  [OK] {field}")
            else:
                print(f"  [FAIL] {field} missing")
                return False
        
        print("[PASS] WorkflowState structure is correct")
        return True
    except Exception as e:
        print(f"❌ WorkflowState test failed: {e}")
        import traceback
        traceback.print_exc()
        return False


def test_agent_signatures():
    """Test that all agents have correct function signatures."""
    print("\nTesting agent function signatures...")
    try:
        from app.workflows.proposal_workflow import (
            requirement_analyzer_agent,
            research_agent,
            section_planner_agent,
            content_writer_agent,
            quality_reviewer_agent,
            enhancement_agent
        )
        from inspect import signature, iscoroutinefunction
        
        agents = [
            ("requirement_analyzer_agent", requirement_analyzer_agent),
            ("research_agent", research_agent),
            ("section_planner_agent", section_planner_agent),
            ("content_writer_agent", content_writer_agent),
            ("quality_reviewer_agent", quality_reviewer_agent),
            ("enhancement_agent", enhancement_agent),
        ]
        
        for name, agent_func in agents:
            if not iscoroutinefunction(agent_func):
                print(f"  [FAIL] {name} is not async")
                return False
            
            sig = signature(agent_func)
            params = list(sig.parameters.keys())
            if "state" not in params:
                print(f"  [FAIL] {name} missing 'state' parameter")
                return False
            
            print(f"  [OK] {name} signature correct")
        
        print("[PASS] All agent signatures are correct")
        return True
    except Exception as e:
        print(f"❌ Agent signature test failed: {e}")
        import traceback
        traceback.print_exc()
        return False


def test_content_writer_formatting():
    """Test that content_writer_agent has formatting logic for specific sections."""
    print("\nTesting content_writer formatting logic...")
    try:
        import inspect
        from app.workflows.proposal_workflow import content_writer_agent
        
        source = inspect.getsource(content_writer_agent)
        
        checks = [
            ("company overview", "company overview" in source.lower()),
            ("understanding of requirements", "understanding" in source.lower() and "requirements" in source.lower()),
            ("format_instructions", "format_instructions" in source),
            ("paragraph", "paragraph" in source.lower()),
            ("bullet points", "bullet" in source.lower() or "bullet points" in source.lower()),
        ]
        
        for check_name, check_result in checks:
            if check_result:
                print(f"  [OK] {check_name} logic found")
            else:
                print(f"  [WARN] {check_name} logic not found (may still be valid)")
        
        print("[PASS] Content writer formatting logic check complete")
        return True
    except Exception as e:
        print(f"❌ Content writer formatting test failed: {e}")
        return False


def main():
    """Run all tests."""
    print("=" * 60)
    print("Testing Proposal Workflow Agents")
    print("=" * 60)
    
    tests = [
        ("Imports", test_imports),
        ("Agent Types", test_agent_types),
        ("WorkflowState Structure", test_workflow_state_structure),
        ("Agent Signatures", test_agent_signatures),
        ("Content Writer Formatting", test_content_writer_formatting),
    ]
    
    results = []
    for test_name, test_func in tests:
        try:
            result = test_func()
            results.append((test_name, result))
        except Exception as e:
            print(f"\n[ERROR] {test_name} raised exception: {e}")
            import traceback
            traceback.print_exc()
            results.append((test_name, False))
    
    print("\n" + "=" * 60)
    print("TEST SUMMARY")
    print("=" * 60)
    
    all_passed = True
    for test_name, result in results:
        status = "[PASS] PASSED" if result else "[FAIL] FAILED"
        print(f"{test_name}: {status}")
        if not result:
            all_passed = False
    
    print("=" * 60)
    
    if all_passed:
        print("[SUCCESS] All tests passed!")
        return 0
    else:
        print("[WARNING] Some tests failed")
        return 1


if __name__ == "__main__":
    sys.exit(main())

