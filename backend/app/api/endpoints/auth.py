import uuid
import logging
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, EmailStr, field_validator
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.organization import Organization
from app.config import settings
from app.core.auth import (
    AuthService, AuditService, validate_password_strength,
)
from app.core.errors import AuthError, ConflictError, ForbiddenError, NotFoundError, ValidationError, get_request_id

logger = logging.getLogger("prism.auth")
router = APIRouter()


class LoginRequest(BaseModel):
    email: str
    password: str
    remember_me: bool = False

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return v.strip().lower()


class RegisterRequest(BaseModel):
    email: str
    username: str
    password: str
    full_name: Optional[str] = None
    organization_name: Optional[str] = None

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return v.strip().lower()

    @field_validator("username")
    @classmethod
    def validate_username(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 3:
            raise ValueError("Username must be at least 3 characters")
        if len(v) > 64:
            raise ValueError("Username must be at most 64 characters")
        if not v.replace("_", "").replace("-", "").isalnum():
            raise ValueError("Username can only contain letters, numbers, hyphens, and underscores")
        return v

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        result = validate_password_strength(v)
        if result["score"] < 2:
            raise ValueError(f"Weak password: {', '.join(result['errors'][:2])}")
        return v


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: dict
    request_id: str = ""


class RefreshRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    email: str

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return v.strip().lower()


class ResetPasswordRequest(BaseModel):
    token: str
    password: str

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        result = validate_password_strength(v)
        if result["score"] < 2:
            raise ValueError(f"Weak password: {', '.join(result['errors'][:2])}")
        return v


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, v: str) -> str:
        result = validate_password_strength(v)
        if result["score"] < 2:
            raise ValueError(f"Weak password: {', '.join(result['errors'][:2])}")
        return v


class VerifyEmailRequest(BaseModel):
    token: str


class PasswordStrengthRequest(BaseModel):
    password: str


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not AuthService.verify_password(payload.password, user.password_hash):
        raise AuthError(
            message="Invalid email or password. Please check your credentials and try again.",
            error_code="INVALID_CREDENTIALS",
        )
    if not user.is_active:
        raise ForbiddenError(
            message="This account has been disabled. Contact your administrator.",
            error_code="ACCOUNT_DISABLED",
        )

    user.last_login_at = datetime.now(timezone.utc)
    db.commit()

    AuditService.log_event(
        event_type="auth.login",
        action="login",
        actor_id=str(user.id),
        actor_type="user",
        resource_id=str(user.id),
        resource_type="user",
        organization_id=str(user.organization_id) if user.organization_id else None,
        ip_address=None,
        user_agent=None,
    )

    return TokenResponse(
        access_token=AuthService.create_access_token(
            str(user.id), user.role,
            str(user.organization_id) if user.organization_id else None,
            remember_me=payload.remember_me,
        ),
        refresh_token=AuthService.create_refresh_token(str(user.id), remember_me=payload.remember_me),
        user=user.to_dict(),
        request_id=get_request_id(),
    )


@router.post("/register", response_model=TokenResponse)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(
        (User.email == payload.email) | (User.username == payload.username)
    ).first()
    if existing:
        if existing.email == payload.email:
            raise ConflictError(
                message="An account with this email address already exists. Sign in instead.",
                error_code="EMAIL_EXISTS",
            )
        raise ConflictError(
                message="This username is already taken. Please choose another.",
                error_code="USERNAME_EXISTS",
            )

    org = None
    if payload.organization_name:
        org_slug = payload.organization_name.lower().replace(" ", "-").replace("_", "-")[:64]
        existing_org = db.query(Organization).filter(Organization.slug == org_slug).first()
        if existing_org:
            org = existing_org
        else:
            org = Organization(
                name=payload.organization_name.strip(),
                slug=org_slug,
            )
            db.add(org)
            db.flush()

    is_first_user = not db.query(User).count()
    user = User(
        organization_id=org.id if org else None,
        email=payload.email,
        username=payload.username,
        password_hash=AuthService.hash_password(payload.password),
        full_name=payload.full_name.strip() if payload.full_name else None,
        role="admin" if is_first_user else "viewer",
        is_superuser=is_first_user,
        email_verified=not is_first_user,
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
        access_token=AuthService.create_access_token(
            str(user.id), user.role,
            str(org.id) if org else None,
        ),
        refresh_token=AuthService.create_refresh_token(str(user.id)),
        user=user.to_dict(),
        request_id=get_request_id(),
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)):
    token_data = AuthService.decode_token(payload.refresh_token)
    if token_data.get("type") != "refresh":
        raise AuthError(
            message="Invalid refresh token. Please sign in again.",
            error_code="INVALID_REFRESH_TOKEN",
        )

    user = db.query(User).filter(User.id == uuid.UUID(token_data["sub"])).first()
    if not user:
        raise AuthError(
            message="User account not found. Please sign in again.",
            error_code="USER_NOT_FOUND",
        )
    if not user.is_active:
        raise ForbiddenError(
            message="This account has been disabled. Contact your administrator.",
            error_code="ACCOUNT_DISABLED",
        )

    return TokenResponse(
        access_token=AuthService.create_access_token(
            str(user.id), user.role,
            str(user.organization_id) if user.organization_id else None,
        ),
        refresh_token=AuthService.create_refresh_token(str(user.id)),
        user=user.to_dict(),
        request_id=get_request_id(),
    )


