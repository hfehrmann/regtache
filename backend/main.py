from fastapi import FastAPI, Depends, HTTPException, Header, status, BackgroundTasks, Query
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import List, Optional
import os
import asyncio
import json
import uuid
from datetime import datetime, timedelta, timezone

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

# SSE Broadcaster
class Broadcaster:
    def __init__(self):
        self.listeners = []

    async def subscribe(self):
        queue = asyncio.Queue()
        self.listeners.append(queue)
        return queue

    def unsubscribe(self, queue):
        if queue in self.listeners:
            self.listeners.remove(queue)

    async def broadcast(self, message: dict):
        msg_str = json.dumps(message)
        for queue in self.listeners:
            await queue.put(f"data: {msg_str}\n\n")

broadcaster = Broadcaster()

async def notify_event(event_type: str, **kwargs):
    """
    Centralized event notification. 
    Includes a server timestamp for catch-up.
    """
    msg = {
        "type": event_type, 
        "ts": datetime.now(timezone.utc).isoformat(),
        **kwargs
    }
    await broadcaster.broadcast(msg)

# Ensure a default user exists
def get_default_user(db: Session):
    user = db.query(models.User).filter(models.User.username == "default").first()
    if not user:
        user = models.User(username="default", api_token=API_TOKEN)
        db.add(user)
        db.commit()
        db.refresh(user)
    return user

