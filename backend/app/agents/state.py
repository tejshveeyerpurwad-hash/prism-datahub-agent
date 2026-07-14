from typing import TypedDict, List, Dict, Any, Optional

class PrismState(TypedDict):
    """
    Represents the complete shared state passed between agent nodes in the PRISM LangGraph workflow.
    """
    incident_id: Optional[str]
    alert_source: str                 # e.g., "DataHub Assertion", "Airflow Webhook"
    target_urn: str                   # The target URN (dataset, pipeline, model)
    anomalies: List[Dict[str, Any]]   # Detected pipeline errors, schema shifts, or data drift
    downstream_impact: List[Dict[str, Any]] # Derived downstream assets and downstream impact weights
    risk_level: str                   # Calculated overall threat level: "LOW", "MEDIUM", "HIGH", "CRITICAL"
    failure_prediction: Dict[str, Any] # Forecasted failures, confidence scores, and time horizons
    root_causes: List[Dict[str, Any]] # Inferred root causes (e.g. source table schema drift)
    repair_plan: Optional[Dict[str, Any]] # Suggested SQL statements, Git code patches, or configuration overrides
    risk_assessment: Dict[str, Any]   # Risk check status, policy validation flags
    approval_id: Optional[str]        # References database human approval request if execution is blocked
    execution_status: str             # "PENDING", "APPROVED", "REJECTED", "EXECUTING", "SUCCESS", "FAILED"
    execution_results: Dict[str, Any] # Log snippets, generated Git Pull Request link, commit hash, verification status
    memory_notes: List[str]           # Post-incident observations ready to be indexed
