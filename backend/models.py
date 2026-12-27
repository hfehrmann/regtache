from sqlalchemy import Column, Integer, String, Enum, ForeignKey
from sqlalchemy.orm import relationship
import enum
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
    
    owner = relationship("User", back_populates="events")
    dates = relationship("EventDate", back_populates="event", cascade="all, delete-orphan", order_by="desc(EventDate.date_registered)")

class EventDate(Base):
    __tablename__ = "event_dates"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id"))
    date_registered = Column(String) # ISO format string
    
    event = relationship("Event", back_populates="dates")
