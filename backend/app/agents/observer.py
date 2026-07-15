import logging
from typing import Dict, Any
from app.agents.state import PrismState
from app.core.datahub_client import datahub_client

logger = logging.getLogger("prism.agent.observer")

class EnterpriseObserver:
    async def run(self, state: PrismState) -> Dict[str, Any]:
        print(f"[Observer] Scanning target URN: {state['target_urn']}")

        try:
            details = await datahub_client.get_dataset_details(state["target_urn"])
        except Exception as e:
            logger.error("[Observer] DataHub fetch failed: %s", e)
            return {"anomalies": [], "alert_source": "DataHub Metadata Observer"}

        anomalies = []
        schema_meta = details.get("schemaMetadata", {})
        fields = schema_meta.get("fields", [])

        has_amount_col = False
        amount_type_mismatch = False
        for f in fields:
            if f["fieldPath"] == "amount":
                has_amount_col = True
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

        print(f"[Observer] Scan complete. Found {len(anomalies)} anomaly/anomalies.")

        return {
            "anomalies": anomalies,
            "alert_source": state.get("alert_source") or "DataHub Metadata Observer"
        }

observer_agent = EnterpriseObserver()
