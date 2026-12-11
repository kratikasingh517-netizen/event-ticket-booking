
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Booking, Event
from app.dependencies import get_current_user


router = APIRouter(
    tags=["Bookings"]
)


class BookingCreate(BaseModel):
    tickets: int = Field(ge=1)


@router.post(
    "/api/events/{event_id}/book",
    status_code=status.HTTP_201_CREATED
)
def book_event(
    event_id: int,
    booking_data: BookingCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    event = db.query(Event).filter(Event.id == event_id).first()

    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    if event.event_datetime <= datetime.now():
        raise HTTPException(status_code=400, detail="Cannot book a past event")

    if booking_data.tickets > event.available_seats:
        raise HTTPException(status_code=400, detail="Not enough seats available")

    booking = Booking(
        user_id=current_user.id,
        event_id=event.id,
        tickets=booking_data.tickets,
        price_at_booking=event.ticket_price,
        booking_datetime=datetime.now(),
        status="confirmed"
    )

    event.available_seats -= booking_data.tickets

    db.add(booking)
    db.commit()
    db.refresh(booking)

    return {
        "id": booking.id,
        "user_id": booking.user_id,
        "event_id": booking.event_id,
        "tickets": booking.tickets,
        "price_at_booking": booking.price_at_booking,
        "booking_datetime": booking.booking_datetime,
        "status": booking.status
    }


@router.get("/api/bookings/me")
def get_my_bookings(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    bookings = db.query(Booking).filter(
        Booking.user_id == current_user.id
    ).all()

    return [
        {
            "id": booking.id,
            "user_id": booking.user_id,
            "event_id": booking.event_id,
            "tickets": booking.tickets,
            "price_at_booking": booking.price_at_booking,
            "booking_datetime": booking.booking_datetime,
            "status": booking.status
        }
        for booking in bookings
    ]


@router.post("/api/bookings/{booking_id}/cancel")
def cancel_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    booking = db.query(Booking).filter(
        Booking.id == booking_id
    ).first()

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found"
        )

    if booking.user_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="You can only cancel your own booking"
        )

    if booking.status == "cancelled":
        raise HTTPException(
            status_code=400,
            detail="Booking is already cancelled"
        )

    event = db.query(Event).filter(
        Event.id == booking.event_id
    ).first()

    if event.event_datetime <= datetime.now():
        raise HTTPException(
            status_code=400,
            detail="Cannot cancel booking after event has started"
        )

    booking.status = "cancelled"
    event.available_seats += booking.tickets

    db.commit()
    db.refresh(booking)

    return {
        "message": "Booking cancelled successfully",
        "booking_id": booking.id,
        "status": booking.status
    }
