from datetime import datetime
from pydantic import BaseModel, Field
from app.schemas.event import EventResponse

class BookTicketsRequest(BaseModel):
    tickets: int = Field(..., ge=1)

class AddSeatsRequest(BaseModel):
    seats: int = Field(..., ge=1)

class BookingResponse(BaseModel):
    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: float
    booked_at: datetime
    status: str
    event: EventResponse

    model_config = {"from_attributes": True}
