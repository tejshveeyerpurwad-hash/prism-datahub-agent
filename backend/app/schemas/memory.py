from pydantic import BaseModel, ConfigDict, field_validator
from typing import Dict, Any, Optional
from datetime import datetime
import uuid


class MemoryCreate(BaseModel):
    urn: Optional[str] = None
    topic: str
    content: str
    metadata_fields: Optional[Dict[str, Any]] = None


class MemoryResponse(BaseModel):
    id: str
    urn: Optional[str] = None
    topic: str
    content: str
    metadata_fields: Optional[Dict[str, Any]] = None
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

    @field_validator("id", mode="before")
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
