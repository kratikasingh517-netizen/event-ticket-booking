
from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.database import Base, get_db
from app.dependencies import get_current_user
from app.models import Booking, Event, User


@pytest.fixture
def booking_client():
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

    db.add(User(
        id=1,
        name="Test User",
        email="test@example.com",
        password_hash="test-hash",
        role="user"
    ))

    db.add(Event(
        event_code="BOOK001",
        name="Python Workshop",
        venue="Agra",
        category="Technology",
        event_datetime=datetime.now() + timedelta(days=30),
        ticket_price=500,
        available_seats=10
    ))

    db.commit()
    db.close()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    def override_current_user():
        return User(
            id=1,
            name="Test User",
            email="test@example.com",
            password_hash="test-hash",
            role="user"
        )

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_current_user

    with TestClient(app) as client:
        yield client

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


def test_booking_model_creation():
    booking = Booking(
        user_id=1,
        event_id=1,
        tickets=2,
        price_at_booking=500.0,
        booking_datetime=datetime.now(),
        status="confirmed"
    )

    assert booking.user_id == 1
    assert booking.event_id == 1
    assert booking.tickets == 2
    assert booking.price_at_booking == 500.0
    assert booking.status == "confirmed"


def test_user_can_book_event(booking_client):
    response = booking_client.post(
        "/api/events/1/book",
        json={"tickets": 2}
    )

    assert response.status_code == 201
    assert response.json()["tickets"] == 2
    assert response.json()["status"] == "confirmed"


def test_booking_fails_when_tickets_exceed_available_seats(booking_client):
    response = booking_client.post(
        "/api/events/1/book",
        json={"tickets": 11}
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Not enough seats available"


def test_booking_fails_when_ticket_quantity_is_zero(booking_client):
    response = booking_client.post(
        "/api/events/1/book",
        json={"tickets": 0}
    )

    assert response.status_code == 422


def test_booking_fails_when_event_does_not_exist(booking_client):
    response = booking_client.post(
        "/api/events/999/book",
        json={"tickets": 2}
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Event not found"


def test_booking_fails_for_past_event(booking_client):
    # Create a past event in the isolated test database
    from app.database import SessionLocal

    # Get the test database through the overridden dependency
    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)

    past_event = Event(
        event_code="PAST001",
        name="Past Python Workshop",
        venue="Agra",
        category="Technology",
        event_datetime=datetime.now() - timedelta(days=1),
        ticket_price=300,
        available_seats=10
    )

    db.add(past_event)
    db.commit()
    db.refresh(past_event)

    past_event_id = past_event.id
    db.close()

    db_generator.close()

    response = booking_client.post(
        f"/api/events/{past_event_id}/book",
        json={"tickets": 2}
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Cannot book a past event"

def test_available_seats_decrease_after_booking(booking_client):
    response = booking_client.post(
        "/api/events/1/book",
        json={"tickets": 3}
    )

    assert response.status_code == 201

    from app.database import get_db

    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)

    event = db.query(Event).filter(Event.id == 1).first()

    assert event.available_seats == 7

    db.close()
    db_generator.close()

def test_booking_saves_ticket_price_at_booking(booking_client):
    response = booking_client.post(
        "/api/events/1/book",
        json={"tickets": 2}
    )

    assert response.status_code == 201
    assert response.json()["price_at_booking"] == 500

def test_user_can_view_their_bookings(booking_client):
    # Create a booking first
    booking_client.post(
        "/api/events/1/book",
        json={"tickets": 2}
    )

    response = booking_client.get("/api/bookings/me")

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["tickets"] == 2

def test_user_with_no_bookings_gets_empty_list(booking_client):
    response = booking_client.get("/api/bookings/me")

    assert response.status_code == 200
    assert response.json() == []

def test_user_can_cancel_their_booking(booking_client):
    booking_response = booking_client.post(
        "/api/events/1/book",
        json={"tickets": 2}
    )

    booking_id = booking_response.json()["id"]

    response = booking_client.post(
        f"/api/bookings/{booking_id}/cancel"
    )

    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"

def test_available_seats_restore_after_cancellation(booking_client):
    booking_response = booking_client.post(
        "/api/events/1/book",
        json={"tickets": 3}
    )

    booking_id = booking_response.json()["id"]

    response = booking_client.post(
        f"/api/bookings/{booking_id}/cancel"
    )

    assert response.status_code == 200

    from app.database import get_db

    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)

    event = db.query(Event).filter(Event.id == 1).first()

    assert event.available_seats == 10

    db.close()
    db_generator.close()

def test_user_cannot_cancel_booking_twice(booking_client):
    booking_response = booking_client.post(
        "/api/events/1/book",
        json={"tickets": 2}
    )

    booking_id = booking_response.json()["id"]

    first_response = booking_client.post(
        f"/api/bookings/{booking_id}/cancel"
    )

    assert first_response.status_code == 200

    second_response = booking_client.post(
        f"/api/bookings/{booking_id}/cancel"
    )

    assert second_response.status_code == 400
    assert second_response.json()["detail"] == "Booking is already cancelled"

def test_cannot_cancel_nonexistent_booking(booking_client):
    response = booking_client.post(
        "/api/bookings/999/cancel"
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Booking not found"

def test_cannot_cancel_booking_after_event_starts(booking_client):
    from app.database import get_db

    # Create a booking
    booking_response = booking_client.post(
        "/api/events/1/book",
        json={"tickets": 2}
    )

    booking_id = booking_response.json()["id"]

    # Change event date to the past in the test database
    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)

    event = db.query(Event).filter(Event.id == 1).first()
    event.event_datetime = datetime.now() - timedelta(days=1)

    db.commit()
    db.close()
    db_generator.close()

    # Try cancelling the booking
    response = booking_client.post(
        f"/api/bookings/{booking_id}/cancel"
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Cannot cancel booking after event has started"

def test_user_cannot_cancel_another_users_booking(booking_client):
    booking_response = booking_client.post(
        "/api/events/1/book",
        json={"tickets": 2}
    )

    booking_id = booking_response.json()["id"]

    from app.database import get_db

    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)

    booking = db.query(Booking).filter(
        Booking.id == booking_id
    ).first()

    # Change booking owner to another user
    booking.user_id = 2

    db.commit()
    db.close()
    db_generator.close()

    response = booking_client.post(
        f"/api/bookings/{booking_id}/cancel"
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "You can only cancel your own booking"

def test_user_can_only_see_their_own_bookings(booking_client):
    from app.database import get_db

    # Create a booking for the logged-in user
    booking_client.post(
        "/api/events/1/book",
        json={"tickets": 2}
    )

    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)

    # Create another user's booking
    other_user = User(
        id=2,
        name="Another User",
        email="another@example.com",
        password_hash="test-hash",
        role="user"
    )
    db.add(other_user)
    db.commit()

    other_booking = Booking(
        user_id=2,
        event_id=1,
        tickets=3,
        price_at_booking=500,
        booking_datetime=datetime.now(),
        status="confirmed"
    )

    db.add(other_booking)
    db.commit()

    db.close()
    db_generator.close()

    # Check bookings of the logged-in user
    response = booking_client.get("/api/bookings/me")

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["user_id"] == 1