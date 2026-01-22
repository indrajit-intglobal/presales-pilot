"""Tests for core security functions"""
import pytest
from datetime import timedelta, timezone, datetime
from app.core.security import (
    verify_password,
    get_password_hash,
    create_access_token,
    decode_access_token
)


@pytest.mark.unit
def test_password_hashing():
    """Test password hashing and verification"""
    password = "test_password_123"
    hashed = get_password_hash(password)
    
    assert hashed != password
    assert verify_password(password, hashed) is True
    assert verify_password("wrong_password", hashed) is False


@pytest.mark.unit
def test_create_access_token():
    """Test JWT token creation"""
    data = {"sub": "user123", "email": "test@example.com"}
    token = create_access_token(data)
    
    assert isinstance(token, str)
    assert len(token) > 0


@pytest.mark.unit
def test_create_access_token_with_expiry():
    """Test JWT token creation with custom expiry"""
    data = {"sub": "user123"}
    expires_delta = timedelta(minutes=30)
    token = create_access_token(data, expires_delta)
    
    assert isinstance(token, str)
    
    # Decode and check expiry
    payload = decode_access_token(token)
    assert "exp" in payload
    assert "sub" in payload
    assert payload["sub"] == "user123"


@pytest.mark.unit
def test_decode_access_token():
    """Test JWT token decoding"""
    data = {"sub": "user123", "email": "test@example.com"}
    token = create_access_token(data)
    
    payload = decode_access_token(token)
    assert payload["sub"] == "user123"
    assert payload["email"] == "test@example.com"


@pytest.mark.unit
def test_decode_invalid_token():
    """Test decoding invalid JWT token"""
    from fastapi import HTTPException
    
    with pytest.raises(HTTPException) as exc_info:
        decode_access_token("invalid_token")
    
    assert exc_info.value.status_code == 401
