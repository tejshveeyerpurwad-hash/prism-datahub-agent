import datetime
import uuid
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db, get_session_local
from app.models.approval import Approval
from app.models.incident import Incident
from app.schemas.approval import ApprovalAction, ApprovalResponse
from app.agents.graph import prism_graph

router = APIRouter()

async def resume_agent_pipeline(incident_id: str, decided_by: str, comments: str):
    """Resumes the LangGraph execution flow after approval validation."""
    db = get_session_local()
    try:
        incident = db.query(Incident).filter(Incident.id == uuid.UUID(incident_id)).first()
        if not incident:
            print(f"Error resuming pipeline: Incident {incident_id} not found.")
            return

        # Reconstruct the last state, setting status to APPROVED to bypass the gatekeeper checks
        resumed_state = {
            "incident_id": str(incident.id),
            "alert_source": incident.alert_source,
            "target_urn": incident.urn,
            "anomalies": incident.anomalies or [],
            "downstream_impact": incident.downstream_impact or [],
            "risk_level": incident.severity.upper(),
            "failure_prediction": incident.failure_prediction or {},
            "root_causes": incident.root_causes or [],
            "repair_plan": incident.repair_plan or {},
            "risk_assessment": {},
            "approval_id": None,
            "execution_status": "APPROVED", # Override status to allow execution
            "execution_results": {},
            "memory_notes": []
        }
        
        # Re-invoke graph
        final_state = await prism_graph.ainvoke(resumed_state)
        
        # Save results back to db
        incident.status = final_state.get("execution_status", "resolved").lower()
        incident.severity = final_state.get("risk_level", "low").lower()
        incident.execution_results = final_state.get("execution_results")
        db.commit()
    except Exception as e:
        print(f"Error resuming agent pipeline: {e}")
    finally:
        db.close()

@router.get("/", response_model=List[ApprovalResponse])
def get_approvals(db: Session = Depends(get_db)):
    """Lists all active and resolved manual approval tasks."""
    return db.query(Approval).order_by(Approval.requested_at.desc()).all()

@router.post("/{id}/action", response_model=ApprovalResponse)
def decide_approval(
    id: str, 
    payload: ApprovalAction, 
    background_tasks: BackgroundTasks, 
    db: Session = Depends(get_db)
):
    """Processes approvals/rejections and triggers background resumption."""
    approval = db.query(Approval).filter(Approval.id == id).first()
    if not approval:
        raise HTTPException(status_code=404, detail="Approval task not found")
        
    if approval.status != "pending":
        raise HTTPException(status_code=400, detail="Approval task has already been processed")
        
    approval.status = payload.status
    approval.comments = payload.comments
    approval.decided_by = payload.decided_by
    approval.decided_at = datetime.datetime.now(datetime.timezone.utc)
    
    # Also update the parent incident status
    incident = db.query(Incident).filter(Incident.id == approval.incident_id).first()
    if incident:
        if payload.status == "approved":
            incident.status = "executing"
        else:
            incident.status = "rejected"
            
    db.commit()
    db.refresh(approval)
    
    # Resume agent execution asynchronously if approved
    if payload.status == "approved":
        background_tasks.add_task(
            resume_agent_pipeline,
            incident_id=str(approval.incident_id),
            decided_by=payload.decided_by,
            comments=payload.comments or ""
        )
        
    return approval
