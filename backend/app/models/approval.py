import uuid
from sqlalchemy import Column, String, Text, DateTime, JSON, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.database import Base

class Approval(Base):
    __tablename__ = "approvals"

    id = Column(UUID(as_uuid=True), primary key=True, default=uuid.uuid4)
    incident_id = Column(UUID(as_uuid=True), ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False)
    agent_name = Column(String(100), nullable=False)
    action_type = Column(String(100), nullable=False)  # 'git_pr', 'schema_migration', 'rollback'
    details = Column(JSON, nullable=False)            # e.g., {"diff": "...", "target_branch": "..."}
    status = Column(String(20), nullable=False, default="pending")  # 'pending', 'approved', 'rejected'
    
    requested_at = Column(DateTime(timezone=True), server_default=func.now())
    decided_at = Column(DateTime(timezone=True), nullable=True)
    decided_by = Column(String(100), nullable=True)
    comments = Column(Text, nullable=True)

    incident = relationship("Incident", backref="approvals")

    def to_dict(self):
        return {
            "id": str(self.id),
            "incident_id": str(self.incident_id),
            "agent_name": self.agent_name,
            "action_type": self.action_type,
            "details": self.details,
            "status": self.status,
            "requested_at": self.requested_at.isoformat() if self.requested_at else None,
            "decided_at": self.decided_at.isoformat() if self.decided_at else None,
            "decided_by": self.decided_by,
            "comments": self.comments
        }
