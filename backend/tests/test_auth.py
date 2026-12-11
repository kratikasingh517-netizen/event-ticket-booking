
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.database import Base, get_db
from app.auth import create_access_token, verify_access_token
from app.dependencies import get_current_user

@pytest.fixture
def client():
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool
    )

    TestingSessionLocal = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=test_engine
    )

    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


def test_user_registration(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Kratika",
            "email": "kratika@example.com",
            "password": "SecurePass123"
        }
    )

    assert response.status_code == 201

    data = response.json()

    assert data["name"] == "Kratika"
    assert data["email"] == "kratika@example.com"
    assert "password" not in data
    assert "password_hash" not in data


def test_duplicate_email_registration(client):
    user = {
        "name": "Kratika",
        "email": "kratika@example.com",
        "password": "SecurePass123"
    }

    first_response = client.post(
        "/api/auth/register", json=user
    )

    second_response = client.post(
        "/api/auth/register", json=user
    )

    assert first_response.status_code == 201
    assert second_response.status_code == 409


def test_invalid_email_registration(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Kratika",
            "email": "invalid-email",
            "password": "SecurePass123"
        }
    )

    assert response.status_code == 422


def test_short_password_registration(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Kratika",
            "email": "short@example.com",
            "password": "123"
        }
    )

    assert response.status_code == 422

def test_user_login_success(client):
    # First, register a user
    client.post(
        "/api/auth/register",
        json={
            "name": "Kratika",
            "email": "kratika@example.com",
            "password": "SecurePass123"
        }
    )

    # Now, login with correct credentials
    response = client.post(
        "/api/auth/login",
        json={
            "email": "kratika@example.com",
            "password": "SecurePass123"
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert "access_token" in data
    assert data["token_type"] == "bearer"


def test_user_login_wrong_password(client):
    # First, register a user
    client.post(
        "/api/auth/register",
        json={
            "name": "Kratika",
            "email": "kratika@example.com",
            "password": "SecurePass123"
        }
    )

    # Login with incorrect password
    response = client.post(
        "/api/auth/login",
        json={
            "email": "kratika@example.com",
            "password": "WrongPassword123"
        }
    )

    assert response.status_code == 401
def test_verify_valid_access_token():
    token = create_access_token(user_id=1)

    user_id = verify_access_token(token)

    assert user_id == 1



def test_verify_valid_access_token():
    token = create_access_token(user_id=1)

    user_id = verify_access_token(token)

    assert user_id == 1


def test_verify_invalid_access_token():
    user_id = verify_access_token("invalid-token")

    assert user_id is None



def test_get_current_user_with_valid_token(client):
    # Register user
    client.post(
        "/api/auth/register",
        json={
            "name": "Test User",
            "email": "currentuser@example.com",
            "password": "password123"
        }
    )

    # Login user
    login_response = client.post(
        "/api/auth/login",
        json={
            "email": "currentuser@example.com",
            "password": "password123"
        }
    )

    token = login_response.json()["access_token"]

    # Access protected profile endpoint
    response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Test User"
    assert response.json()["email"] == "currentuser@example.com"


def test_get_current_user_without_token(client):
    response = client.get("/api/auth/me")

    assert response.status_code == 401
    assert response.json()["detail"] == "Not authenticated"

def test_get_current_user_with_invalid_token(client):
    response = client.get(
        "/api/auth/me",
        headers={"Authorization": "Bearer invalid-token"}
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid or expired token"