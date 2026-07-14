import uuid
import json
import hashlib
import hmac
from datetime import datetime, timedelta, timezone
from typing import Optional, List, Dict, Any, Callable
from functools import wraps

from fastapi import Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app.database import get_db, get_session_local
from app.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer(auto_error=False)

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60
REFRESH_TOKEN_EXPIRE_DAYS = 7

ROLES = {
    "admin": {"score": 100, "label": "Administrator", "permissions": ["*"]},
    "operator": {"score": 80, "label": "Operator", "permissions": [
        "incident:read", "incident:write", "approval:read", "approval:write",
        "memory:read", "memory:write", "dashboard:read", "lineage:read",
        "notification:read", "rollback:execute", "integration:read"
    ]},
    "engineer": {"score": 60, "label": "Engineer", "permissions": [
        "incident:read", "incident:write", "approval:read",
        "memory:read", "memory:write", "dashboard:read", "lineage:read",
        "notification:read"
    ]},
    "viewer": {"score": 40, "label": "Viewer", "permissions": [
        "incident:read", "dashboard:read", "lineage:read", "memory:read"
    ]},
}


class AuthService:
    @staticmethod
    def hash_password(password: str) -> str:
        return pwd_context.hash(password)

    @staticmethod
    def verify_password(plain_password: str, hashed_password: str) -> bool:
        return pwd_context.verify(plain_password, hashed_password)

    @staticmethod
    def create_access_token(user_id: str, role: str, organization_id: Optional[str] = None) -> str:
        expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        payload = {
            "sub": user_id,
            "role": role,
            "org": organization_id,
            "exp": expire,
            "iat": datetime.now(timezone.utc),
            "type": "access"
        }
        return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=ALGORITHM)

    @staticmethod
    def create_refresh_token(user_id: str) -> str:
        expire = datetime.now(timezone.utc) + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
        payload = {
            "sub": user_id,
            "exp": expire,
            "iat": datetime.now(timezone.utc),
            "type": "refresh"
        }
        return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=ALGORITHM)

    @staticmethod
    def decode_token(token: str) -> Dict[str, Any]:
        try:
            payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[ALGORITHM])
            return payload
        except JWTError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired token"
            )

    @staticmethod
    def get_current_user(
        credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
        db: Session = Depends(get_db)
    ) -> Any:
        if credentials is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication required"
            )
        payload = AuthService.decode_token(credentials.credentials)
        user_id = payload.get("sub")
        from app.models.user import User
        user = db.query(User).filter(User.id == user_id).first()
        if not user or not user.is_active:
            raise HTTPException(status_code=401, detail="User not found or inactive")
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
                    raise HTTPException(status_code=401, detail="Authentication required")
                if not AuthService.has_permission(user, permission):
                    raise HTTPException(status_code=403, detail=f"Insufficient permissions: {permission}")
                return await func(*args, **kwargs)
            return wrapper
        return decorator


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
            print(f"Audit log error: {e}")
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

            # Also dispatch external integrations if configured
            NotificationService._dispatch_external(user_id, title, message, severity, channel)
        except Exception as e:
            db.rollback()
            print(f"Notification error: {e}")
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
                User.is_active == True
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
            print(f"Organization notification error: {e}")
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
