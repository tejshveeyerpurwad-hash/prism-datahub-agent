from pydantic import BaseModel, ConfigDict, field_validator
from typing import Dict, Any, Optional
from datetime import datetime
import uuid


class ApprovalAction(BaseModel):
    status: str
    comments: Optional[str] = None
    decided_by: str


class ApprovalResponse(BaseModel):
    id: str
    incident_id: str
    agent_name: str
    action_type: str
    details: Dict[str, Any]
    status: str
    requested_at: Optional[datetime] = None
    decided_at: Optional[datetime] = None
    decided_by: Optional[str] = None
    comments: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

    @field_validator("id", "incident_id", mode="before")
    @classmethod
    def coerce_id(cls, v):
        if isinstance(v, uuid.UUID):
            return str(v)
        return v

    @field_validator("requested_at", "decided_at", mode="before")
    @classmethod
    def coerce_dt(cls, v):
        if isinstance(v, str):
            return datetime.fromisoformat(v.replace("Z", "+00:00"))
        return v
