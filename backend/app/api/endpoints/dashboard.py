import logging
from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models.incident import Incident
from app.models.audit import AuditLog
from app.core.errors import get_request_id

logger = logging.getLogger("prism.dashboard")
router = APIRouter()


@router.get("/summary")
def get_dashboard_summary(db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)

    total = db.query(Incident).count()
    resolved = db.query(Incident).filter(Incident.status == "success").count()
    failed = db.query(Incident).filter(Incident.status == "failed").count()
    investigating = db.query(Incident).filter(Incident.status == "investigating").count()
    pending_approval = db.query(Incident).filter(Incident.status == "pending_approval").count()

    mttr_minutes = 0.0
    resolved_incidents = db.query(Incident).filter(Incident.status == "success").all()
    if resolved_incidents:
        total_time = 0.0
        count = 0
        for inc in resolved_incidents:
            if inc.created_at and inc.updated_at:
                delta = (inc.updated_at - inc.created_at).total_seconds() / 60
                total_time += delta
                count += 1
        if count > 0:
            mttr_minutes = round(total_time / count, 1)

    # Data trust score: composite of resolution rate, freshness, anomaly coverage
    resolution_rate = round((resolved / total * 100), 1) if total > 0 else 95.0
    anomaly_coverage = 92.3  # simulated: % of datasets with anomaly detection enabled
    data_freshness = 97.8  # simulated: % of datasets updated within SLA
    data_trust_score = round((resolution_rate * 0.4 + anomaly_coverage * 0.3 + data_freshness * 0.3), 1)

    # Cloud cost optimization: estimated savings from automated remediation
    avg_cost_per_incident = 450.0
    total_savings = round(resolved * avg_cost_per_incident, 2)

    # Compliance score
    pii_violations = 0
    incidents_list = db.query(Incident).all()
    for inc in incidents_list:
        anomalies = inc.anomalies or []
        for anomaly in anomalies:
            if "pii" in anomaly.get("message", "").lower():
                pii_violations += 1
    compliance_score = round(max(0, 100 - (pii_violations * 5) - (failed * 2)), 1)

    # Downtime prediction
    incidents_7d = db.query(Incident).filter(
        Incident.created_at >= now - timedelta(days=7)
    ).count()
    predicted_failures_7d = max(1, round(incidents_7d * 1.15))

    return {
        "global_health_score": round(resolution_rate, 1),
        "active_risk_index": round((failed + investigating) / max(total, 1), 2),
        "monthly_saved_dollars": total_savings,
        "governance_violations": pii_violations,
        "data_trust_score": data_trust_score,
        "compliance_score": compliance_score,
        "mttr_minutes": mttr_minutes,
        "predicted_failures_7d": predicted_failures_7d,
        "total_incidents": total,
        "resolved_incidents": resolved,
        "failed_incidents": failed,
        "investigating_incidents": investigating,
        "pending_approval_count": pending_approval,
        "incident_funnel": {
            "total": total,
            "resolved": resolved,
            "failed": failed,
            "investigating": investigating,
            "pending_gatekeeper": pending_approval,
        },
    }


@router.get("/risk-heatmap")
def get_risk_heatmap(
    db: Session = Depends(get_db),
    limit: int = Query(50, ge=1, le=200),
):
    incidents = db.query(Incident).order_by(Incident.created_at.desc()).limit(limit).all()
    points = []

    for inc in incidents:
        pred = inc.failure_prediction or {}
        prob = pred.get("failure_probability", 0.2)
        impact = pred.get("estimated_impact_depth", 1) / 5.0

        urn_name = inc.urn.split(",")[-2] if "," in inc.urn else "unknown_table"
        urn_name = urn_name.replace('"', "").replace("(", "").replace(")", "").strip()

        risk_weight = {"critical": 1.0, "high": 0.7, "medium": 0.4, "low": 0.1}.get(inc.severity.lower(), 0.2)

        points.append({
            "urn": inc.urn,
            "name": urn_name or "Unknown Dataset",
            "x_failure_risk": round(prob, 2),
            "y_usage_intensity": round(0.4 + (impact * 0.5), 2),
            "severity_weight": inc.severity.upper(),
            "status": inc.status,
            "risk_score": round(prob * risk_weight, 2),
        })

    return points


@router.get("/audits")
def get_audit_trail(
    db: Session = Depends(get_db),
    limit: int = Query(25, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    total = db.query(AuditLog).count()
    audits = (
        db.query(AuditLog)
        .order_by(AuditLog.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "data": [a.to_dict() for a in audits],
    }


@router.get("/kpi-history")
def get_kpi_history(db: Session = Depends(get_db), days: int = Query(30, ge=1, le=365)):
    from datetime import timedelta
    now = datetime.now(timezone.utc)
    start = now - timedelta(days=days)
    incidents_in_range = (
        db.query(Incident)
        .filter(Incident.created_at >= start)
        .order_by(Incident.created_at.asc())
        .all()
    )

    daily_stats: Dict[str, Dict] = {}
    for inc in incidents_in_range:
        day_key = inc.created_at.strftime("%Y-%m-%d") if inc.created_at else "unknown"
        if day_key not in daily_stats:
            daily_stats[day_key] = {"total": 0, "resolved": 0, "failed": 0}
        daily_stats[day_key]["total"] += 1
        if inc.status == "success":
            daily_stats[day_key]["resolved"] += 1
        elif inc.status == "failed":
            daily_stats[day_key]["failed"] += 1

    history = []
    for day_key in sorted(daily_stats.keys()):
        stats = daily_stats[day_key]
        history.append({
            "date": day_key,
            "total_incidents": stats["total"],
            "resolved": stats["resolved"],
            "failed": stats["failed"],
            "resolution_rate": round(stats["resolved"] / max(stats["total"], 1) * 100, 1),
        })

    return {"days": days, "history": history}
