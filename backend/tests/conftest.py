"""
Pytest configuration and fixtures
"""
import pytest
import asyncio
from typing import Generator, AsyncGenerator
from fastapi.testclient import TestClient
from pymongo.database import Database
from unittest.mock import MagicMock

import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent))

from app.main import app
from app.database.mongo import get_db
from app.core.security import get_current_user_from_token


@pytest.fixture(scope="session")
def event_loop():
    """Create an event loop for the test session"""
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    """Create a test client"""
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def mock_db() -> MagicMock:
    """Create a mock database"""
    db = MagicMock(spec=Database)
    return db


@pytest.fixture
def override_get_db(mock_db):
    """Override the get_db dependency"""
    async def _override_get_db():
        yield mock_db
    
    app.dependency_overrides[get_db] = _override_get_db
    yield
    app.dependency_overrides.clear()


@pytest.fixture
def mock_current_user():
    """Create a mock current user"""
    return {
        "sub": "test_user_id",
        "email": "test@example.com",
        "role": "analyst"
    }


@pytest.fixture
def override_get_current_user(mock_current_user):
    """Override the get_current_user dependency"""
    async def _override_get_current_user():
        return mock_current_user
    
    app.dependency_overrides[get_current_user_from_token] = _override_get_current_user
    yield
    app.dependency_overrides.clear()


@pytest.fixture
def auth_headers(mock_current_user) -> dict:
    """Create auth headers with a test token"""
    from app.core.security import create_access_token
    token = create_access_token(data={"sub": mock_current_user["sub"], "email": mock_current_user["email"]})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def sample_project():
    """Sample project data"""
    return {
        "_id": "test_project_123",
        "name": "Test Healthcare System",
        "client_name": "Test Hospital",
        "industry": "Healthcare",
        "status": "active",
        "user_id": "test_user_id",
        "created_at": "2025-01-01T00:00:00Z"
    }


@pytest.fixture
def sample_document():
    """Sample document data"""
    return {
        "_id": "test_doc_123",
        "project_id": "test_project_123",
        "filename": "test_rfp.pdf",
        "file_type": "pdf",
        "file_size": 1024,
        "extracted_text": "Sample RFP content...",
        "uploaded_at": "2025-01-01T00:00:00Z"
    }


@pytest.fixture
def sample_requirement():
    """Sample requirement data"""
    return {
        "_id": "test_req_123",
        "project_id": "test_project_123",
        "title": "User Authentication",
        "description": "Secure login system with multi-factor authentication",
        "category": "security",
        "priority": "high",
        "confidence": 0.95
    }
