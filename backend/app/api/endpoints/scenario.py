import logging
import uuid
import random
from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional

from fastapi import APIRouter, Depends, BackgroundTasks, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db, get_session_local
from app.models.incident import Incident
from app.models.approval import Approval
from app.models.audit import AuditLog
from app.models.user import User
from app.models.organization import Organization
from app.core.auth import AuthService, AuditService
from app.core.errors import get_request_id

logger = logging.getLogger("prism.scenario")
router = APIRouter()

# ── Realistic Enterprise Schema Drift Scenario ──────────────────────────────

SCENARIO_DESCRIPTION = {
    "title": "Production Schema Drift — `db.public.orders`",
    "summary": "A breaking schema change was detected in the `db.public.orders` table. "
               "The `amount` column type shifted from NUMBER(10,2) to VARCHAR(50), "
               "causing the ETL pipeline `billing_daily_aggregator` to fail with type-cast errors. "
               "PRISM's Observer Agent detected the anomaly at the schema metadata level before "
               "the pipeline fully crashed.",
}

# Realistic timeline of agent actions
SCENARIO_AGENT_ACTIONS = [
    {
        "agent": "DataHub Observer",
        "action": "schema_change_detected",
        "summary": "Detected type change on `db.public.orders.amount`: NUMBER(10,2) → VARCHAR(50)",
        "detail": "Observer agent polled DataHub schemaMetadata for URN:li:dataset:snowflake:db.public.orders and detected field type mutation on `amount` column. Previous type was NUMBER(10,2), current type is VARCHAR(50). Confidence: 98.7%",
        "duration_ms": 340,
        "severity": "warning",
    },
    {
        "agent": "Dependency Analyzer",
        "action": "downstream_impact_mapped",
        "summary": "Identified 4 downstream assets affected by schema drift",
        "detail": "Traced lineage graph upstream→downstream from `orders` through 3 hops. Found: `db.analytics.daily_sales_fact` (ETL), `executive_rev_dashboard` (Looker), `revenue_forecast_model` (ML), `customer_ltv_predictor` (ML).",
        "duration_ms": 890,
        "severity": "critical",
    },
    {
        "agent": "Impact Predictor",
        "action": "business_impact_estimated",
        "summary": "Estimated $24,500/min revenue impact if pipeline remains broken",
        "detail": "Cross-referenced DataHub ownership with Cost Center metadata. Billing pipeline processes avg $24,500/min in transaction revenue. Projected 47min to full cascading failure across 4 downstream systems.",
        "duration_ms": 620,
        "severity": "critical",
    },
    {
        "agent": "Root Cause Investigator",
        "action": "root_cause_identified",
        "summary": "Identified root cause: Unvalidated schema migration from `orders_api` deploy",
        "detail": "Investigated DataHub assertions and found the `amount` column type change correlates with deployment `orders_api@v2.14.3` (deployed 12min ago by `deploy-bot`). The migration script altered the column type without updating downstream ETL mappings.",
        "duration_ms": 1500,
        "severity": "high",
    },
    {
        "agent": "Repair Planner",
        "action": "remediation_plans_generated",
        "summary": "Generated 3 remediation plans with risk scoring",
        "detail": "Plan A (Low Risk): Revert `orders_api` deployment → rollback schema to NUMBER(10,2). Plan B (Medium Risk): Update ETL to CAST VARCHAR→NUMBER in pipeline. Plan C (High Risk): Hot-patch downstream models with type coercion.",
        "duration_ms": 2100,
        "severity": "info",
    },
    {
        "agent": "Governance Guardian",
        "action": "compliance_check_passed",
        "summary": "Audit trail written, compliance check passed — SOX relevant asset flagged",
        "detail": "Verified DataHub governance tags on `orders` table: SOX=TRUE, PII=TRUE (customer_id). Compliance policy requires technical owner approval for any schema mutation on SOX-tagged assets. Owner: `tejas_p` notified via Slack.",
        "duration_ms": 450,
        "severity": "info",
    },
    {
        "agent": "Cost Analyzer",
        "action": "cost_impact_calculated",
        "summary": "Estimated $18,200 saved by automated rollback vs. manual intervention",
        "detail": "Calculated: Manual resolution avg 43min × $24,500/min = $17,583 potential loss. Automated rollback estimated 4min → $1,633 cost. Net savings: $15,950 per incident. Annualized (12 similar incidents/year): $191,400.",
        "duration_ms": 380,
        "severity": "info",
    },
    {
        "agent": "Executive Governor",
        "action": "repair_recommended",
        "summary": "Recommended Plan A (Rollback) — Risk score: 12/100, Confidence: 94%",
        "detail": "Plan A selected: revert `orders_api@v2.14.3` → restores `amount` to NUMBER(10,2). Risk score 12/100 (LOW). Rollback viability: 100%. Estimated downtime: 3min. Requires approval from technical owner `tejas_p`.",
        "duration_ms": 510,
        "severity": "info",
    },
    {
        "agent": "Safe Execution",
        "action": "approval_requested",
        "summary": "Approval workflow triggered — pending human gatekeeper decision",
        "detail": "Since the target asset `db.public.orders` is SOX-governed with PII data, Safe Execution Agent routed the rollback through human approval gate. Approval request sent to owner `tejas_p` via in-app notification + Slack.",
        "duration_ms": 280,
        "severity": "warning",
    },
]

