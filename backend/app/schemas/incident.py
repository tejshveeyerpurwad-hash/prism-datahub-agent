from pydantic import BaseModel, ConfigDict, field_validator
from typing import List, Dict, Any, Optional
from datetime import datetime
import uuid


class IncidentTrigger(BaseModel):
    urn: str
    alert_source: Optional[str] = "Manual API Trigger"

    @field_validator("urn")
    @classmethod
    def validate_urn(cls, v: str) -> str:
        v = v.strip()
        if not v.startswith("urn:li:"):
            raise ValueError("URN must start with 'urn:li:'")
        if len(v) > 512:
            raise ValueError("URN too long (max 512 characters)")
        return v

    @field_validator("alert_source")
    @classmethod
    def validate_source(cls, v: Optional[str]) -> Optional[str]:
        if v and len(v) > 128:
            raise ValueError("Alert source too long (max 128 characters)")
        return v


class IncidentUpdate(BaseModel):
    status: str
    severity: Optional[str] = None

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str) -> str:
        valid = {"investigating", "resolved", "failed", "pending_approval", "executing", "success", "rejected", "skipped"}
        if v.lower() not in valid:
            raise ValueError(f"Invalid status. Must be one of: {', '.join(sorted(valid))}")
        return v.lower()


class IncidentResponse(BaseModel):
    id: str
    urn: str
    status: str
    severity: str
    alert_source: str
    description: Optional[str] = None
    anomalies: Optional[List[Dict[str, Any]]] = None
    downstream_impact: Optional[List[Dict[str, Any]]] = None
    failure_prediction: Optional[Dict[str, Any]] = None
    root_causes: Optional[List[Dict[str, Any]]] = None
    repair_plan: Optional[Dict[str, Any]] = None
    execution_results: Optional[Dict[str, Any]] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

    @field_validator("id", mode="before")
    @classmethod
    def coerce_id(cls, v):
        if isinstance(v, uuid.UUID):
            return str(v)
        return v

    @field_validator("created_at", "updated_at", mode="before")
    @classmethod
    def coerce_dt(cls, v):
        if isinstance(v, str):
            return datetime.fromisoformat(v.replace("Z", "+00:00"))
        return v
