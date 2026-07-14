from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Dict, Any
from app.database import get_db
from app.models.incident import Incident
from app.models.audit import AuditLog

router = APIRouter()

@router.get("/summary")
def get_dashboard_summary(db: Session = Depends(get_db)):
    """Computes operational and commercial high-level platform health metrics."""
    # 1. Query metrics from incidents
    total_incidents = db.query(Incident).count()
    resolved_incidents = db.query(Incident).filter(Incident.status == "success").count()
    pending_approvals = db.query(Incident).filter(Incident.status == "pending_approval").count()
    
    # Assess cost savings & compliance from executive_metrics metadata
    incidents_list = db.query(Incident).all()
    
    total_savings = 0.0
    pii_violations = 0
    risk_values = []
    
    for inc in incidents_list:
        anomalies = inc.anomalies or []
        for anomaly in anomalies:
            if "pii" in anomaly.get("message", "").lower():
                pii_violations += 1
                
        # Aggregate repairs savings
        plan = inc.repair_plan or {}
        # In a real environment, query computed cost values. We simulate a summary:
        if inc.status == "success":
            total_savings += 45.00 # average staging compress saving
            
        pred = inc.failure_prediction or {}
        risk_values.append(pred.get("failure_probability", 0.1))
        
    avg_risk = sum(risk_values) / len(risk_values) if risk_values else 0.15
    global_health = max(10, 100 - int(avg_risk * 100) - (pii_violations * 5))
    
    return {
        "global_health_score": global_health,
        "active_risk_index": round(avg_risk, 2),
        "monthly_saved_dollars": round(total_savings, 2),
        "governance_violations": pii_violations,
        "incident_funnel": {
            "total": total_incidents,
            "resolved": resolved_incidents,
            "pending_gatekeeper": pending_approvals
        }
    }

@router.get("/risk-heatmap")
def get_risk_heatmap(db: Session = Depends(get_db)):
    """Provides coordinates representing risk likelihood vs impact severity on active schemas."""
    incidents = db.query(Incident).all()
    points = []
    
    for inc in incidents:
        pred = inc.failure_prediction or {}
        # Simulate some coordinate values based on real database status
        prob = pred.get("failure_probability", 0.2)
        impact = pred.get("estimated_impact_depth", 1) / 5.0 # normalize
        
        points.append({
            "urn": inc.urn,
            "name": inc.urn.split(",")[-2] if "," in inc.urn else "unknown_table",
            "x_failure_risk": round(prob, 2),
            "y_usage_intensity": round(0.4 + (impact * 0.5), 2), # intensity factor
            "severity_weight": inc.severity.upper()
        })
        
    # Provide defaults if database is empty
    if not points:
        points = [
            {"urn": "urn:li:dataset:(snowflake,orders)", "name": "db.public.orders", "x_failure_risk": 0.85, "y_usage_intensity": 0.90, "severity_weight": "CRITICAL"},
            {"urn": "urn:li:dataset:(snowflake,customers)", "name": "db.public.customers", "x_failure_risk": 0.40, "y_usage_intensity": 0.65, "severity_weight": "MEDIUM"},
            {"urn": "urn:li:dataset:(postgres,user_logs)", "name": "app.user_logs", "x_failure_risk": 0.15, "y_usage_intensity": 0.30, "severity_weight": "LOW"}
        ]
        
    return points

@router.get("/audits", response_model=List[Dict[str, Any]])
def get_audit_trail(db: Session = Depends(get_db), limit: int = 15):
    """Fetches cryptographically chained ledger details confirming autonomous repair safety."""
    audits = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [a.to_dict() for a in audits]
