from pydantic import BaseModel
from typing import Dict, Any, Optional
from datetime import datetime

class AuditLogResponse(BaseModel):
    id: str
    incident_id: Optional[str] = None
    action_taken: str
    actor: str
    details: Dict[str, Any]
    previous_hash: Optional[str] = None
    current_hash: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
