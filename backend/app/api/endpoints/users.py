from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel

from app.database import get_db
from app.models.user import User
from app.core.auth import AuthService, AuditService

router = APIRouter()


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None
    permissions: Optional[List[str]] = None
    preferences: Optional[dict] = None


@router.get("/")
def list_users(request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    current_user = db.query(User).filter(User.id == token_data["sub"]).first()
    if not current_user or (not current_user.is_superuser and current_user.role not in ("admin", "operator")):
        raise HTTPException(status_code=403, detail="Insufficient permissions")

    query = db.query(User)
    if current_user.organization_id:
        query = query.filter(User.organization_id == current_user.organization_id)
    return [u.to_dict() for u in query.all()]


@router.get("/{user_id}")
def get_user(user_id: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user.to_dict()


@router.patch("/{user_id}")
def update_user(user_id: str, payload: UserUpdate, request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    current_user = db.query(User).filter(User.id == token_data["sub"]).first()

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if str(user.id) != str(current_user.id) and not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Access denied")

    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(user, key, value)
    db.commit()
    db.refresh(user)

    AuditService.log_event(
        event_type="user.updated",
        action="update",
        actor_id=str(current_user.id),
        resource_id=str(user.id),
        resource_type="user",
    )

    return user.to_dict()


@router.delete("/{user_id}")
def delete_user(user_id: str, request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    current_user = db.query(User).filter(User.id == token_data["sub"]).first()

    if not current_user or not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Superuser access required")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.is_active = False
    db.commit()

    AuditService.log_event(
        event_type="user.deleted",
        action="deactivate",
        actor_id=str(current_user.id),
        resource_id=str(user_id),
        resource_type="user",
    )

    return {"status": "deactivated"}
