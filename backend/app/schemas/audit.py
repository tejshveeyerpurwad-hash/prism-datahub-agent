from pydantic import BaseModel, ConfigDict, field_validator
from typing import Dict, Any, Optional
from datetime import datetime
import uuid


class AuditLogResponse(BaseModel):
    id: str
    incident_id: Optional[str] = None
    action_taken: str
    actor: str
    details: Dict[str, Any]
    previous_hash: Optional[str] = None
    current_hash: str
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

    @field_validator("id", "incident_id", mode="before")
    @classmethod
    def coerce_id(cls, v):
        if isinstance(v, uuid.UUID):
            return str(v)
        return v

    @field_validator("created_at", mode="before")
    @classmethod
    def coerce_dt(cls, v):
        if isinstance(v, str):
            return datetime.fromisoformat(v.replace("Z", "+00:00"))
        return v
