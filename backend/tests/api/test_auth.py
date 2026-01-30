from fastapi.testclient import TestClient
from app.core.config import settings

def test_create_user(client: TestClient):
    response = client.post(
        f"{settings.API_V1_STR}/auth/register",
        json={"email": "test@example.com", "password": "password123"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "test@example.com"
    assert "id" in data
    assert "hashed_password" not in data  # Ensure security

def test_create_user_duplicate(client: TestClient):
    # Create first user
    client.post(
        f"{settings.API_V1_STR}/auth/register",
        json={"email": "test2@example.com", "password": "password123"},
    )
    # Create duplicate
    response = client.post(
        f"{settings.API_V1_STR}/auth/register",
        json={"email": "test2@example.com", "password": "password123"},
    )
    assert response.status_code == 400
    assert "already exists" in response.json()["detail"]

def test_login_user(client: TestClient):
    # Create user
    client.post(
        f"{settings.API_V1_STR}/auth/register",
        json={"email": "login@example.com", "password": "securepassword"},
    )
    # Login
    response = client.post(
        f"{settings.API_V1_STR}/auth/login",
        data={"username": "login@example.com", "password": "securepassword"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"

def test_login_user_wrong_password(client: TestClient):
    client.post(
        f"{settings.API_V1_STR}/auth/register",
        json={"email": "wrong@example.com", "password": "correct"},
    )
    response = client.post(
        f"{settings.API_V1_STR}/auth/login",
        data={"username": "wrong@example.com", "password": "wrong"},
    )
    assert response.status_code == 400
