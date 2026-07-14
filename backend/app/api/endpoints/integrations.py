from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from typing import Optional
from pydantic import BaseModel

from app.database import get_db
from app.models.integration import Integration
from app.models.user import User
from app.core.auth import AuthService, AuditService

router = APIRouter()


class IntegrationConfig(BaseModel):
    provider: str
    config: dict


@router.get("/")
def list_integrations(request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == token_data["sub"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    query = db.query(Integration)
    if user.organization_id:
        query = query.filter(Integration.organization_id == user.organization_id)
    return [i.to_dict() for i in query.all()]


@router.post("/")
def create_integration(payload: IntegrationConfig, request: Request, db: Session = Depends(get_db)):
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    token_data = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == token_data["sub"]).first()
    if not user or not user.organization_id:
        raise HTTPException(status_code=400, detail="Organization required")

    existing = db.query(Integration).filter(
        Integration.organization_id == user.organization_id,
        Integration.provider == payload.provider,
    ).first()
    if existing:
        existing.config = payload.config
        existing.is_active = True
        db.commit()
        db.refresh(existing)
        return existing.to_dict()

    integration = Integration(
        organization_id=user.organization_id,
        provider=payload.provider,
        config=payload.config,
    )
    db.add(integration)
    db.commit()
    db.refresh(integration)

    AuditService.log_event(
        event_type="integration.created",
        action="create",
        actor_id=str(user.id),
        resource_id=str(integration.id),
        resource_type="integration",
        organization_id=str(user.organization_id),
    )

    return integration.to_dict()


@router.delete("/{integration_id}")
def delete_integration(integration_id: str, request: Request, db: Session = Depends(get_db)):
    integration = db.query(Integration).filter(Integration.id == integration_id).first()
    if not integration:
        raise HTTPException(status_code=404, detail="Integration not found")
    db.delete(integration)
    db.commit()
    return {"status": "deleted"}


@router.post("/{integration_id}/verify")
async def verify_integration(integration_id: str, request: Request, db: Session = Depends(get_db)):
    import httpx

    integration = db.query(Integration).filter(Integration.id == integration_id).first()
    if not integration:
        raise HTTPException(status_code=404, detail="Integration not found")

    provider = integration.provider
    config = integration.config
    verified = False

    if provider == "slack":
        webhook_url = config.get("webhook_url", "")
        if webhook_url:
            async with httpx.AsyncClient(timeout=10.0) as client:
                try:
                    res = await client.post(webhook_url, json={"text": "PRISM integration verification test"})
                    verified = res.status_code == 200
                except Exception:
                    verified = False

    elif provider == "teams":
        webhook_url = config.get("webhook_url", "")
        if webhook_url:
            card = {"@type": "MessageCard", "@context": "http://schema.org/extensions", "title": "PRISM Verify", "text": "Integration test"}
            async with httpx.AsyncClient(timeout=10.0) as client:
                try:
                    res = await client.post(webhook_url, json=card)
                    verified = res.status_code == 200
                except Exception:
                    verified = False

    elif provider == "email":
        from app.core.email_client import email_client
        result = await email_client.send_alert("PRISM Integration Verification", "This is a test email from PRISM.")
        verified = result

    elif provider == "github":
        token = config.get("token", "")
        if token:
            headers = {"Authorization": f"Bearer {token}"}
            async with httpx.AsyncClient(timeout=10.0) as client:
                try:
                    res = await client.get("https://api.github.com/user", headers=headers)
                    verified = res.status_code == 200
                except Exception:
                    verified = False

    if verified:
        integration.verified_at = __import__("datetime").datetime.now(__import__("zoneinfo").ZoneInfo("UTC"))
        integration.last_used_at = integration.verified_at
        integration.is_active = True
        db.commit()

    return {"verified": verified, "provider": provider}
