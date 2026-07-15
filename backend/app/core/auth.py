import uuid
import json
import hashlib
import hmac
import secrets
import logging
from datetime import datetime, timedelta, timezone
from typing import Optional, List, Dict, Any, Callable
from functools import wraps

from fastapi import Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app.database import get_db, get_session_local
from app.config import settings
from app.core.errors import AuthError, ForbiddenError, NotFoundError, get_request_id

logger = logging.getLogger("prism.auth")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer(auto_error=False)

ALGORITHM = settings.JWT_ALGORITHM
ACCESS_TOKEN_EXPIRE_MINUTES = settings.ACCESS_TOKEN_EXPIRE_MINUTES
REFRESH_TOKEN_EXPIRE_DAYS = settings.REFRESH_TOKEN_EXPIRE_DAYS
REMEMBER_ME_EXPIRE_DAYS = settings.REMEMBER_ME_EXPIRE_DAYS

ROLES = {
    "admin": {"score": 100, "label": "Administrator", "permissions": ["*"]},
    "operator": {"score": 80, "label": "Operator", "permissions": [
        "incident:read", "incident:write", "approval:read", "approval:write",
        "memory:read", "memory:write", "dashboard:read", "lineage:read",
        "notification:read", "rollback:execute", "integration:read",
    ]},
    "engineer": {"score": 60, "label": "Engineer", "permissions": [
        "incident:read", "incident:write", "approval:read",
        "memory:read", "memory:write", "dashboard:read", "lineage:read",
        "notification:read",
    ]},
    "viewer": {"score": 40, "label": "Viewer", "permissions": [
        "incident:read", "dashboard:read", "lineage:read", "memory:read",
    ]},
}

COMMON_PASSWORDS = {
    "password", "password123", "123456", "12345678", "qwerty", "abc123",
    "monkey", "letmein", "dragon", "111111", "baseball", "iloveyou",
    "trustno1", "sunshine", "master", "welcome", "shadow", "ashley",
    "football", "jesus", "michael", "ninja", "mustang", "password1",
}


def validate_password_strength(password: str) -> Dict[str, Any]:
    errors = []
    score = 0
    if len(password) >= 8:
        score += 1
    else:
        errors.append("At least 8 characters required")
    if any(c.isupper() for c in password):
        score += 1
    else:
        errors.append("Include an uppercase letter")
    if any(c.islower() for c in password):
        score += 1
    else:
        errors.append("Include a lowercase letter")
    if any(c.isdigit() for c in password):
        score += 1
    else:
        errors.append("Include a number")
    if any(c in "!@#$%^&*()_+-=[]{}|;:',.<>?/~`" for c in password):
        score += 1
    else:
        errors.append("Include a special character")
    if password.lower() in COMMON_PASSWORDS:
        errors.append("This password is too common")
        score = max(0, score - 2)
    labels = ["Very Weak", "Weak", "Fair", "Good", "Strong", "Very Strong"]
    return {"score": min(score, 5), "label": labels[min(score, 5)], "errors": errors}


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class AuthService:
    @staticmethod
    def hash_password(password: str) -> str:
        return pwd_context.hash(password)

    @staticmethod
    def verify_password(plain_password: str, hashed_password: str) -> bool:
        return pwd_context.verify(plain_password, hashed_password)

    @staticmethod
    def create_access_token(user_id: str, role: str, organization_id: Optional[str] = None, remember_me: bool = False) -> str:
        expire_minutes = REMEMBER_ME_EXPIRE_DAYS * 24 * 60 if remember_me else ACCESS_TOKEN_EXPIRE_MINUTES
        expire = datetime.now(timezone.utc) + timedelta(minutes=expire_minutes)
        payload = {
            "sub": user_id,
            "role": role,
            "org": organization_id,
            "exp": expire,
            "iat": datetime.now(timezone.utc),
            "type": "access",
            "jti": uuid.uuid4().hex[:16],
        }
        return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=ALGORITHM)

    @staticmethod
    def create_refresh_token(user_id: str, remember_me: bool = False) -> str:
        expire_days = REMEMBER_ME_EXPIRE_DAYS if remember_me else REFRESH_TOKEN_EXPIRE_DAYS
        expire = datetime.now(timezone.utc) + timedelta(days=expire_days)
        token_jti = uuid.uuid4().hex[:16]
        payload = {
            "sub": user_id,
            "exp": expire,
            "iat": datetime.now(timezone.utc),
            "type": "refresh",
            "jti": token_jti,
        }
        token = jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=ALGORITHM)
        return token

    @staticmethod
    def decode_token(token: str) -> Dict[str, Any]:
        try:
            payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[ALGORITHM])
            return payload
        except JWTError:
            raise AuthError(message="Your session has expired. Please sign in again.", error_code="TOKEN_EXPIRED")

    @staticmethod
    def get_current_user(
        credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
        db: Session = Depends(get_db),
    ) -> Any:
        if credentials is None:
            raise AuthError(message="Authentication required. Please provide a valid token.", error_code="AUTH_REQUIRED")
        payload = AuthService.decode_token(credentials.credentials)
        user_id = payload.get("sub")
        if not user_id:
            raise AuthError(message="Invalid token payload.", error_code="INVALID_TOKEN")
        from app.models.user import User
        user = db.query(User).filter(User.id == uuid.UUID(user_id)).first()
        if not user:
            raise AuthError(message="User account not found.", error_code="USER_NOT_FOUND")
        if not user.is_active:
            raise ForbiddenError(message="This account has been disabled. Contact your administrator.", error_code="ACCOUNT_DISABLED")
        return user

    @staticmethod
    def has_permission(user: Any, required_permission: str) -> bool:
        if user.is_superuser:
            return True
        role_config = ROLES.get(user.role, ROLES["viewer"])
        if "*" in role_config["permissions"]:
            return True
        user_perms = set(role_config["permissions"] + (user.permissions or []))
        return required_permission in user_perms

    @staticmethod
    def require_permission(permission: str):
        def decorator(func: Callable):
            @wraps(func)
            async def wrapper(*args, **kwargs):
                request = kwargs.get("request")
                user = kwargs.get("current_user")
                if not user and "current_user" in func.__code__.co_varnames:
                    idx = func.__code__.co_varnames.index("current_user")
                    user = list(args)[idx] if idx < len(args) else None
                if not user:
                    raise AuthError(message="Authentication required.", error_code="AUTH_REQUIRED")
                if not AuthService.has_permission(user, permission):
                    raise ForbiddenError(
                        message=f"You do not have the '{permission}' permission required for this action.",
                        error_code="INSUFFICIENT_PERMISSIONS",
                        details={"required_permission": permission, "user_role": user.role},
                    )
                return await func(*args, **kwargs)
            return wrapper
        return decorator

    @staticmethod
    def generate_verification_token() -> str:
        return secrets.token_urlsafe(48)

    @staticmethod
    def generate_reset_token() -> str:
        return secrets.token_urlsafe(48)


