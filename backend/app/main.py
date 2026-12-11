
from fastapi import FastAPI

from app.database import Base, engine
from app import models
from app.routes.auth import router as auth_router
from app.routes.events import router as events_router

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Event Ticket Booking API",
    description="Backend API for event ticket booking",
    version="1.0.0"
)

app.include_router(auth_router)

app.include_router(events_router)

@app.get("/")
def home():
    return {"message": "Event Ticket Booking API is running"}
