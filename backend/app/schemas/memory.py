from pydantic import BaseModel, ConfigDict, field_validator
from typing import Dict, Any, Optional
from datetime import datetime
import uuid


class MemoryCreate(BaseModel):
    urn: Optional[str] = None
    topic: str
    content: str
    metadata_fields: Optional[Dict[str, Any]] = None

    @field_validator("topic")
    @classmethod
    def validate_topic(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 2:
            raise ValueError("Topic must be at least 2 characters")
        if len(v) > 256:
            raise ValueError("Topic too long (max 256 characters)")
        return v

    @field_validator("content")
    @classmethod
    def validate_content(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 2:
            raise ValueError("Content must be at least 2 characters")
        if len(v) > 10000:
            raise ValueError("Content too long (max 10000 characters)")
        return v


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