@router.get("/me")
def get_current_user(request: Request, db: Session = Depends(get_db)):
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise AuthError(
            message="Authentication required. Please provide a valid token.",
            error_code="AUTH_REQUIRED",
        )
    token = auth_header.replace("Bearer ", "")
    payload = AuthService.decode_token(token)
    user = db.query(User).filter(User.id == uuid.UUID(payload["sub"])).first()
    if not user:
        raise NotFoundError(message="User account not found.", error_code="USER_NOT_FOUND")
    return user.to_dict()


@router.post("/logout")
def logout(request: Request, db: Session = Depends(get_db)):
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header.replace("Bearer ", "")
        try:
            payload = AuthService.decode_token(token)
            user = db.query(User).filter(User.id == uuid.UUID(payload["sub"])).first()
            if user:
                user.refresh_token_hash = None
                db.commit()
                AuditService.log_event(
                    event_type="auth.logout",
                    action="logout",
                    actor_id=str(user.id),
                    resource_id=str(user.id),
                    resource_type="user",
                )
        except Exception as e:
            logger.warning("Logout error (non-fatal): %s", e)
    return {"status": "success", "message": "Signed out successfully"}


@router.post("/change-password")
def change_password(payload: ChangePasswordRequest, request: Request, db: Session = Depends(get_db)):
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise AuthError(message="Authentication required.", error_code="AUTH_REQUIRED")
    token = auth_header.replace("Bearer ", "")
    token_data = AuthService.decode_token(token)

    user = db.query(User).filter(User.id == uuid.UUID(token_data["sub"])).first()
    if not user:
        raise NotFoundError(message="User account not found.", error_code="USER_NOT_FOUND")
    if not AuthService.verify_password(payload.current_password, user.password_hash):
        raise AuthError(
            message="Current password is incorrect. Please try again.",
            error_code="INVALID_PASSWORD",
        )

    user.password_hash = AuthService.hash_password(payload.new_password)
    db.commit()

    AuditService.log_event(
        event_type="auth.password_change",
        action="change_password",
        actor_id=str(user.id),
        resource_id=str(user.id),
        resource_type="user",
    )

    return {"status": "success", "message": "Password changed successfully"}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user:
        return {
            "status": "success",
            "message": "If an account with this email exists, a password reset link has been sent.",
            "request_id": get_request_id(),
        }

    reset_token = AuthService.generate_reset_token()
    user.reset_token = AuthService.hash_token(reset_token)
    user.reset_token_expires = datetime.now(timezone.utc) + timedelta(hours=settings.RESET_TOKEN_EXPIRE_HOURS)
    db.commit()

    AuditService.log_event(
        event_type="auth.password_reset_requested",
        action="forgot_password",
        actor_id=str(user.id),
        resource_id=str(user.id),
        resource_type="user",
    )

    logger.info("Password reset requested for %s", user.email)

    return {
        "status": "success",
        "message": "If an account with this email exists, a password reset link has been sent.",
        "request_id": get_request_id(),
    }


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.reset_token == AuthService.hash_token(payload.token)).first()
    if not user:
        raise AuthError(
            message="Invalid or expired reset token. Please request a new password reset link.",
            error_code="INVALID_RESET_TOKEN",
        )
    if user.reset_token_expires and datetime.now(timezone.utc) > user.reset_token_expires:
        user.reset_token = None
        user.reset_token_expires = None
        db.commit()
        raise AuthError(
            message="This reset link has expired. Please request a new one.",
            error_code="RESET_TOKEN_EXPIRED",
        )

    user.password_hash = AuthService.hash_password(payload.password)
    user.reset_token = None
    user.reset_token_expires = None
    db.commit()

    AuditService.log_event(
        event_type="auth.password_reset",
        action="reset_password",
        actor_id=str(user.id),
        resource_id=str(user.id),
        resource_type="user",
    )

    return {"status": "success", "message": "Password reset successfully. You can now sign in with your new password."}


