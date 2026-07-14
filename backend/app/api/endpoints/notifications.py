from fastapi import APIRouter, Depends, HTTPException, Request, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel

from app.database import get_db
from app.models.user import User, Notification
from app.core.auth import AuthService

router = APIRouter()


class NotificationResponse(BaseModel):
    id: str
    user_id: Optional[str] = None
    organization_id: Optional[str] = None
    channel: str
    title: str
    message: str
    notification_type: str
    severity: str
    source: Optional[str] = None
    reference_id: Optional[str] = None
    reference_type: Optional[str] = None
    is_read: bool
    is_archived: bool
    metadata: Optional[dict] = None
    read_at: Optional[str] = None
    created_at: Optional[str] = None


@router.get("/")
def list_notifications(
    request: Request,
    db: Session = Depends(get_db),
    unread_only: bool = Query(False),
    limit: int = Query(50),
    offset: int = Query(0),
):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == token_data["sub"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    query = db.query(Notification).filter(Notification.user_id == user.id)
    if unread_only:
        query = query.filter(Notification.is_read == False)
    query = query.order_by(Notification.created_at.desc()).offset(offset).limit(limit)
    return [n.to_dict() for n in query.all()]


@router.get("/unread-count")
def get_unread_count(request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == token_data["sub"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    count = db.query(Notification).filter(
        Notification.user_id == user.id,
        Notification.is_read == False
    ).count()
    return {"unread_count": count}


@router.post("/{notif_id}/read")
def mark_as_read(notif_id: str, request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)

    notification = db.query(Notification).filter(
        Notification.id == notif_id,
        Notification.user_id == token_data["sub"]
    ).first()
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")

    notification.is_read = True
    notification.read_at = __import__("datetime").datetime.now(__import__("zoneinfo").ZoneInfo("UTC"))
    db.commit()

    return {"status": "success"}


@router.post("/read-all")
def mark_all_read(request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    now = __import__("datetime").datetime.now(__import__("zoneinfo").ZoneInfo("UTC"))

    db.query(Notification).filter(
        Notification.user_id == token_data["sub"],
        Notification.is_read == False
    ).update({"is_read": True, "read_at": now})
    db.commit()

    return {"status": "success"}


@router.delete("/{notif_id}")
def delete_notification(notif_id: str, request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)

    notification = db.query(Notification).filter(
        Notification.id == notif_id,
        Notification.user_id == token_data["sub"]
    ).first()
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")

    db.delete(notification)
    db.commit()
    return {"status": "deleted"}
