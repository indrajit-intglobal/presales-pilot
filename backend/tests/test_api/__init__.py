"""Tests for authentication routes"""
import pytest
from fastapi.testclient import TestClient


@pytest.mark.unit
def test_health_endpoint(client: TestClient):
    """Test the health check endpoint"""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert "status" in data
    assert "version" in data


@pytest.mark.unit
def test_root_endpoint(client: TestClient):
    """Test the root endpoint"""
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert "name" in data
    assert "version" in data
    assert "status" in data
    assert data["status"] == "running"


@pytest.mark.unit  
def test_login_missing_credentials(client: TestClient):
    """Test login with missing credentials"""
    response = client.post("/api/v1/auth/login", json={})
    assert response.status_code == 422  # Validation error


@pytest.mark.unit
def test_register_missing_fields(client: TestClient):
    """Test registration with missing fields"""
    response = client.post("/api/v1/auth/register", json={"email": "test@example.com"})
    assert response.status_code == 422  # Validation error


@pytest.mark.unit
def test_register_invalid_email(client: TestClient):
    """Test registration with invalid email"""
    response = client.post("/api/v1/auth/register", json={
        "email": "invalid-email",
        "password": "password123",
        "fullname": "Test User"
    })
    assert response.status_code == 422  # Validation error
