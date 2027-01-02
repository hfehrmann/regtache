from sqlalchemy import Column, Integer, String, Enum, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import enum
import uuid
from datetime import datetime, timedelta
from database import Base

class CadenceUnit(str, enum.Enum):
    days = "days"
    weeks = "weeks"
    months = "months"
    years = "years"

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    api_token = Column(String, unique=True, index=True)
    
    events = relationship("Event", back_populates="owner", cascade="all, delete-orphan")

class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    cadence_amount = Column(Integer, nullable=True)
    cadence_unit = Column(Enum(CadenceUnit), nullable=True)
    owner_id = Column(Integer, ForeignKey("users.id"))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    
    owner = relationship("User", back_populates="events")
    dates = relationship("EventDate", back_populates="event", cascade="all, delete-orphan", order_by="desc(EventDate.date_registered)")

class EventDate(Base):
    __tablename__ = "event_dates"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id"))
    date_registered = Column(String) # ISO format string
    
    event = relationship("Event", back_populates="dates")

class SSESession(Base):
    __tablename__ = "sse_sessions"

    id = Column(Integer, primary_key=True, index=True)
    token = Column(String, unique=True, index=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    expires_at = Column(DateTime(timezone=True))

    def is_valid(self):
        return datetime.now(self.created_at.tzinfo) < self.expires_at
