from pydantic import BaseModel, ConfigDict, field_validator
from typing import List, Dict, Any, Optional
from datetime import datetime
import uuid


class IncidentTrigger(BaseModel):
    urn: str
    alert_source: Optional[str] = "Manual API Trigger"


class IncidentUpdate(BaseModel):
    status: str
    severity: Optional[str] = None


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