# Root cause details
ROOT_CAUSES = [
    {
        "issue": "Unvalidated schema migration on `db.public.orders.amount`",
        "confidence": 0.94,
        "reasoning": "Schema metadata in DataHub shows `amount` type changed from NUMBER(10,2) to VARCHAR(50) at 2026-07-14T09:23:00Z. Deployment `orders_api@v2.14.3` correlates within 12 minutes. The migration script `20260714_alter_orders_amount.py` removed the type check guard.",
        "mitigation_ref": "Revert deploy, add pre-migration schema assertion, require approval for SOX-tagged column type changes.",
        "category": "schema_migration",
        "source": "orders_api deploy v2.14.3",
        "detected_at": "2026-07-14T09:24:00Z",
    },
]

# Downstream assets
DOWNSTREAM_IMPACTS = [
    {
        "urn": "urn:li:dataset:(snowflake,db.analytics.daily_sales_fact,PROD)",
        "name": "db.analytics.daily_sales_fact",
        "type": "ETL Pipeline",
        "platform": "snowflake",
        "impact_score": 0.95,
        "status": "failing",
        "relationship_type": "DIRECT_DOWNSTREAM",
        "description": "Daily sales aggregation ETL. Currently failing on type-cast for `amount` field.",
        "owner": "analytics-team",
        "team": "Data Engineering",
    },
    {
        "urn": "urn:li:dataset:(snowflake,db.analytics.executive_rev_dashboard,PROD)",
        "name": "executive_rev_dashboard",
        "type": "Looker Dashboard",
        "platform": "looker",
        "impact_score": 0.88,
        "status": "stale_data",
        "relationship_type": "DOWNSTREAM_REPORT",
        "description": "Executive revenue dashboard updated hourly. Data is 3h stale due to pipeline failure.",
        "owner": "ceo-office",
        "team": "Executive",
    },
    {
        "urn": "urn:li:mlModel:(mlflow,revenue_forecast_model,PROD)",
        "name": "revenue_forecast_model",
        "type": "ML Model",
        "platform": "mlflow",
        "impact_score": 0.82,
        "status": "degraded",
        "relationship_type": "ML_DOWNSTREAM",
        "description": "Revenue forecast model uses daily_sales_fact as feature input. Feature freshness degraded by 3h.",
        "owner": "ml-platform",
        "team": "Data Science",
    },
    {
        "urn": "urn:li:mlModel:(mlflow,customer_ltv_predictor,PROD)",
        "name": "customer_ltv_predictor",
        "type": "ML Model",
        "platform": "mlflow",
        "impact_score": 0.76,
        "status": "degraded",
        "relationship_type": "ML_DOWNSTREAM",
        "description": "Customer lifetime value model. Training pipeline blocked due to missing transformed features.",
        "owner": "growth-team",
        "team": "Data Science",
    },
]

