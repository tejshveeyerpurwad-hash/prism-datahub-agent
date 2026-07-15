import uuid
import logging
from typing import Optional

from fastapi import APIRouter, Depends, Request, Query
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.core.auth import AuthService, AuditService
from app.core.errors import NotFoundError, ForbiddenError, ValidationError, get_request_id

logger = logging.getLogger("prism.users")
router = APIRouter()


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None
    permissions: Optional[list] = None


@router.get("/")
def list_users(
    request: Request,
    db: Session = Depends(get_db),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    current_user = db.query(User).filter(User.id == uuid.UUID(token_data["sub"])).first()
    if not current_user or not current_user.is_superuser:
        raise ForbiddenError(
            message="Only administrators can list users.",
            error_code="FORBIDDEN",
        )
    total = db.query(User).count()
    users = db.query(User).order_by(User.created_at.desc()).offset(offset).limit(limit).all()
    return {"total": total, "limit": limit, "offset": offset, "data": [u.to_dict() for u in users]}


@router.get("/{user_id}")
def get_user(user_id: str, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == uuid.UUID(user_id)).first()
    if not user:
        raise NotFoundError(message="User not found.", error_code="USER_NOT_FOUND")
    return user.to_dict()


@router.patch("/{user_id}")
def update_user(user_id: str, payload: UserUpdate, request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    current_user = db.query(User).filter(User.id == uuid.UUID(token_data["sub"])).first()
    if not current_user or not current_user.is_superuser:
        raise ForbiddenError(
            message="Only administrators can update users.",
            error_code="FORBIDDEN",
        )

    user = db.query(User).filter(User.id == uuid.UUID(user_id)).first()
    if not user:
        raise NotFoundError(message="User not found.", error_code="USER_NOT_FOUND")

    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(user, key, value)
    db.commit()
    db.refresh(user)

    AuditService.log_event(
        event_type="user.updated",
        action="update_user",
        actor_id=str(current_user.id),
        resource_id=str(user.id),
        resource_type="user",
    )

    return user.to_dict()


@router.delete("/{user_id}")
def delete_user(user_id: str, request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    current_user = db.query(User).filter(User.id == uuid.UUID(token_data["sub"])).first()
    if not current_user or not current_user.is_superuser:
        raise ForbiddenError(
            message="Only administrators can delete users.",
            error_code="FORBIDDEN",
        )

    user = db.query(User).filter(User.id == uuid.UUID(user_id)).first()
    if not user:
        raise NotFoundError(message="User not found.", error_code="USER_NOT_FOUND")
    if user.is_superuser:
        raise ValidationError(
            message="Cannot delete a superuser account.",
            error_code="CANNOT_DELETE_SUPERUSER",
        )

    user.is_active = False
    db.commit()

    AuditService.log_event(
        event_type="user.deleted",
        action="delete_user",
        actor_id=str(current_user.id),
        resource_id=str(user_id),
        resource_type="user",
    )

    return {"status": "success", "message": "User deactivated successfully."}
