from datetime import datetime

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.models import Event
from sqlalchemy.exc import IntegrityError

from fastapi.testclient import TestClient

from app.main import app
from app.database import get_db
from app.dependencies import get_current_user
from app.models import User

@pytest.fixture
def db_session():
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
    db = TestingSessionLocal()

    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=test_engine)
        test_engine.dispose()


def test_event_model_creation(db_session):
    event = Event(
        event_code="EVT001",
        name="Python Workshop",
        venue="Agra",
        category="Technology",
        event_datetime=datetime(2027, 1, 15, 18, 0),
        ticket_price=500.0,
        available_seats=100
    )

    db_session.add(event)
    db_session.commit()
    db_session.refresh(event)

    assert event.id is not None
    assert event.event_code == "EVT001"
    assert event.name == "Python Workshop"
    assert event.available_seats == 100

def test_event_code_must_be_unique(db_session):
    event1 = Event(
        event_code="EVT001",
        name="Python Workshop",
        venue="Agra",
        category="Technology",
        event_datetime=datetime(2027, 1, 15, 18, 0),
        ticket_price=500.0,
        available_seats=100
    )

    event2 = Event(
        event_code="EVT001",
        name="Java Workshop",
        venue="Delhi",
        category="Technology",
        event_datetime=datetime(2027, 2, 15, 18, 0),
        ticket_price=600.0,
        available_seats=80
    )

    db_session.add(event1)
    db_session.commit()

    db_session.add(event2)

    with pytest.raises(IntegrityError):
        db_session.commit()


@pytest.fixture
def api_client():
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

    def override_admin():
        return User(
            id=1,
            name="Admin",
            email="admin@example.com",
            password_hash="test-hash",
            role="admin"
        )

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_admin

    with TestClient(app) as client:
        yield client

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


def test_admin_can_create_event(api_client):
    response = api_client.post(
        "/api/events",
        json={
            "event_code": "EVT101",
            "name": "Python Workshop",
            "venue": "Agra",
            "category": "Technology",
            "event_datetime": "2027-01-15T18:00:00",
            "ticket_price": 500,
            "available_seats": 100
        }
    )

    assert response.status_code == 201
    assert response.json()["event_code"] == "EVT101"
    assert response.json()["available_seats"] == 100

