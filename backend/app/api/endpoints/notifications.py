import uuid
import logging
from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, Request, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User, Notification
from app.core.auth import AuthService
from app.core.errors import NotFoundError, get_request_id

logger = logging.getLogger("prism.notifications")
router = APIRouter()


def _get_user(request: Request, db: Session) -> User:
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == uuid.UUID(token_data["sub"])).first()
    if not user:
        raise NotFoundError(message="User not found.", error_code="USER_NOT_FOUND")
    return user


@router.get("/")
def list_notifications(
    request: Request,
    db: Session = Depends(get_db),
    unread_only: bool = Query(False, description="Filter to unread only"),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    user = _get_user(request, db)
    query = db.query(Notification).filter(Notification.user_id == user.id)
    if unread_only:
        query = query.filter(Notification.is_read == False)
    total = query.count()
    notifications = query.order_by(Notification.created_at.desc()).offset(offset).limit(limit).all()
    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "data": [n.to_dict() for n in notifications],
    }


@router.get("/unread-count")
def get_unread_count(request: Request, db: Session = Depends(get_db)):
    user = _get_user(request, db)
    count = db.query(Notification).filter(
        Notification.user_id == user.id,
        Notification.is_read == False,
    ).count()
    return {"unread_count": count}


@router.post("/{id}/read")
def mark_notification_read(id: str, request: Request, db: Session = Depends(get_db)):
    user = _get_user(request, db)
    notification = db.query(Notification).filter(Notification.id == id, Notification.user_id == user.id).first()
    if not notification:
        raise NotFoundError(message="Notification not found.", error_code="NOTIFICATION_NOT_FOUND")
    notification.is_read = True
    notification.read_at = datetime.now(timezone.utc)
    db.commit()
    return {"status": "success"}


@router.post("/read-all")
def mark_all_read(request: Request, db: Session = Depends(get_db)):
    user = _get_user(request, db)
    db.query(Notification).filter(
        Notification.user_id == user.id,
        Notification.is_read == False,
    ).update({"is_read": True, "read_at": datetime.now(timezone.utc)})
    db.commit()
    return {"status": "success"}
