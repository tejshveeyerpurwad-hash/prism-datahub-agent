from pydantic import BaseModel
from typing import Dict, Any, Optional
from datetime import datetime

class ApprovalAction(BaseModel):
    status: str # 'approved' or 'rejected'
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

    class Config:
        from_attributes = True
