import asyncio
import uuid
import logging
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, Query
from pydantic import BaseModel, field_validator
from sqlalchemy.orm import Session

from app.database import get_db, get_session_local
from app.models.incident import Incident
from app.schemas.incident import IncidentTrigger, IncidentResponse, IncidentUpdate
from app.agents.graph import prism_graph
from app.core.errors import NotFoundError, ValidationError, get_request_id

logger = logging.getLogger("prism.incidents")
router = APIRouter()


async def run_prism_agent_pipeline(incident_id: str, urn: str, alert_source: str):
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
            "memory_notes": [],
        }

        final_state = await prism_graph.ainvoke(initial_state)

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
        logger.error("Agent pipeline error for incident %s: %s", incident_id, e)
        incident = db.query(Incident).filter(Incident.id == uuid.UUID(incident_id)).first()
        if incident:
            incident.status = "failed"
            db.commit()
    finally:
        db.close()


@router.get("/")
def get_incidents(
    db: Session = Depends(get_db),
    status: Optional[str] = Query(None, description="Filter by status"),
    severity: Optional[str] = Query(None, description="Filter by severity"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    query = db.query(Incident)
    if status:
        query = query.filter(Incident.status == status)
    if severity:
        query = query.filter(Incident.severity == severity)
    total = query.count()
    incidents = query.order_by(Incident.created_at.desc()).offset(offset).limit(limit).all()
    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "data": incidents,
    }


@router.get("/{id}", response_model=IncidentResponse)
def get_incident(id: str, db: Session = Depends(get_db)):
    try:
        incident_id = uuid.UUID(id)
    except ValueError:
        raise ValidationError(message="Invalid incident ID format.", error_code="INVALID_ID")
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise NotFoundError(
            message=f"Incident {id[:8]}... not found. It may have been deleted or the ID is incorrect.",
            error_code="INCIDENT_NOT_FOUND",
            details={"incident_id": id},
        )
    return incident


@router.post("/trigger", response_model=IncidentResponse)
def trigger_incident(payload: IncidentTrigger, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    if not payload.urn or not payload.urn.startswith("urn:li:"):
        raise ValidationError(
            message="Invalid DataHub URN format. Must start with 'urn:li:'.",
            error_code="INVALID_URN",
            details={"provided_urn": payload.urn},
        )

    incident = Incident(
        urn=payload.urn,
        status="investigating",
        severity="low",
        alert_source=payload.alert_source or "Manual API Trigger",
        description=f"Autonomous diagnostic triggered for asset: {payload.urn}.",
    )
    db.add(incident)
    db.commit()
    db.refresh(incident)

    background_tasks.add_task(
        run_prism_agent_pipeline,
        incident_id=str(incident.id),
        urn=incident.urn,
        alert_source=incident.alert_source,
    )

    return incident
