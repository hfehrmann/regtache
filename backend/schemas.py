from pydantic import BaseModel, computed_field
from typing import List, Optional
from datetime import date, datetime, timedelta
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
    owner_id: int
    dates: List[EventDate] = []

    class Config:
        from_attributes = True

    @computed_field
    @property
    def due_date(self) -> Optional[str]:
        if not self.cadence_amount or not self.cadence_unit or not self.dates:
            return None
        
        # dates are ordered by date_registered desc in models.py
        latest_date_str = self.dates[0].date_registered
        try:
            latest_date = datetime.fromisoformat(latest_date_str).date()
        except ValueError:
            return None

        if self.cadence_unit == CadenceUnit.days:
            delta = timedelta(days=self.cadence_amount)
            due = latest_date + delta
        elif self.cadence_unit == CadenceUnit.weeks:
            delta = timedelta(weeks=self.cadence_amount)
            due = latest_date + delta
        elif self.cadence_unit == CadenceUnit.months:
            # Simple month addition
            month = latest_date.month - 1 + self.cadence_amount
            year = latest_date.year + month // 12
            month = month % 12 + 1
            day = min(latest_date.day, 28) # Safety for month ends
            due = date(year, month, day)
        elif self.cadence_unit == CadenceUnit.years:
            due = latest_date.replace(year=latest_date.year + self.cadence_amount)
        else:
            return None
            
        return due.isoformat()

class UserBase(BaseModel):
    username: str

class UserCreate(UserBase):
    api_token: str

class User(UserBase):
    id: int
    api_token: str

    class Config:
        from_attributes = True
