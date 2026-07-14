import asyncio
import uuid
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db, get_session_local
from app.models.incident import Incident
from app.schemas.incident import IncidentTrigger, IncidentResponse, IncidentUpdate
from app.agents.graph import prism_graph

router = APIRouter()

async def run_prism_agent_pipeline(incident_id: str, urn: str, alert_source: str):
    """Asynchronously coordinates the LangGraph state transitions and stores agent findings."""
    db = get_session_local()
    try:
        initial_state = {
            "incident_id": incident_id,
            "alert_source": alert_source,
            "target_urn": urn,
            "anomalies": [],
            "downstream_impact": [],
            "risk_level": "LOW",
            "failure_prediction": {},
            "root_causes": [],
            "repair_plan": None,
            "risk_assessment": {},
            "approval_id": None,
            "execution_status": "PENDING",
            "execution_results": {},
            "memory_notes": []
        }
        
        # Invoke LangGraph orchestrator
        final_state = await prism_graph.ainvoke(initial_state)
        
        # Update incident record in database using UUID
        incident = db.query(Incident).filter(Incident.id == uuid.UUID(incident_id)).first()
        if incident:
            incident.status = final_state.get("execution_status", "resolved").lower()
            incident.severity = final_state.get("risk_level", "low").lower()
            incident.anomalies = final_state.get("anomalies")
            incident.downstream_impact = final_state.get("downstream_impact")
            incident.failure_prediction = final_state.get("failure_prediction")
            incident.root_causes = final_state.get("root_causes")
            incident.repair_plan = final_state.get("repair_plan")
            incident.execution_results = final_state.get("execution_results")
            db.commit()
    except Exception as e:
        print(f"Error executing agent pipeline for incident {incident_id}: {e}")
        incident = db.query(Incident).filter(Incident.id == uuid.UUID(incident_id)).first()
        if incident:
            incident.status = "failed"
            db.commit()
    finally:
        db.close()

@router.get("/", response_model=List[IncidentResponse])
def get_incidents(db: Session = Depends(get_db)):
    """Fetches all platform incident cases ordered by creation timestamp."""
    incidents = db.query(Incident).order_by(Incident.created_at.desc()).all()
    return incidents

@router.get("/{id}", response_model=IncidentResponse)
def get_incident(id: str, db: Session = Depends(get_db)):
    """Fetches full specifications for a designated incident URN."""
    incident = db.query(Incident).filter(Incident.id == id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    return incident

@router.post("/trigger", response_model=IncidentResponse)
def trigger_incident(payload: IncidentTrigger, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """Manually commands observer scanning and kicks off agent workflows."""
    incident = Incident(
        urn=payload.urn,
        status="investigating",
        severity="low",
        alert_source=payload.alert_source or "Manual API Trigger",
        description=f"Autonomous diagnostic verification triggered for asset: {payload.urn}."
    )
    db.add(incident)
    db.commit()
    db.refresh(incident)
    
    # Delegate graph execution to background tasks
    background_tasks.add_task(
        run_prism_agent_pipeline, 
        incident_id=str(incident.id), 
        urn=incident.urn, 
        alert_source=incident.alert_source
    )
    
    return incident