class AuditService:
    @staticmethod
    def log_event(
        event_type: str,
        action: str,
        actor_id: Optional[str] = None,
        actor_type: Optional[str] = None,
        resource_id: Optional[str] = None,
        resource_type: Optional[str] = None,
        payload: Optional[Dict[str, Any]] = None,
        organization_id: Optional[str] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
        status: str = "success",
    ):
        from app.models.webhook import EventLog
        db = get_session_local()
        try:
            entry = EventLog(
                organization_id=organization_id,
                event_type=event_type,
                source="prism-backend",
                actor_id=actor_id,
                actor_type=actor_type or "user",
                resource_id=resource_id,
                resource_type=resource_type,
                action=action,
                payload=payload or {},
                status=status,
                ip_address=ip_address,
                user_agent=user_agent,
            )
            db.add(entry)
            db.commit()
        except Exception as e:
            db.rollback()
            logger.error("Audit log error: %s", e)
        finally:
            db.close()


class NotificationService:
    @staticmethod
    def send_notification(
        user_id: str,
        title: str,
        message: str,
        notification_type: str = "info",
        severity: str = "info",
        source: Optional[str] = None,
        reference_id: Optional[str] = None,
        reference_type: Optional[str] = None,
        organization_id: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
        channel: str = "in_app",
    ):
        from app.models.user import Notification as NotificationModel
        db = get_session_local()
        try:
            notif = NotificationModel(
                user_id=user_id,
                organization_id=organization_id,
                channel=channel,
                title=title,
                message=message,
                notification_type=notification_type,
                severity=severity,
                source=source,
                reference_id=reference_id,
                reference_type=reference_type,
                metadata=metadata or {},
            )
            db.add(notif)
            db.commit()
            NotificationService._dispatch_external(user_id, title, message, severity, channel)
        except Exception as e:
            db.rollback()
            logger.error("Notification error: %s", e)
        finally:
            db.close()

    @staticmethod
    def notify_organization(
        organization_id: str,
        title: str,
        message: str,
        notification_type: str = "info",
        severity: str = "info",
        source: Optional[str] = None,
        reference_id: Optional[str] = None,
        reference_type: Optional[str] = None,
    ):
        from app.models.user import User
        db = get_session_local()
        try:
            users = db.query(User).filter(
                User.organization_id == organization_id,
                User.is_active == True,
            ).all()
            for user in users:
                NotificationService.send_notification(
                    user_id=str(user.id),
                    title=title,
                    message=message,
                    notification_type=notification_type,
                    severity=severity,
                    source=source,
                    reference_id=reference_id,
                    reference_type=reference_type,
                    organization_id=organization_id,
                )
        except Exception as e:
            logger.error("Organization notification error: %s", e)
        finally:
            db.close()

    @staticmethod
    def _dispatch_external(user_id: str, title: str, message: str, severity: str, channel: str):
        if channel == "slack":
            NotificationService._send_slack(title, message)
        elif channel == "teams":
            NotificationService._send_teams(title, message)
        elif channel == "email":
            NotificationService._send_email(user_id, title, message)

    @staticmethod
    def _send_slack(title: str, message: str):
        from app.core.slack_client import slack_client
        slack_client.send_alert(title, message)

    @staticmethod
    def _send_teams(title: str, message: str):
        from app.core.teams_client import teams_client
        teams_client.send_alert(title, message)

    @staticmethod
    def _send_email(user_id: str, title: str, message: str):
        from app.core.email_client import email_client
        email_client.send_notification(user_id, title, message)


def verify_webhook_signature(payload: bytes, signature: str, secret: str) -> bool:
    expected = hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()
    return hmac.compare_digest(f"sha256={expected}", signature)
