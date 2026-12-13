from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from app.core.database import get_db
from app.core.security import get_current_user, require_admin
from app.models.booking import Booking
from app.models.event import Event
from app.models.user import User
from app.schemas.booking import BookTicketsRequest, AddSeatsRequest, BookingResponse
from app.schemas.event import EventResponse

router = APIRouter(tags=["Bookings"])

def ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)

@router.post("/api/events/{event_id}/book", response_model=BookingResponse, status_code=status.HTTP_201_CREATED)
def book_event(
    event_id: int,
    payload: BookTicketsRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if ensure_utc(event.date_time) <= datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Cannot book tickets for a past or started event")

    if payload.tickets > event.seats_available:
        raise HTTPException(status_code=400, detail="Not enough seats available")

    event.seats_available -= payload.tickets
    booking = Booking(
        user_id=current_user.id,
        event_id=event.id,
        tickets=payload.tickets,
        total_price=round(event.ticket_price * payload.tickets, 2),
        booked_at=datetime.now(timezone.utc),
        status="confirmed",
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return booking

@router.post("/api/events/{event_id}/add-seats", response_model=EventResponse)
def add_seats(
    event_id: int,
    payload: AddSeatsRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    event.seats_available += payload.seats
    db.commit()
    db.refresh(event)
    return event

@router.get("/api/bookings/me", response_model=List[BookingResponse])
def get_my_bookings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(Booking)
        .options(joinedload(Booking.event))
        .filter(Booking.user_id == current_user.id)
        .order_by(Booking.booked_at.desc())
        .all()
    )

@router.post("/api/bookings/{booking_id}/cancel", response_model=BookingResponse)
def cancel_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    booking = (
        db.query(Booking)
        .options(joinedload(Booking.event))
        .filter(Booking.id == booking_id)
        .first()
    )
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    if booking.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only cancel your own bookings")

    if booking.status == "cancelled":
        raise HTTPException(status_code=400, detail="Booking is already cancelled")

    if ensure_utc(booking.event.date_time) <= datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Cannot cancel a booking after the event has started")

    booking.status = "cancelled"
    booking.event.seats_available += booking.tickets
    db.commit()
    db.refresh(booking)
    return booking