# Remediation plans
REMEDIATION_PLANS = [
    {
        "id": "plan_a",
        "rank": 1,
        "title": "Safe Rollback — Revert orders_api@v2.14.3",
        "description": "Execute Git revert on commit `a3f9c2e` from `orders-api` repo. This restores the `amount` column to NUMBER(10,2) and immediately unblocks the ETL pipeline.",
        "risk": "low",
        "risk_score": 12,
        "action_type": "git_rollback",
        "estimated_downtime_minutes": 3,
        "rollback_plan": "If revert fails, restore from Snowflake time-travel to T-15min snapshot.",
        "details": {
            "repo": "github.com/prism-data/orders-api",
            "file_path": "migrations/20260714_alter_orders_amount.py",
            "diff": "- # removed type guard\n+ from decimal import Decimal\n+ amount = Column(Numeric(10, 2))",
            "commit_message": "revert: rollback orders.amount to NUMBER(10,2) — schema drift caused pipeline failure",
        },
    },
    {
        "id": "plan_b",
        "rank": 2,
        "title": "ETL Hotfix — Add CAST in billing_daily_aggregator",
        "description": "Modify the ETL pipeline to CAST(amount AS NUMBER(10,2)) during ingestion. Keeps the VARCHAR schema change but adds compatibility layer.",
        "risk": "medium",
        "risk_score": 35,
        "action_type": "pipeline_patch",
        "estimated_downtime_minutes": 15,
        "rollback_plan": "Revert the ETL code change if CAST introduces precision loss.",
        "details": {
            "repo": "github.com/prism-data/data-pipelines",
            "file_path": "pipelines/billing_daily_aggregator.py",
            "diff": "+ import pyspark.sql.functions as F\n+ df = df.withColumn('amount', F.col('amount').cast('decimal(10,2)'))",
            "commit_message": "fix: add type coercion for orders.amount VARCHAR→NUMBER",
        },
    },
    {
        "id": "plan_c",
        "rank": 3,
        "title": "Hot-Patch Downstream Models",
        "description": "Apply type coercion patches across all 4 downstream systems. Highest risk due to number of touch points and potential for inconsistent behavior.",
        "risk": "high",
        "risk_score": 72,
        "action_type": "multi_target_patch",
        "estimated_downtime_minutes": 45,
        "rollback_plan": "Sequential rollback per system — estimated 60min total.",
        "details": {
            "repo": "github.com/prism-data/platform",
            "file_path": "multiple",
            "diff": "Patch across 4 repositories required",
            "commit_message": "fix: add type coercion across downstream consumers",
        },
    },
]

# Risk assessment for the scenario
RISK_ASSESSMENT = {
    "overall_risk_score": 12,
    "overall_risk_level": "LOW",
    "factors": [
        {"name": "Data Loss Risk", "score": 5, "level": "LOW", "description": "No data loss — column type change is reversible"},
        {"name": "Business Impact", "score": 25, "level": "HIGH", "description": "$24,500/min revenue at risk"},
        {"name": "Compliance Risk", "score": 8, "level": "LOW", "description": "SOX-governed asset, but no regulatory violation yet"},
        {"name": "Recovery Complexity", "score": 10, "level": "LOW", "description": "Single-commit revert with 100% rollback viability"},
        {"name": "Downstream Blast Radius", "score": 18, "level": "MEDIUM", "description": "4 downstream assets affected"},
    ],
    "policy_violations": [],
    "compliance_status": "PASSED",
}


