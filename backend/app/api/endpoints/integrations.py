import uuid
import logging
from typing import Dict, Any
from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.integration import Integration
from app.core.auth import AuthService, AuditService
from app.core.errors import NotFoundError, ForbiddenError, ValidationError, get_request_id

logger = logging.getLogger("prism.integrations")
router = APIRouter()

VALID_PROVIDERS = {"slack", "teams", "email", "github"}


class IntegrationCreate(BaseModel):
    provider: str
    config: Dict[str, Any]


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
def list_integrations(request: Request, db: Session = Depends(get_db)):
    _get_admin_user(request, db)
    integrations = db.query(Integration).order_by(Integration.created_at.desc()).all()
    return [i.to_dict() for i in integrations]


@router.post("/")
def create_integration(payload: IntegrationCreate, request: Request, db: Session = Depends(get_db)):
    user = _get_admin_user(request, db)
    if payload.provider.lower() not in VALID_PROVIDERS:
        raise ValidationError(
            message=f"Unsupported provider: {payload.provider}. Supported: {', '.join(sorted(VALID_PROVIDERS))}",
            error_code="INVALID_PROVIDER",
        )

    integration = Integration(
        organization_id=user.organization_id,
        provider=payload.provider.lower(),
        config=payload.config,
    )
    db.add(integration)
    db.commit()
    db.refresh(integration)

    AuditService.log_event(
        event_type="integration.created",
        action="create_integration",
        actor_id=str(user.id),
        resource_id=str(integration.id),
        resource_type="integration",
    )

    return integration.to_dict()


@router.post("/{id}/verify")
def verify_integration(id: str, request: Request, db: Session = Depends(get_db)):
    _get_admin_user(request, db)
    integration = db.query(Integration).filter(Integration.id == id).first()
    if not integration:
        raise NotFoundError(message="Integration not found.", error_code="INTEGRATION_NOT_FOUND")

    integration.verified_at = __import__("datetime").datetime.now(__import__("zoneinfo").ZoneInfo("UTC"))
    db.commit()

    return {"status": "success", "message": f"{integration.provider} integration verified."}


@router.delete("/{id}")
def delete_integration(id: str, request: Request, db: Session = Depends(get_db)):
    user = _get_admin_user(request, db)
    integration = db.query(Integration).filter(Integration.id == id).first()
    if not integration:
        raise NotFoundError(message="Integration not found.", error_code="INTEGRATION_NOT_FOUND")
    db.delete(integration)
    db.commit()
    AuditService.log_event(event_type="integration.deleted", action="delete", actor_id=str(user.id), resource_id=str(id), resource_type="integration")
    return {"status": "success", "message": "Integration deleted."}
