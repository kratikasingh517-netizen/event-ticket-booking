
from pydantic import BaseModel, EmailStr, Field, ConfigDict
from datetime import datetime

class UserCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    role: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"



class EventCreate(BaseModel):
    event_code: str
    name: str
    venue: str
    category: str
    event_datetime: datetime
    ticket_price: float
    available_seats: int


class EventResponse(EventCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int