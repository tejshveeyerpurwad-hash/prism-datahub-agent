import uuid
import logging
from typing import Optional
from fastapi import APIRouter, Depends, Request, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.webhook import Rollback, VersionHistory
from app.models.user import User
from app.core.auth import AuthService, AuditService
from app.core.errors import NotFoundError, ForbiddenError, get_request_id

logger = logging.getLogger("prism.rollbacks")
router = APIRouter()


def _get_user(request: Request, db: Session) -> User:
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == uuid.UUID(token_data["sub"])).first()
    if not user:
        raise NotFoundError(message="User not found.", error_code="USER_NOT_FOUND")
    return user


@router.get("/")
def list_rollbacks(
    request: Request,
    db: Session = Depends(get_db),
    status: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    _get_user(request, db)
    query = db.query(Rollback)
    if status:
        query = query.filter(Rollback.status == status)
    total = query.count()
    rollbacks = query.order_by(Rollback.created_at.desc()).offset(offset).limit(limit).all()
    return {"total": total, "limit": limit, "offset": offset, "data": [r.to_dict() for r in rollbacks]}


@router.get("/versions")
def list_versions(
    request: Request,
    db: Session = Depends(get_db),
    entity_type: Optional[str] = Query(None),
    entity_id: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    _get_user(request, db)
    query = db.query(VersionHistory)
    if entity_type:
        query = query.filter(VersionHistory.entity_type == entity_type)
    if entity_id:
        query = query.filter(VersionHistory.entity_id == entity_id)
    total = query.count()
    versions = query.order_by(VersionHistory.created_at.desc()).offset(offset).limit(limit).all()
    return {"total": total, "limit": limit, "offset": offset, "data": [v.to_dict() for v in versions]}


@router.post("/{id}/execute")
def execute_rollback(id: str, request: Request, db: Session = Depends(get_db)):
    user = _get_user(request, db)
    rollback = db.query(Rollback).filter(Rollback.id == id).first()
    if not rollback:
        raise NotFoundError(message="Rollback record not found.", error_code="ROLLBACK_NOT_FOUND")
    if rollback.status != "pending":
        raise NotFoundError(message=f"Rollback is already {rollback.status}.", error_code="ROLLBACK_ALREADY_PROCESSED")

    rollback.status = "executed"
    rollback.triggered_by = user.email
    db.commit()
    db.refresh(rollback)

    AuditService.log_event(
        event_type="rollback.executed",
        action="execute_rollback",
        actor_id=str(user.id),
        resource_id=str(id),
        resource_type="rollback",
    )

    return rollback.to_dict()
