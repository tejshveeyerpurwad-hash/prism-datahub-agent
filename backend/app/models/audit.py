import uuid
import json
import hashlib
from sqlalchemy import Column, String, DateTime, JSON, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.database import Base

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(UUID(as_uuid=True), primary key=True, default=uuid.uuid4)
    incident_id = Column(UUID(as_uuid=True), ForeignKey("incidents.id", ondelete="SET NULL"), nullable=True)
    action_taken = Column(String(100), nullable=False)
    actor = Column(String(100), nullable=False) # e.g. 'agent:safe_execution', 'user:system'
    details = Column(JSON, nullable=False)
    previous_hash = Column(String(64), nullable=True)
    current_hash = Column(String(64), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    incident = relationship("Incident", backref="audit_logs")

    @staticmethod
    def calculate_hash(previous_hash: str, incident_id: str, action_taken: str, actor: str, details: dict) -> str:
        sha = hashlib.sha256()
        payload = {
            "previous_hash": previous_hash,
            "incident_id": incident_id,
            "action_taken": action_taken,
            "actor": actor,
            "details": details
        }
        sha.update(json.dumps(payload, sort_keys=True).encode("utf-8"))
        return sha.hexdigest()

    def to_dict(self):
        return {
            "id": str(self.id),
            "incident_id": str(self.incident_id) if self.incident_id else None,
            "action_taken": self.action_taken,
            "actor": self.actor,
            "details": self.details,
            "previous_hash": self.previous_hash,
            "current_hash": self.current_hash,
            "created_at": self.created_at.isoformat() if self.created_at else None
        }
