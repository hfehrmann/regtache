from sqlalchemy import Column, Integer, String, Enum, ForeignKey
from sqlalchemy.orm import relationship
import enum
from database import Base

class CadenceUnit(str, enum.Enum):
    days = "days"
    weeks = "weeks"
    months = "months"
    years = "years"

class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    cadence_amount = Column(Integer, nullable=True)
    cadence_unit = Column(Enum(CadenceUnit), nullable=True)
    
    dates = relationship("EventDate", back_populates="event", cascade="all, delete-orphan", order_by="desc(EventDate.date_registered)")

class EventDate(Base):
    __tablename__ = "event_dates"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id"))
    date_registered = Column(String) # ISO format string for simplicity, or DateTime
    
    event = relationship("Event", back_populates="dates")
