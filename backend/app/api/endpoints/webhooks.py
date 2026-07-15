import uuid
import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, Request, BackgroundTasks, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.webhook import Webhook, EventLog
from app.core.auth import AuthService, AuditService
from app.core.errors import NotFoundError, ForbiddenError, ValidationError, get_request_id

logger = logging.getLogger("prism.webhooks")
router = APIRouter()


class WebhookCreate(BaseModel):
    name: str
    url: str
    events: List[str]


class WebhookUpdate(BaseModel):
    name: Optional[str] = None
    url: Optional[str] = None
    events: Optional[List[str]] = None
    is_active: Optional[bool] = None


def _get_admin_user(request: Request, db: Session) -> User:
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == uuid.UUID(token_data["sub"])).first()
    if not user:
        raise NotFoundError(message="User not found.", error_code="USER_NOT_FOUND")
    if not user.is_superuser:
        raise ForbiddenError(message="Admin access required.", error_code="FORBIDDEN")
    return user


@router.get("/")
def list_webhooks(
    request: Request,
    db: Session = Depends(get_db),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    _get_admin_user(request, db)
    total = db.query(Webhook).count()
    webhooks = db.query(Webhook).order_by(Webhook.created_at.desc()).offset(offset).limit(limit).all()
    return {"total": total, "limit": limit, "offset": offset, "data": [w.to_dict() for w in webhooks]}


@router.post("/")
def create_webhook(payload: WebhookCreate, request: Request, db: Session = Depends(get_db)):
    user = _get_admin_user(request, db)
    webhook = Webhook(
        organization_id=user.organization_id,
        name=payload.name,
        url=payload.url,
        events=payload.events,
    )
    db.add(webhook)
    db.commit()
    db.refresh(webhook)
    AuditService.log_event(event_type="webhook.created", action="create", actor_id=str(user.id), resource_id=str(webhook.id), resource_type="webhook")
    return webhook.to_dict()


@router.post("/{id}/test")
def test_webhook(id: str, request: Request, db: Session = Depends(get_db)):
    _get_admin_user(request, db)
    webhook = db.query(Webhook).filter(Webhook.id == id).first()
    if not webhook:
        raise NotFoundError(message="Webhook not found.", error_code="WEBHOOK_NOT_FOUND")
    import httpx
    try:
        resp = httpx.post(webhook.url, json={"event": "test", "data": {"message": "PRISM webhook test"}}, timeout=10)
        return {"status": "success" if resp.is_success else "failed", "status_code": resp.status_code}
    except Exception as e:
        return {"status": "failed", "error": str(e)[:200]}


@router.delete("/{id}")
def delete_webhook(id: str, request: Request, db: Session = Depends(get_db)):
    user = _get_admin_user(request, db)
    webhook = db.query(Webhook).filter(Webhook.id == id).first()
    if not webhook:
        raise NotFoundError(message="Webhook not found.", error_code="WEBHOOK_NOT_FOUND")
    db.delete(webhook)
    db.commit()
    AuditService.log_event(event_type="webhook.deleted", action="delete", actor_id=str(user.id), resource_id=str(id), resource_type="webhook")
    return {"status": "success", "message": "Webhook deleted."}


@router.get("/events")
def list_event_types():
    return {
        "events": [
            "incident.created", "incident.resolved", "incident.failed",
            "approval.requested", "approval.completed",
            "rollback.executed", "rollback.failed",
            "memory.created", "user.login", "user.registered",
            "integration.verified", "webhook.test",
            "alert.critical", "alert.high", "alert.medium",
        ]
    }