@router.post("/seed-scenario")
def seed_scenario(db: Session = Depends(get_db)):
    """Seeds a realistic enterprise scenario for the demo."""

    # Create or find incident
    existing = db.query(Incident).filter(
        Incident.urn == "urn:li:dataset:(snowflake,db.public.orders,PROD)"
    ).first()
    if existing:
        return {"status": "exists", "incident_id": str(existing.id), "message": "Scenario already seeded"}

    incident = Incident(
        urn="urn:li:dataset:(snowflake,db.public.orders,PROD)",
        status="pending_approval",
        severity="critical",
        alert_source="DataHub Observer Agent",
        description=SCENARIO_DESCRIPTION["summary"],
        anomalies=[{
            "type": "schema_drift",
            "field": "amount",
            "previous_type": "NUMBER(10,2)",
            "current_type": "VARCHAR(50)",
            "detected_at": datetime.now(timezone.utc).isoformat(),
            "confidence": 0.987,
        }],
        downstream_impact=DOWNSTREAM_IMPACTS,
        failure_prediction={
            "failure_probability": 0.94,
            "estimated_impact_depth": 4,
            "time_horizon": "47 minutes to cascading failure",
            "trigger_pipeline": "billing_daily_aggregator",
            "narrative": "Schema drift on orders.amount will cascade through 4 downstream systems within 47 minutes. First failure: billing_daily_aggregator ETL (9min). Then: daily_sales_fact (18min). Then: executive_rev_dashboard (35min). Finally: ML models (47min).",
            "revenue_impact_per_minute": 24500,
            "total_estimated_impact": 1200500,
        },
        root_causes=ROOT_CAUSES,
        repair_plan=REMEDIATION_PLANS[0],
        execution_results={
            "status": "pending_approval",
            "selected_plan": "plan_a",
            "recommended_by": "Executive Governor Agent",
            "approved": False,
            "approval_id": None,
            "executed_at": None,
        },
    )
    db.add(incident)
    db.flush()

    # Create approval request
    approval = Approval(
        incident_id=incident.id,
        agent_name="Safe Execution Agent",
        action_type="schema_rollback",
        details={
            "plan_id": "plan_a",
            "plan_title": "Safe Rollback — Revert orders_api@v2.14.3",
            "risk_score": 12,
            "estimated_downtime": "3 minutes",
        },
        status="pending",
        requested_at=datetime.now(timezone.utc),
    )
    db.add(approval)

    # Create audit trail for each agent action with chain hashing
    prev_hash = "0" * 64
    for i, action in enumerate(SCENARIO_AGENT_ACTIONS):
        audit_details = {
            "agent": action["agent"],
            "summary": action["summary"],
            "detail": action["detail"],
            "duration_ms": action["duration_ms"],
            "severity": action["severity"],
            "step": i + 1,
            "total_steps": len(SCENARIO_AGENT_ACTIONS),
        }
        current_hash = AuditLog.calculate_hash(prev_hash, str(incident.id), action["action"], f"agent:{action['agent']}", audit_details)
        audit = AuditLog(
            incident_id=incident.id,
            action_taken=action["action"],
            actor=f"agent:{action['agent']}",
            details=audit_details,
            previous_hash=prev_hash,
            current_hash=current_hash,
            created_at=datetime.now(timezone.utc) - timedelta(milliseconds=(len(SCENARIO_AGENT_ACTIONS) - i) * 500),
        )
        db.add(audit)
        prev_hash = current_hash

    db.commit()
    db.refresh(incident)

    logger.info("Scenario seeded: incident_id=%s", incident.id)

    return {
        "status": "created",
        "incident_id": str(incident.id),
        "approval_id": str(approval.id),
        "summary": SCENARIO_DESCRIPTION,
        "scenario": {
            "agents": [a["agent"] for a in SCENARIO_AGENT_ACTIONS],
            "total_agent_actions": len(SCENARIO_AGENT_ACTIONS),
            "downstream_assets": len(DOWNSTREAM_IMPACTS),
            "remediation_plans": len(REMEDIATION_PLANS),
        },
    }


@router.get("/scenario-status")
def scenario_status(db: Session = Depends(get_db)):
    """Returns the current scenario incident with full detail."""
    incident = db.query(Incident).filter(
        Incident.urn == "urn:li:dataset:(snowflake,db.public.orders,PROD)"
    ).order_by(Incident.created_at.desc()).first()

    if not incident:
        return {"status": "not_seeded"}

    approvals = db.query(Approval).filter(Approval.incident_id == incident.id).order_by(Approval.requested_at.desc()).all()
    audits = db.query(AuditLog).filter(AuditLog.incident_id == incident.id).order_by(AuditLog.created_at.asc()).all()

    return {
        "status": "loaded",
        "incident": incident.to_dict(),
        "approvals": [a.to_dict() for a in approvals],
        "agent_actions": [a.to_dict() for a in audits],
        "remediation_plans": REMEDIATION_PLANS,
        "risk_assessment": RISK_ASSESSMENT,
        "scenario": SCENARIO_DESCRIPTION,
    }


