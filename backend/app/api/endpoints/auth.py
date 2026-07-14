from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from typing import Optional

from app.database import get_db
from app.models.user import User
from app.models.organization import Organization
from app.core.auth import AuthService, AuditService

router = APIRouter()


class LoginRequest(BaseModel):
    email: str
    password: str


class RegisterRequest(BaseModel):
    email: str
    username: str
    password: str
    full_name: Optional[str] = None
    organization_name: Optional[str] = None


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: dict


class RefreshRequest(BaseModel):
    refresh_token: str


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not AuthService.verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled")

    user.last_login_at = __import__("datetime").datetime.now(__import__("zoneinfo").ZoneInfo("UTC"))
    db.commit()

    AuditService.log_event(
        event_type="auth.login",
        action="login",
        actor_id=str(user.id),
        actor_type="user",
        resource_id=str(user.id),
        resource_type="user",
        organization_id=str(user.organization_id) if user.organization_id else None,
    )

    return TokenResponse(
        access_token=AuthService.create_access_token(str(user.id), user.role, str(user.organization_id) if user.organization_id else None),
        refresh_token=AuthService.create_refresh_token(str(user.id)),
        user=user.to_dict(),
    )


@router.post("/register", response_model=TokenResponse)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(
        (User.email == payload.email) | (User.username == payload.username)
    ).first()
    if existing:
        raise HTTPException(status_code=409, detail="Email or username already registered")

    org = None
    if payload.organization_name:
        org = Organization(
            name=payload.organization_name,
            slug=payload.organization_name.lower().replace(" ", "-"),
        )
        db.add(org)
        db.flush()

    user = User(
        organization_id=org.id if org else None,
        email=payload.email,
        username=payload.username,
        password_hash=AuthService.hash_password(payload.password),
        full_name=payload.full_name,
        role="admin" if not db.query(User).count() else "viewer",
        is_superuser=not db.query(User).count(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    AuditService.log_event(
        event_type="auth.register",
        action="register",
        actor_id=str(user.id),
        actor_type="user",
        resource_id=str(user.id),
        resource_type="user",
        organization_id=str(org.id) if org else None,
    )

    return TokenResponse(
        access_token=AuthService.create_access_token(str(user.id), user.role, str(org.id) if org else None),
        refresh_token=AuthService.create_refresh_token(str(user.id)),
        user=user.to_dict(),
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)):
    token_data = AuthService.decode_token(payload.refresh_token)
    if token_data.get("type") != "refresh":
        raise HTTPException(status_code=400, detail="Invalid refresh token")

    user = db.query(User).filter(User.id == token_data["sub"]).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")

    return TokenResponse(
        access_token=AuthService.create_access_token(str(user.id), user.role, str(user.organization_id) if user.organization_id else None),
        refresh_token=AuthService.create_refresh_token(str(user.id)),
        user=user.to_dict(),
    )


@router.get("/me")
def get_current_user(request: Request, db: Session = Depends(get_db)):
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Invalid authorization header")

    token = auth_header.replace("Bearer ", "")
    payload = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == payload["sub"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return user.to_dict()


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


@router.post("/change-password")
def change_password(payload: ChangePasswordRequest, request: Request, db: Session = Depends(get_db)):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "")
    token_data = AuthService.decode_token(token)

    user = db.query(User).filter(User.id == token_data["sub"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if not AuthService.verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")

    user.password_hash = AuthService.hash_password(payload.new_password)
    db.commit()

    return {"status": "success", "message": "Password changed successfully"}
