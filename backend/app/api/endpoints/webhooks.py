from fastapi import APIRouter, Depends, HTTPException, Request, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel

from app.database import get_db
from app.models.webhook import Webhook, EventLog
from app.models.user import User
from app.core.auth import AuthService, AuditService

router = APIRouter()


class WebhookCreate(BaseModel):
    name: str
    url: str
    events: List[str]
    secret: Optional[str] = None
    headers: Optional[dict] = None
    retry_count: Optional[int] = 3
    timeout_seconds: Optional[int] = 30


class WebhookUpdate(BaseModel):
    name: Optional[str] = None
    url: Optional[str] = None
    events: Optional[List[str]] = None
    is_active: Optional[bool] = None
    headers: Optional[dict] = None
    retry_count: Optional[int] = None
    timeout_seconds: Optional[int] = None


@router.get("/")
def list_webhooks(request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == token_data["sub"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    query = db.query(Webhook)
    if user.organization_id:
        query = query.filter(Webhook.organization_id == user.organization_id)
    return [w.to_dict() for w in query.all()]


@router.post("/")
def create_webhook(payload: WebhookCreate, request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == token_data["sub"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    webhook = Webhook(
        organization_id=user.organization_id,
        **payload.model_dump(),
    )
    db.add(webhook)
    db.commit()
    db.refresh(webhook)

    AuditService.log_event(
        event_type="webhook.created",
        action="create",
        actor_id=str(user.id),
        resource_id=str(webhook.id),
        resource_type="webhook",
        organization_id=str(user.organization_id) if user.organization_id else None,
    )

    return webhook.to_dict()


@router.get("/{webhook_id}")
def get_webhook(webhook_id: str, db: Session = Depends(get_db)):
    webhook = db.query(Webhook).filter(Webhook.id == webhook_id).first()
    if not webhook:
        raise HTTPException(status_code=404, detail="Webhook not found")
    return webhook.to_dict()


@router.patch("/{webhook_id}")
def update_webhook(webhook_id: str, payload: WebhookUpdate, request: Request, db: Session = Depends(get_db)):
    webhook = db.query(Webhook).filter(Webhook.id == webhook_id).first()
    if not webhook:
        raise HTTPException(status_code=404, detail="Webhook not found")

    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(webhook, key, value)
    db.commit()
    db.refresh(webhook)

    return webhook.to_dict()


@router.delete("/{webhook_id}")
def delete_webhook(webhook_id: str, request: Request, db: Session = Depends(get_db)):
    webhook = db.query(Webhook).filter(Webhook.id == webhook_id).first()
    if not webhook:
        raise HTTPException(status_code=404, detail="Webhook not found")
    db.delete(webhook)
    db.commit()
    return {"status": "deleted"}


@router.post("/{webhook_id}/test")
async def test_webhook(webhook_id: str, request: Request, db: Session = Depends(get_db)):
    import httpx

    webhook = db.query(Webhook).filter(Webhook.id == webhook_id).first()
    if not webhook:
        raise HTTPException(status_code=404, detail="Webhook not found")

    test_payload = {
        "event": "test",
        "source": "prism",
        "timestamp": __import__("datetime").datetime.now(__import__("zoneinfo").ZoneInfo("UTC")).isoformat(),
        "data": {"message": "This is a test webhook from PRISM"}
    }

    headers = webhook.headers or {}
    headers["Content-Type"] = "application/json"

    async with httpx.AsyncClient(timeout=webhook.timeout_seconds or 30) as client:
        try:
            res = await client.post(webhook.url, json=test_payload, headers=headers)
            return {"status": "sent", "response_code": res.status_code, "response_body": res.text[:500]}
        except Exception as e:
            return {"status": "failed", "error": str(e)}


@router.get("/events")
def list_events(
    request: Request,
    db: Session = Depends(get_db),
    event_type: Optional[str] = Query(None),
    limit: int = Query(50),
    offset: int = Query(0),
):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == token_data["sub"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    query = db.query(EventLog)
    if user.organization_id:
        query = query.filter(EventLog.organization_id == user.organization_id)
    if event_type:
        query = query.filter(EventLog.event_type == event_type)
    query = query.order_by(EventLog.created_at.desc()).offset(offset).limit(limit)

    return [e.to_dict() for e in query.all()]
