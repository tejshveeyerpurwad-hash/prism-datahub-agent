from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel

from app.database import get_db
from app.models.organization import Organization
from app.models.user import User
from app.core.auth import AuthService, AuditService

router = APIRouter()


class OrganizationCreate(BaseModel):
    name: str
    slug: str
    description: Optional[str] = None
    domain: Optional[str] = None


class OrganizationUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    domain: Optional[str] = None
    settings: Optional[dict] = None


@router.get("/")
def list_organizations(request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == token_data["sub"]).first()
    if not user or not user.is_superuser:
        raise HTTPException(status_code=403, detail="Superuser access required")
    orgs = db.query(Organization).all()
    return [o.to_dict() for o in orgs]


@router.post("/")
def create_organization(payload: OrganizationCreate, request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == token_data["sub"]).first()
    if not user or not user.is_superuser:
        raise HTTPException(status_code=403, detail="Superuser access required")

    existing = db.query(Organization).filter(Organization.slug == payload.slug).first()
    if existing:
        raise HTTPException(status_code=409, detail="Organization slug already exists")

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
        raise HTTPException(status_code=404, detail="Organization not found")
    return org.to_dict()


@router.patch("/{org_id}")
def update_organization(org_id: str, payload: OrganizationUpdate, request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == token_data["sub"]).first()

    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    if str(org.id) != str(user.organization_id) and not user.is_superuser:
        raise HTTPException(status_code=403, detail="Access denied")

    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(org, key, value)
    db.commit()
    db.refresh(org)

    return org.to_dict()


@router.get("/{org_id}/users")
def list_org_users(org_id: str, db: Session = Depends(get_db)):
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    users = db.query(User).filter(User.organization_id == org_id).all()
    return [u.to_dict() for u in users]


@router.get("/{org_id}/stats")
def get_org_stats(org_id: str, db: Session = Depends(get_db)):
    from app.models.incident import Incident
    from app.models.webhook import EventLog

    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    total_incidents = db.query(Incident).count()
    resolved = db.query(Incident).filter(Incident.status == "success").count()
    total_events = db.query(EventLog).filter(EventLog.organization_id == org_id).count()
    total_users = db.query(User).filter(User.organization_id == org_id).count()

    return {
        "total_incidents": total_incidents,
        "resolved_incidents": resolved,
        "total_events": total_events,
        "total_users": total_users,
        "incident_resolution_rate": round(resolved / total_incidents * 100, 2) if total_incidents else 0,
    }
