import uuid
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Query
from pydantic import BaseModel, field_validator
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.organization import Organization
from app.models.user import User
from app.core.auth import AuthService, AuditService
from app.core.errors import NotFoundError, ForbiddenError, ConflictError, get_request_id

logger = logging.getLogger("prism.organizations")
router = APIRouter()


class OrganizationCreate(BaseModel):
    name: str
    slug: str
    description: Optional[str] = None
    domain: Optional[str] = None

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, v: str) -> str:
        if not v.replace("-", "").isalnum():
            raise ValueError("Slug can only contain letters, numbers, and hyphens")
        if len(v) < 2:
            raise ValueError("Slug must be at least 2 characters")
        return v.lower()


class OrganizationUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    domain: Optional[str] = None
    settings: Optional[dict] = None


def _get_current_user(request: Request, db: Session) -> User:
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    if not token:
        raise ForbiddenError(message="Authentication required.", error_code="AUTH_REQUIRED")
    token_data = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == uuid.UUID(token_data["sub"])).first()
    if not user:
        raise NotFoundError(message="User not found.", error_code="USER_NOT_FOUND")
    return user


@router.get("/")
def list_organizations(
    request: Request,
    db: Session = Depends(get_db),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    user = _get_current_user(request, db)
    if not user.is_superuser:
        raise ForbiddenError(
            message="Only administrators can list organizations.",
            error_code="FORBIDDEN",
        )
    total = db.query(Organization).count()
    orgs = db.query(Organization).order_by(Organization.created_at.desc()).offset(offset).limit(limit).all()
    return {"total": total, "limit": limit, "offset": offset, "data": [o.to_dict() for o in orgs]}


@router.post("/")
def create_organization(payload: OrganizationCreate, request: Request, db: Session = Depends(get_db)):
    user = _get_current_user(request, db)
    if not user.is_superuser:
        raise ForbiddenError(
            message="Only administrators can create organizations.",
            error_code="FORBIDDEN",
        )

    existing = db.query(Organization).filter(Organization.slug == payload.slug).first()
    if existing:
        raise ConflictError(
            message=f"An organization with slug '{payload.slug}' already exists.",
            error_code="SLUG_EXISTS",
        )

    org = Organization(**payload.model_dump())
    db.add(org)
    db.commit()
    db.refresh(org)

    AuditService.log_event(
        event_type="organization.created",
        action="create",
        actor_id=str(user.id),
        resource_id=str(org.id),
        resource_type="organization",
        organization_id=str(org.id),
    )

    return org.to_dict()


@router.get("/{org_id}")
def get_organization(org_id: str, request: Request, db: Session = Depends(get_db)):
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise NotFoundError(
            message="Organization not found.",
            error_code="ORG_NOT_FOUND",
            details={"organization_id": org_id},
        )
    return org.to_dict()


@router.patch("/{org_id}")
def update_organization(org_id: str, payload: OrganizationUpdate, request: Request, db: Session = Depends(get_db)):
    user = _get_current_user(request, db)
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise NotFoundError(
            message="Organization not found.",
            error_code="ORG_NOT_FOUND",
        )
    if str(org.id) != str(user.organization_id) and not user.is_superuser:
        raise ForbiddenError(
            message="You do not have permission to update this organization.",
            error_code="FORBIDDEN",
        )

    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(org, key, value)
    db.commit()
    db.refresh(org)

    return org.to_dict()


@router.get("/{org_id}/users")
def list_org_users(
    org_id: str,
    db: Session = Depends(get_db),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise NotFoundError(
            message="Organization not found.",
            error_code="ORG_NOT_FOUND",
        )
    total = db.query(User).filter(User.organization_id == org_id).count()
    users = (
        db.query(User)
        .filter(User.organization_id == org_id)
        .order_by(User.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return {"total": total, "limit": limit, "offset": offset, "data": [u.to_dict() for u in users]}


@router.get("/{org_id}/stats")
def get_org_stats(org_id: str, db: Session = Depends(get_db)):
    from app.models.incident import Incident
    from app.models.webhook import EventLog

    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise NotFoundError(
            message="Organization not found.",
            error_code="ORG_NOT_FOUND",
        )

    total_incidents = db.query(Incident).count()
    resolved = db.query(Incident).filter(Incident.status == "success").count()
    total_events = db.query(EventLog).filter(EventLog.organization_id == org_id).count()
    total_users = db.query(User).filter(User.organization_id == org_id).count()

    return {
        "total_incidents": total_incidents,
        "resolved_incidents": resolved,
        "total_events": total_events,
        "total_users": total_users,
        "incident_resolution_rate": round(resolved / max(total_incidents, 1) * 100, 2),
    }