@router.post("/verify-email")
def verify_email(payload: VerifyEmailRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.verification_token == AuthService.hash_token(payload.token)).first()
    if not user:
        raise AuthError(
            message="Invalid or expired verification token.",
            error_code="INVALID_VERIFICATION_TOKEN",
        )
    if user.email_verified:
        return {"status": "success", "message": "Email already verified."}

    user.email_verified = True
    user.verification_token = None
    user.verification_token_expires = None
    db.commit()

    AuditService.log_event(
        event_type="auth.email_verified",
        action="verify_email",
        actor_id=str(user.id),
        resource_id=str(user.id),
        resource_type="user",
    )

    return {"status": "success", "message": "Email verified successfully."}


@router.post("/resend-verification")
def resend_verification(request: Request, db: Session = Depends(get_db)):
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise AuthError(message="Authentication required.", error_code="AUTH_REQUIRED")
    token = auth_header.replace("Bearer ", "")
    token_data = AuthService.decode_token(token)

    user = db.query(User).filter(User.id == uuid.UUID(token_data["sub"])).first()
    if not user:
        raise NotFoundError(message="User not found.", error_code="USER_NOT_FOUND")
    if user.email_verified:
        return {"status": "success", "message": "Email already verified."}

    verification_token = AuthService.generate_verification_token()
    user.verification_token = AuthService.hash_token(verification_token)
    db.commit()

    logger.info("Email verification requested for %s", user.email)

    return {
        "status": "success",
        "message": "Verification email sent. Please check your inbox.",
        "request_id": get_request_id(),
    }


@router.post("/check-password-strength")
def check_password_strength(payload: PasswordStrengthRequest):
    return validate_password_strength(payload.password)


@router.get("/sso/{provider}")
def sso_initiate(provider: str):
    valid_providers = {"google", "microsoft", "github"}
    if provider not in valid_providers:
        raise NotFoundError(
            message=f"Unsupported SSO provider: {provider}. Supported: {', '.join(valid_providers)}",
            error_code="INVALID_SSO_PROVIDER",
        )
    state = AuthService.generate_verification_token()
    if provider == "google":
        auth_url = (
            f"https://accounts.google.com/o/oauth2/v2/auth?"
            f"client_id={settings.SSO_GOOGLE_CLIENT_ID}&"
            f"redirect_uri={settings.FRONTEND_URL}/auth/callback/google&"
            f"response_type=code&scope=email+profile&state={state}"
        )
    elif provider == "microsoft":
        tenant = settings.SSO_MICROSOFT_TENANT_ID
        auth_url = (
            f"https://login.microsoftonline.com/{tenant}/oauth2/v2.0/authorize?"
            f"client_id={settings.SSO_MICROSOFT_CLIENT_ID}&"
            f"redirect_uri={settings.FRONTEND_URL}/auth/callback/microsoft&"
            f"response_type=code&scope=user.read+email+openid&state={state}"
        )
    elif provider == "github":
        auth_url = (
            f"https://github.com/login/oauth/authorize?"
            f"client_id={settings.SSO_GITHUB_CLIENT_ID}&"
            f"redirect_uri={settings.FRONTEND_URL}/auth/callback/github&"
            f"scope=user:email&state={state}"
        )
    else:
        raise NotFoundError(message=f"SSO provider '{provider}' not configured.", error_code="SSO_NOT_CONFIGURED")

    return {"auth_url": auth_url, "state": state, "provider": provider}


@router.get("/session/validate")
def validate_session(request: Request, db: Session = Depends(get_db)):
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return {"valid": False, "message": "No session token provided."}
    token = auth_header.replace("Bearer ", "")
    try:
        payload = AuthService.decode_token(token)
        user = db.query(User).filter(User.id == uuid.UUID(payload["sub"])).first()
        if not user or not user.is_active:
            return {"valid": False, "message": "Session expired or user inactive."}
        session_age = datetime.now(timezone.utc).timestamp() - payload.get("iat", 0)
        return {
            "valid": True,
            "user_id": str(user.id),
            "role": user.role,
            "session_age_seconds": round(session_age),
            "expires_at": datetime.fromtimestamp(payload["exp"], tz=timezone.utc).isoformat(),
        }
    except Exception as e:
        logger.warning("Session validation error: %s", e)
        return {"valid": False, "message": "Session validation failed."}
