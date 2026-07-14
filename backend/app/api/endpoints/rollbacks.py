from fastapi import APIRouter, Depends, HTTPException, Request, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel

from app.database import get_db
from app.models.webhook import Rollback, VersionHistory
from app.models.incident import Incident
from app.core.auth import AuditService

router = APIRouter()


class RollbackResponse(BaseModel):
    id: str
    incident_id: str
    action_type: str
    target_urn: str
    previous_state: dict
    rollback_payload: Optional[dict] = None
    status: str
    reason: Optional[str] = None
    triggered_by: Optional[str] = None
    executed_at: Optional[str] = None
    created_at: Optional[str] = None


@router.get("/", response_model=List[RollbackResponse])
def list_rollbacks(
    db: Session = Depends(get_db),
    limit: int = Query(50),
    offset: int = Query(0),
    status: Optional[str] = Query(None),
):
    query = db.query(Rollback).order_by(Rollback.created_at.desc())
    if status:
        query = query.filter(Rollback.status == status)
    rollbacks = query.offset(offset).limit(limit).all()
    return [r.to_dict() for r in rollbacks]


@router.get("/{rollback_id}", response_model=RollbackResponse)
def get_rollback(rollback_id: str, db: Session = Depends(get_db)):
    r = db.query(Rollback).filter(Rollback.id == rollback_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Rollback not found")
    return r.to_dict()


@router.post("/{rollback_id}/execute", response_model=RollbackResponse)
async def execute_rollback(rollback_id: str, db: Session = Depends(get_db)):
    rollback = db.query(Rollback).filter(Rollback.id == rollback_id).first()
    if not rollback:
        raise HTTPException(status_code=404, detail="Rollback not found")
    if rollback.status != "pending":
        raise HTTPException(status_code=400, detail=f"Rollback is already {rollback.status}")

    prev_state = rollback.previous_state or {}
    action = prev_state.get("action", "")
    details = prev_state.get("details", {})
    exec_results = {}

    try:
        if action == "git_pr":
            exec_results = {"rollback_action": "reverted_pr", "pr_url": details.get("pr_url", "N/A")}
        elif action == "schema_migration":
            exec_results = {"rollback_action": "reverted_sql", "sql": details.get("rollback_plan", "N/A")}
        else:
            exec_results = {"rollback_action": "generic_retry"}

        rollback.status = "completed"
        rollback.executed_at = __import__("datetime").datetime.now(__import__("zoneinfo").ZoneInfo("UTC"))
        rollback.rollback_payload = exec_results

        AuditService.log_event(
            event_type="rollback.executed",
            action="rollback_execute",
            resource_id=rollback_id,
            resource_type="rollback",
            payload=exec_results,
        )
    except Exception as e:
        rollback.status = "failed"
        rollback.reason = str(e)

    db.commit()
    db.refresh(rollback)
    return rollback.to_dict()


@router.get("/versions")
def list_versions(
    db: Session = Depends(get_db),
    entity_type: Optional[str] = Query(None),
    entity_id: Optional[str] = Query(None),
    limit: int = Query(50),
):
    query = db.query(VersionHistory).order_by(VersionHistory.created_at.desc())
    if entity_type:
        query = query.filter(VersionHistory.entity_type == entity_type)
    if entity_id:
        query = query.filter(VersionHistory.entity_id == entity_id)
    versions = query.limit(limit).all()
    return [v.to_dict() for v in versions]


@router.get("/versions/{version_id}")
def get_version(version_id: str, db: Session = Depends(get_db)):
    version = db.query(VersionHistory).filter(VersionHistory.id == version_id).first()
    if not version:
        raise HTTPException(status_code=404, detail="Version not found")
    return version.to_dict()