def test_normal_user_cannot_create_event(api_client):
    def override_normal_user():
        return User(
            id=2,
            name="Normal User",
            email="user@example.com",
            password_hash="test-hash",
            role="user"
        )

    app.dependency_overrides[get_current_user] = override_normal_user

    response = api_client.post(
        "/api/events",
        json={
            "event_code": "EVT102",
            "name": "Java Workshop",
            "venue": "Delhi",
            "category": "Technology",
            "event_datetime": "2027-02-15T18:00:00",
            "ticket_price": 600,
            "available_seats": 80
        }
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "Only admins can create events"

def test_duplicate_event_code_returns_400(api_client):
    event_data = {
        "event_code": "EVT103",
        "name": "Python Workshop",
        "venue": "Agra",
        "category": "Technology",
        "event_datetime": "2027-03-15T18:00:00",
        "ticket_price": 500,
        "available_seats": 100
    }

    first_response = api_client.post(
        "/api/events",
        json=event_data
    )

    second_response = api_client.post(
        "/api/events",
        json=event_data
    )

    assert first_response.status_code == 201
    assert second_response.status_code == 400
    assert second_response.json()["detail"] == "Event code already exists"

def test_get_upcoming_events(api_client):
    event_data = {
        "event_code": "EVT104",
        "name": "Python Workshop",
        "venue": "Agra",
        "category": "Technology",
        "event_datetime": "2027-03-15T18:00:00",
        "ticket_price": 500,
        "available_seats": 100
    }

    create_response = api_client.post(
        "/api/events",
        json=event_data
    )

    assert create_response.status_code == 201

    response = api_client.get("/api/events")

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["name"] == "Python Workshop"

def test_past_events_are_not_returned(api_client):
    past_event = {
        "event_code": "EVT105",
        "name": "Past Workshop",
        "venue": "Agra",
        "category": "Technology",
        "event_datetime": "2020-01-15T18:00:00",
        "ticket_price": 500,
        "available_seats": 100
    }

    response = api_client.post(
        "/api/events",
        json=past_event
    )

    assert response.status_code == 201

    response = api_client.get("/api/events")

    assert response.status_code == 200

    event_names = [
        event["name"] for event in response.json()
    ]

    assert "Past Workshop" not in event_names

def test_search_events_by_name(api_client):
    event_data = {
        "event_code": "EVT106",
        "name": "Python Bootcamp",
        "venue": "Agra",
        "category": "Technology",
        "event_datetime": "2027-04-15T18:00:00",
        "ticket_price": 500,
        "available_seats": 100
    }

    create_response = api_client.post(
        "/api/events",
        json=event_data
    )

    assert create_response.status_code == 201

    response = api_client.get(
        "/api/events/search",
        params={"q": "Python"}
    )

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["name"] == "Python Bootcamp"

def test_search_events_by_category(api_client):
    event_data = {
        "event_code": "EVT107",
        "name": "Live Music Night",
        "venue": "Agra",
        "category": "Music",
        "event_datetime": "2027-05-15T18:00:00",
        "ticket_price": 700,
        "available_seats": 80
    }

    create_response = api_client.post(
        "/api/events",
        json=event_data
    )

    assert create_response.status_code == 201

    response = api_client.get(
        "/api/events/search",
        params={"q": "Music"}
    )

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["category"] == "Music"

def test_admin_can_update_event(api_client):
    event_data = {
        "event_code": "EVT108",
        "name": "Python Workshop",
        "venue": "Agra",
        "category": "Technology",
        "event_datetime": "2027-06-15T18:00:00",
        "ticket_price": 500,
        "available_seats": 100
    }

    create_response = api_client.post(
        "/api/events",
        json=event_data
    )

    event_id = create_response.json()["id"]

    update_data = {
        "event_code": "EVT108",
        "name": "Advanced Python Workshop",
        "venue": "Delhi",
        "category": "Technology",
        "event_datetime": "2027-06-20T18:00:00",
        "ticket_price": 700,
        "available_seats": 150
    }

    response = api_client.put(
        f"/api/events/{event_id}",
        json=update_data
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Advanced Python Workshop"
    assert response.json()["venue"] == "Delhi"
    assert response.json()["ticket_price"] == 700

def test_normal_user_cannot_update_event(api_client):
    event_data = {
        "event_code": "EVT109",
        "name": "Python Workshop",
        "venue": "Agra",
        "category": "Technology",
        "event_datetime": "2027-07-15T18:00:00",
        "ticket_price": 500,
        "available_seats": 100
    }

    create_response = api_client.post(
        "/api/events",
        json=event_data
    )

    event_id = create_response.json()["id"]

    def override_normal_user():
        return User(
            id=2,
            name="Normal User",
            email="user@example.com",
            password_hash="test-hash",
            role="user"
        )

    app.dependency_overrides[get_current_user] = override_normal_user

    response = api_client.put(
        f"/api/events/{event_id}",
        json=event_data
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "Only admins can update events"

def test_admin_can_delete_event(api_client):
    event_data = {
        "event_code": "EVT110",
        "name": "Python Workshop",
        "venue": "Agra",
        "category": "Technology",
        "event_datetime": "2027-08-15T18:00:00",
        "ticket_price": 500,
        "available_seats": 100
    }

    create_response = api_client.post(
        "/api/events",
        json=event_data
    )

    event_id = create_response.json()["id"]

    response = api_client.delete(
        f"/api/events/{event_id}"
    )

    assert response.status_code == 204

    get_response = api_client.get("/api/events")

    assert all(
        event["id"] != event_id
        for event in get_response.json()
    )

def test_normal_user_cannot_delete_event(api_client):
    event_data = {
        "event_code": "EVT111",
        "name": "Python Workshop",
        "venue": "Agra",
        "category": "Technology",
        "event_datetime": "2027-09-15T18:00:00",
        "ticket_price": 500,
        "available_seats": 100
    }

    create_response = api_client.post(
        "/api/events",
        json=event_data
    )

    event_id = create_response.json()["id"]

    def override_normal_user():
        return User(
            id=2,
            name="Normal User",
            email="user@example.com",
            password_hash="test-hash",
            role="user"
        )

    app.dependency_overrides[get_current_user] = override_normal_user

    response = api_client.delete(
        f"/api/events/{event_id}"
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "Only admins can delete events"
def test_admin_can_add_seats_to_event(api_client):
    event_data = {
        "event_code": "EVT112",
        "name": "Python Workshop",
        "venue": "Agra",
        "category": "Technology",
        "event_datetime": "2027-10-15T18:00:00",
        "ticket_price": 500,
        "available_seats": 100
    }

    create_response = api_client.post(
        "/api/events",
        json=event_data
    )

    event_id = create_response.json()["id"]

    response = api_client.post(
        f"/api/events/{event_id}/add-seats",
        json={"seats": 50}
    )

    assert response.status_code == 200
    assert response.json()["available_seats"] == 150

def test_normal_user_cannot_add_seats(api_client):
    event_data = {
        "event_code": "EVT113",
        "name": "Java Workshop",
        "venue": "Agra",
        "category": "Technology",
        "event_datetime": "2027-11-15T18:00:00",
        "ticket_price": 500,
        "available_seats": 100
    }

    create_response = api_client.post(
        "/api/events",
        json=event_data
    )

    event_id = create_response.json()["id"]

    def override_normal_user():
        return User(
            id=2,
            name="Normal User",
            email="user@example.com",
            password_hash="test-hash",
            role="user"
        )

    app.dependency_overrides[get_current_user] = override_normal_user

    response = api_client.post(
        f"/api/events/{event_id}/add-seats",
        json={"seats": 50}
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "Only admins can add seats"