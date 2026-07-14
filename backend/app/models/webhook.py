import uuid
from sqlalchemy import Column, String, Text, DateTime, Boolean, JSON, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base


class Webhook(Base):
    __tablename__ = "webhooks"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    organization_id = Column(UUID(as_uuid=True), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(256), nullable=False)
    url = Column(String(1024), nullable=False)
    secret = Column(String(256), nullable=True)
    events = Column(JSON, nullable=False, default=list)
    is_active = Column(Boolean, default=True, nullable=False)
    headers = Column(JSON, nullable=True, default=dict)
    retry_count = Column(JSON, nullable=True, default=int(3))
    timeout_seconds = Column(JSON, nullable=True, default=int(30))
    last_triggered_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    def to_dict(self):
        return {
            "id": str(self.id),
            "organization_id": str(self.organization_id) if self.organization_id else None,
            "name": self.name,
            "url": self.url,
            "events": self.events,
            "is_active": self.is_active,
            "headers": self.headers,
            "retry_count": self.retry_count,
            "timeout_seconds": self.timeout_seconds,
            "last_triggered_at": self.last_triggered_at.isoformat() if self.last_triggered_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class EventLog(Base):
    __tablename__ = "event_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    organization_id = Column(UUID(as_uuid=True), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=True)
    event_type = Column(String(100), nullable=False, index=True)
    source = Column(String(100), nullable=True)
    actor_id = Column(String(256), nullable=True)
    actor_type = Column(String(50), nullable=True)
    resource_id = Column(String(256), nullable=True)
    resource_type = Column(String(50), nullable=True)
    action = Column(String(100), nullable=False)
    payload = Column(JSON, nullable=True, default=dict)
    status = Column(String(50), nullable=False, default="success")
    ip_address = Column(String(50), nullable=True)
    user_agent = Column(String(512), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    def to_dict(self):
        return {
            "id": str(self.id),
            "organization_id": str(self.organization_id) if self.organization_id else None,
            "event_type": self.event_type,
            "source": self.source,
            "actor_id": self.actor_id,
            "actor_type": self.actor_type,
            "resource_id": self.resource_id,
            "resource_type": self.resource_type,
            "action": self.action,
            "payload": self.payload,
            "status": self.status,
            "ip_address": self.ip_address,
            "user_agent": self.user_agent,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Rollback(Base):
    __tablename__ = "rollbacks"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    incident_id = Column(UUID(as_uuid=True), ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False)
    action_type = Column(String(100), nullable=False)
    target_urn = Column(String(512), nullable=False)
    previous_state = Column(JSON, nullable=False)
    rollback_payload = Column(JSON, nullable=True, default=dict)
    status = Column(String(50), nullable=False, default="pending")
    reason = Column(Text, nullable=True)
    triggered_by = Column(String(256), nullable=True)
    executed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    def to_dict(self):
        return {
            "id": str(self.id),
            "incident_id": str(self.incident_id) if self.incident_id else None,
            "action_type": self.action_type,
            "target_urn": self.target_urn,
            "previous_state": self.previous_state,
            "rollback_payload": self.rollback_payload,
            "status": self.status,
            "reason": self.reason,
            "triggered_by": self.triggered_by,
            "executed_at": self.executed_at.isoformat() if self.executed_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class VersionHistory(Base):
    __tablename__ = "version_history"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    incident_id = Column(UUID(as_uuid=True), ForeignKey("incidents.id", ondelete="CASCADE"), nullable=True)
    entity_type = Column(String(100), nullable=False)
    entity_id = Column(String(256), nullable=False)
    version_number = Column(JSON, nullable=False, default=int)
    change_type = Column(String(50), nullable=False)
    previous_data = Column(JSON, nullable=True)
    new_data = Column(JSON, nullable=True)
    diff_summary = Column(Text, nullable=True)
    actor = Column(String(256), nullable=True)
    checksum = Column(String(64), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    def to_dict(self):
        return {
            "id": str(self.id),
            "incident_id": str(self.incident_id) if self.incident_id else None,
            "entity_type": self.entity_type,
            "entity_id": self.entity_id,
            "version_number": self.version_number,
            "change_type": self.change_type,
            "previous_data": self.previous_data,
            "new_data": self.new_data,
            "diff_summary": self.diff_summary,
            "actor": self.actor,
            "checksum": self.checksum,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
