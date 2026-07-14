import uuid
from sqlalchemy import Column, String, Text, DateTime, JSON, func
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base


class Incident(Base):
    __tablename__ = "incidents"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    urn = Column(String(512), nullable=False, index=True)
    status = Column(String(50), nullable=False, default="detected")
    severity = Column(String(20), nullable=False, default="low")
    alert_source = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)

    # Store dynamic agent reports as JSON
    anomalies = Column(JSON, nullable=True)
    downstream_impact = Column(JSON, nullable=True)
    failure_prediction = Column(JSON, nullable=True)
    root_causes = Column(JSON, nullable=True)
    repair_plan = Column(JSON, nullable=True)
    execution_results = Column(JSON, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    def to_dict(self):
        return {
            "id": str(self.id),
            "urn": self.urn,
            "status": self.status,
            "severity": self.severity,
            "alert_source": self.alert_source,
            "description": self.description,
            "anomalies": self.anomalies,
            "downstream_impact": self.downstream_impact,
            "failure_prediction": self.failure_prediction,
            "root_causes": self.root_causes,
            "repair_plan": self.repair_plan,
            "execution_results": self.execution_results,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
