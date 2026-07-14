import datetime
import uuid
import logging
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, Query
from sqlalchemy.orm import Session

from app.database import get_db, get_session_local
from app.models.approval import Approval
from app.models.incident import Incident
from app.schemas.approval import ApprovalAction, ApprovalResponse
from app.agents.graph import prism_graph
from app.core.errors import NotFoundError, ValidationError, get_request_id

logger = logging.getLogger("prism.approvals")
router = APIRouter()


async def resume_agent_pipeline(incident_id: str, decided_by: str, comments: str):
    db = get_session_local()
    try:
        incident = db.query(Incident).filter(Incident.id == uuid.UUID(incident_id)).first()
        if not incident:
            logger.error("Cannot resume pipeline: Incident %s not found.", incident_id)
            return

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
            "execution_status": "APPROVED",
            "execution_results": {},
            "memory_notes": [],
        }

        final_state = await prism_graph.ainvoke(resumed_state)

        incident.status = final_state.get("execution_status", "resolved").lower()
        incident.severity = final_state.get("risk_level", "low").lower()
        incident.execution_results = final_state.get("execution_results")
        db.commit()
    except Exception as e:
        logger.error("Error resuming agent pipeline: %s", e)
    finally:
        db.close()


@router.get("/")
def get_approvals(
    db: Session = Depends(get_db),
    status: Optional[str] = Query(None, description="Filter by status"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    query = db.query(Approval)
    if status:
        query = query.filter(Approval.status == status)
    total = query.count()
    approvals = query.order_by(Approval.requested_at.desc()).offset(offset).limit(limit).all()
    return {"total": total, "limit": limit, "offset": offset, "data": approvals}


@router.post("/{id}/action", response_model=ApprovalResponse)
def decide_approval(
    id: str,
    payload: ApprovalAction,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    try:
        approval_id = uuid.UUID(id)
    except ValueError:
        raise ValidationError(message="Invalid approval ID format.", error_code="INVALID_ID")

    approval = db.query(Approval).filter(Approval.id == approval_id).first()
    if not approval:
        raise NotFoundError(
            message="Approval request not found.",
            error_code="APPROVAL_NOT_FOUND",
        )

    if approval.status != "pending":
        raise ValidationError(
            message=f"This approval has already been {approval.status}.",
            error_code="APPROVAL_ALREADY_PROCESSED",
            details={"current_status": approval.status},
        )

    approval.status = payload.status
    approval.comments = payload.comments
    approval.decided_by = payload.decided_by
    approval.decided_at = datetime.datetime.now(datetime.timezone.utc)

    incident = db.query(Incident).filter(Incident.id == approval.incident_id).first()
    if incident:
        incident.status = "executing" if payload.status == "approved" else "rejected"

    db.commit()
    db.refresh(approval)

    if payload.status == "approved":
        background_tasks.add_task(
            resume_agent_pipeline,
            incident_id=str(approval.incident_id),
            decided_by=payload.decided_by,
            comments=payload.comments or "",
        )

    return approval
