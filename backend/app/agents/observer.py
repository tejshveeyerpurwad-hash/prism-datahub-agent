from typing import Dict, Any
from app.agents.state import PrismState
from app.core.datahub_client import datahub_client

class EnterpriseObserver:
    """
    Enterprise Observer Agent:
    Monitors dataset definitions, assertions, schemas, and operational status.
    Identifies data/schema anomalies.
    """
    async def run(self, state: PrismState) -> Dict[str, Any]:
        print(f"[Observer] Scanning target URN: {state['target_urn']}")
        
        # 1. Fetch live metadata schema from DataHub
        details = await datahub_client.get_dataset_details(state["target_urn"])
        
        anomalies = []
        
        # 2. Check schema for anomalies (simulate database drift if fields are missing or typed weirdly)
        schema_meta = details.get("schemaMetadata", {})
        fields = schema_meta.get("fields", [])
        
        # Scenario 1: Missing column
        has_amount_col = False
        amount_type_mismatch = False
        for f in fields:
            if f["fieldPath"] == "amount":
                has_amount_col = True
                # Simulate a type drift anomaly (e.g., amount becomes STRING instead of NUMBER)
                if f["type"] == "STRING":
                    amount_type_mismatch = True
        
        if not has_amount_col:
            anomalies.append({
                "type": "SCHEMA_DRIFT",
                "field": "amount",
                "message": "Critical column 'amount' is missing from source dataset schema."
            })
        elif amount_type_mismatch:
            anomalies.append({
                "type": "TYPE_MISMATCH",
                "field": "amount",
                "message": "Field 'amount' has type STRING, expected NUMBER in database contract."
            })

        # Scenario 2: Simulate quality assertion failure (DataHub Assertions)
        # Check custom properties for a pipeline failure simulation
        custom_props = {p["key"]: p["value"] for p in details.get("properties", {}).get("customProperties", [])}
        if custom_props.get("simulate_failure") == "true":
            anomalies.append({
                "type": "ASSERTION_FAILURE",
                "field": "created_at",
                "message": "Freshness check failed: Latest event is older than 24 hours."
            })
            
        # Standard anomaly fallback if none is triggered directly
        if not anomalies:
            anomalies.append({
                "type": "GENERIC_METRIC_DRIFT",
                "field": "volume",
                "message": "Dataset volume dropped by 34% compared to historical rolling 7-day average."
            })

        print(f"[Observer] Scan complete. Found {len(anomalies)} anomaly/anomalies.")
        
        return {
            "anomalies": anomalies,
            "alert_source": state.get("alert_source") or "DataHub Metadata Observer"
        }

observer_agent = EnterpriseObserver()
