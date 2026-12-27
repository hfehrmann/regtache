from fastapi import FastAPI, Depends, HTTPException, Header, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional
import os
from datetime import datetime

import models, schemas
from database import engine, get_db

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="RegTache API")

# Allow CORS for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

API_TOKEN = os.getenv("API_TOKEN", "dev-token-123") # Default for dev

async def verify_token():
    # Authentication temporarily disabled
    pass

# API Routes
@app.get("/api/events/", response_model=List[schemas.Event], dependencies=[Depends(verify_token)])
def read_events(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    events = db.query(models.Event).offset(skip).limit(limit).all()
    return events

@app.post("/api/events/", response_model=schemas.Event, dependencies=[Depends(verify_token)])
def create_event(event: schemas.EventCreate, db: Session = Depends(get_db)):
    db_event = models.Event(**event.model_dump())
    db.add(db_event)
    db.commit()
    db.refresh(db_event)
    return db_event

@app.get("/api/events/{event_id}", response_model=schemas.Event, dependencies=[Depends(verify_token)])
def read_event(event_id: int, db: Session = Depends(get_db)):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return event

@app.post("/api/events/{event_id}/dates/", response_model=schemas.EventDate, dependencies=[Depends(verify_token)])
def create_event_date(event_id: int, date_in: schemas.EventDateCreate, db: Session = Depends(get_db)):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    
    db_date = models.EventDate(event_id=event_id, date_registered=date_in.date_registered)
    db.add(db_date)
    db.commit()
    db.refresh(db_date)
    return db_date

@app.post("/api/events/{event_id}/today/", response_model=schemas.EventDate, dependencies=[Depends(verify_token)])
def mark_event_today(event_id: int, db: Session = Depends(get_db)):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    
    today_str = datetime.now().date().isoformat()
    db_date = models.EventDate(event_id=event_id, date_registered=today_str)
    db.add(db_date)
    db.commit()
    db.refresh(db_date)
    return db_date

@app.put("/api/events/{event_id}", response_model=schemas.Event, dependencies=[Depends(verify_token)])
def update_event(event_id: int, event_update: schemas.EventCreate, db: Session = Depends(get_db)):
    db_event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if db_event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    
    for key, value in event_update.model_dump().items():
        setattr(db_event, key, value)
    
    db.commit()
    db.refresh(db_event)
    return db_event

@app.delete("/api/events/{event_id}", dependencies=[Depends(verify_token)])
def delete_event(event_id: int, db: Session = Depends(get_db)):
    db_event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if db_event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    db.delete(db_event)
    db.commit()
    return {"ok": True}

@app.delete("/api/events/{event_id}/dates/{date_id}", dependencies=[Depends(verify_token)])
def delete_event_date(event_id: int, date_id: int, db: Session = Depends(get_db)):
    db_date = db.query(models.EventDate).filter(models.EventDate.id == date_id, models.EventDate.event_id == event_id).first()
    if db_date is None:
        raise HTTPException(status_code=404, detail="Date not found")
    db.delete(db_date)
    db.commit()
    return {"ok": True}

@app.put("/api/events/{event_id}/dates/{date_id}", response_model=schemas.EventDate, dependencies=[Depends(verify_token)])
def update_event_date(event_id: int, date_id: int, date_update: schemas.EventDateCreate, db: Session = Depends(get_db)):
    db_date = db.query(models.EventDate).filter(models.EventDate.id == date_id, models.EventDate.event_id == event_id).first()
    if db_date is None:
        raise HTTPException(status_code=404, detail="Date not found")
    
    db_date.date_registered = date_update.date_registered
    db.commit()
    db.refresh(db_date)
    return db_date


