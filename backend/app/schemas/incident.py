from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from datetime import datetime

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
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
        json_encoders = {
            datetime: lambda dt: dt.isoformat()
        }
        populate_by_name = True