@router.post("/approve-scenario/{incident_id}")
def approve_scenario(incident_id: str, db: Session = Depends(get_db)):
    """Simulates approving the scenario — executes the rollback and writes outcomes."""
    from app.models.webhook import EventLog

    incident = db.query(Incident).filter(Incident.id == uuid.UUID(incident_id)).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    approval = db.query(Approval).filter(
        Approval.incident_id == incident.id,
        Approval.status == "pending"
    ).first()

    if approval:
        approval.status = "approved"
        approval.decided_by = "tejas_p (Technical Owner)"
        approval.decided_at = datetime.now(timezone.utc)
        approval.comments = "Approved — safe rollback within SLA"

    # Execute the rollback
    incident.status = "success"
    incident.execution_results = {
        "status": "success",
        "selected_plan": "plan_a",
        "action_taken": "git_rollback",
        "commit_hash": "a3f9c2e1b4d7f890",
        "repo": "github.com/prism-data/orders-api",
        "executed_at": datetime.now(timezone.utc).isoformat(),
        "verified": True,
        "verification_method": "DataHub schema assertion — `amount` type restored to NUMBER(10,2)",
        "downtime_seconds": 180,
        "revenue_saved": 24500 * (43 - 3.1) / 60,  # $24,500/min revenue impact × 39.9 min saved
    }

    # Write outcome to DataHub (mock)
    outcome_event = EventLog(
        organization_id=None,
        event_type="incident.resolved",
        source="prism-backend",
        actor_id="agent:safe_execution",
        action="execute_rollback",
        resource_id=str(incident.id),
        resource_type="incident",
        payload={
            "incident_id": str(incident.id),
            "urn": incident.urn,
            "resolution": "automated_rollback",
            "downtime_seconds": 187,
            "verified": True,
        },
        status="success",
    )
    db.add(outcome_event)

    # Get last audit hash for chaining
    last_audit = db.query(AuditLog).filter(AuditLog.incident_id == incident.id).order_by(AuditLog.created_at.desc()).first()
    prev_hash = last_audit.current_hash if last_audit else "0" * 64

    # Verification audit
    verif_details = {
        "agent": "Safe Execution Agent",
        "summary": "Repair verified — schema assertion passed, pipeline resuming",
        "detail": "Verified via DataHub schemaMetadata: `amount` field type restored to NUMBER(10,2). ETL pipeline `billing_daily_aggregator` resumed successfully. All 4 downstream systems recovering. Knowledge written to Enterprise Memory.",
        "duration_ms": 420,
        "severity": "success",
        "step": len(SCENARIO_AGENT_ACTIONS) + 1,
        "total_steps": len(SCENARIO_AGENT_ACTIONS) + 2,
    }
    verif_hash = AuditLog.calculate_hash(prev_hash, str(incident.id), "repair_verified", "agent:safe_execution", verif_details)
    verification_audit = AuditLog(
        incident_id=incident.id,
        action_taken="repair_verified",
        actor="agent:safe_execution",
        details=verif_details,
        previous_hash=prev_hash,
        current_hash=verif_hash,
        created_at=datetime.now(timezone.utc),
    )
    db.add(verification_audit)

    # Memory note audit
    mem_details = {
        "agent": "Organizational Memory Agent",
        "summary": "Learning written to Enterprise Memory. Schema drift pattern recorded for future prevention.",
        "detail": "Incident stored as knowledge graph entry. Schema drift pattern: `orders.amount NUMBER→VARCHAR`. Prevention: add pre-migration schema assertion check in CI/CD pipeline for SOX-tagged assets. Tagged: `schema_drift`, `orders`, `sox`, `rollback_success`.",
        "duration_ms": 310,
        "severity": "success",
        "step": len(SCENARIO_AGENT_ACTIONS) + 2,
        "total_steps": len(SCENARIO_AGENT_ACTIONS) + 2,
    }
    mem_hash = AuditLog.calculate_hash(verif_hash, str(incident.id), "organizational_memory_written", "agent:memory", mem_details)
    memory_audit = AuditLog(
        incident_id=incident.id,
        action_taken="organizational_memory_written",
        actor="agent:memory",
        details=mem_details,
        previous_hash=verif_hash,
        current_hash=mem_hash,
        created_at=datetime.now(timezone.utc),
    )
    db.add(memory_audit)

    db.commit()

    return {
        "status": "resolved",
        "incident_id": str(incident.id),
        "execution_results": incident.execution_results,
        "message": "Scenario approved and resolved. Rollback executed successfully. Organizational memory updated.",
    }