async def verify_token(
    x_api_token: Optional[str] = Header(None), 
    sse_ticket: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    # 1. Check for short-lived SSE ticket (highest priority for stream)
    if sse_ticket:
        session = db.query(models.SSESession).filter(models.SSESession.token == sse_ticket).first()
        if session and session.expires_at > datetime.now(timezone.utc):
            user = db.query(models.User).filter(models.User.id == session.user_id).first()
            # Delete one-time ticket after use? No, keep for reconnection within expiry.
            return user

    # 2. Check for long-lived API token in Header
    if x_api_token:
        user = db.query(models.User).filter(models.User.api_token == x_api_token).first()
        if user:
            return user
            
    # Fallback to default user
    return get_default_user(db)

# API Routes
@app.get("/api/events/", response_model=List[schemas.Event])
def read_events(skip: int = 0, limit: int = 100, db: Session = Depends(get_db), current_user: models.User = Depends(verify_token)):
    events = db.query(models.Event).filter(models.Event.owner_id == current_user.id).offset(skip).limit(limit).all()
    return events

@app.post("/api/events/stream/handshake")
async def sse_handshake(db: Session = Depends(get_db), current_user: models.User = Depends(verify_token)):
    """
    Exchange a long-lived API token for a short-lived SSE ticket.
    """
    ticket = models.SSESession(
        user_id=current_user.id,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=5)
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return {"ticket": ticket.token, "expires_at": ticket.expires_at}

@app.get("/api/events/stream")
async def event_stream(
    last_sync: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(verify_token)
):
    async def stream():
        # 1. Handle Catch-up: Push missed events since last_sync
        if last_sync:
            try:
                sync_ts = datetime.fromisoformat(last_sync)
                if sync_ts.tzinfo is None:
                    sync_ts = sync_ts.replace(tzinfo=timezone.utc)
                
                missed_events = db.query(models.Event).filter(
                    models.Event.owner_id == current_user.id,
                    models.Event.updated_at > sync_ts
                ).all()
                
                for ev in missed_events:
                    yield f"data: {json.dumps({'type': 'catch_up', 'id': ev.id, 'ts': ev.updated_at.isoformat()})}\n\n"
            except (ValueError, TypeError):
                pass # Invalid timestamp, skip catch-up

        # 2. Subscribe to live stream
        queue = await broadcaster.subscribe()
        try:
            while True:
                data = await queue.get()
                yield data
        finally:
            broadcaster.unsubscribe(queue)

    return StreamingResponse(stream(), media_type="text/event-stream")

@app.post("/api/events/", response_model=schemas.Event)
async def create_event(event: schemas.EventCreate, background_tasks: BackgroundTasks, db: Session = Depends(get_db), current_user: models.User = Depends(verify_token)):
    db_event = models.Event(**event.model_dump(), owner_id=current_user.id)
    db.add(db_event)
    db.commit()
    db.refresh(db_event)
    background_tasks.add_task(notify_event, "event_created", id=db_event.id)
    return db_event

@app.get("/api/events/{event_id}", response_model=schemas.Event)
def read_event(event_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(verify_token)):
    event = db.query(models.Event).filter(models.Event.id == event_id, models.Event.owner_id == current_user.id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return event

@app.delete("/api/events/{event_id}")
async def delete_event(event_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db), current_user: models.User = Depends(verify_token)):
    db_event = db.query(models.Event).filter(models.Event.id == event_id, models.Event.owner_id == current_user.id).first()
    if db_event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    db.delete(db_event)
    db.commit()
    background_tasks.add_task(notify_event, "event_deleted", id=event_id)
    return {"ok": True}

@app.post("/api/events/{event_id}/dates/", response_model=schemas.EventDate)
async def create_event_date(event_id: int, date_in: schemas.EventDateCreate, background_tasks: BackgroundTasks, db: Session = Depends(get_db), current_user: models.User = Depends(verify_token)):
    event = db.query(models.Event).filter(models.Event.id == event_id, models.Event.owner_id == current_user.id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    
    db_date = models.EventDate(event_id=event_id, date_registered=date_in.date_registered)
    db.add(db_date)
    db.commit()
    db.refresh(db_date)
    background_tasks.add_task(notify_event, "date_added", event_id=event_id)
    return db_date

@app.post("/api/events/{event_id}/today/", response_model=schemas.EventDate)
async def mark_event_today(event_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db), current_user: models.User = Depends(verify_token)):
    event = db.query(models.Event).filter(models.Event.id == event_id, models.Event.owner_id == current_user.id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    
    today_str = datetime.now().date().isoformat()
    db_date = models.EventDate(event_id=event_id, date_registered=today_str)
    db.add(db_date)
    db.commit()
    db.refresh(db_date)
    background_tasks.add_task(notify_event, "date_added", event_id=event_id)
    return db_date

@app.put("/api/events/{event_id}", response_model=schemas.Event)
async def update_event(event_id: int, event_update: schemas.EventCreate, background_tasks: BackgroundTasks, db: Session = Depends(get_db), current_user: models.User = Depends(verify_token)):
    db_event = db.query(models.Event).filter(models.Event.id == event_id, models.Event.owner_id == current_user.id).first()
    if db_event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    
    for key, value in event_update.model_dump().items():
        setattr(db_event, key, value)
    
    db.commit()
    db.refresh(db_event)
    background_tasks.add_task(notify_event, "event_updated", id=event_id)
    return db_event

@app.delete("/api/events/{event_id}/dates/{date_id}")
async def delete_event_date(event_id: int, date_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db), current_user: models.User = Depends(verify_token)):
    # Ensure the event belongs to the user
    event = db.query(models.Event).filter(models.Event.id == event_id, models.Event.owner_id == current_user.id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
        
    db_date = db.query(models.EventDate).filter(models.EventDate.id == date_id, models.EventDate.event_id == event_id).first()
    if db_date is None:
        raise HTTPException(status_code=404, detail="Date not found")
    db.delete(db_date)
    db.commit()
    background_tasks.add_task(notify_event, "date_deleted", event_id=event_id)
    return {"ok": True}

@app.put("/api/events/{event_id}/dates/{date_id}", response_model=schemas.EventDate)
async def update_event_date(event_id: int, date_id: int, date_update: schemas.EventDateCreate, background_tasks: BackgroundTasks, db: Session = Depends(get_db), current_user: models.User = Depends(verify_token)):
    # Ensure the event belongs to the user
    event = db.query(models.Event).filter(models.Event.id == event_id, models.Event.owner_id == current_user.id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    db_date = db.query(models.EventDate).filter(models.EventDate.id == date_id, models.EventDate.event_id == event_id).first()
    if db_date is None:
        raise HTTPException(status_code=404, detail="Date not found")
    
    db_date.date_registered = date_update.date_registered
    db.commit()
    db.refresh(db_date)
    background_tasks.add_task(notify_event, "date_updated", event_id=event_id)
    return db_date
