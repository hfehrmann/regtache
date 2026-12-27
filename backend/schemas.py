from pydantic import BaseModel
from typing import List, Optional
from datetime import date
from models import CadenceUnit

class EventDateBase(BaseModel):
    date_registered: str

class EventDateCreate(EventDateBase):
    pass

class EventDate(EventDateBase):
    id: int
    event_id: int

    class Config:
        from_attributes = True

class EventBase(BaseModel):
    name: str
    cadence_amount: Optional[int] = None
    cadence_unit: Optional[CadenceUnit] = None

class EventCreate(EventBase):
    pass

class Event(EventBase):
    id: int
    dates: List[EventDate] = []

    class Config:
        from_attributes = True
