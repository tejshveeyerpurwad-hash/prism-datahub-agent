from pydantic import BaseModel
from typing import Dict, Any, Optional
from datetime import datetime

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

    class Config:
        from_attributes = True
        populate_by_name = True
