from typing import Dict, Any, List
from app.agents.state import PrismState


def _platform_has_dbt(impact_list: List[Dict[str, Any]]) -> bool:
    return any("dbt" in item.get("name", "").lower() for item in impact_list)


class FailurePredictionAgent:
    """
    Failure Prediction Agent:
    Predicts incident escalation probability and estimated time horizon based
    on observer anomalies and lineage graph exposure weights.
    """

    async def run(self, state: PrismState) -> Dict[str, Any]:
        print("[Failure Predictor] Assessing failure risk across pipeline lineage...")

        anomalies = state.get("anomalies", [])
        impact = state.get("downstream_impact", [])

        base_probability = 0.2
        criticality_multiplier = 1.0

        for anomaly in anomalies:
            anomaly_type = anomaly.get("type", "")
            if anomaly_type == "SCHEMA_DRIFT":
                base_probability += 0.5
                criticality_multiplier = max(criticality_multiplier, 1.8)
            elif anomaly_type == "TYPE_MISMATCH":
                base_probability += 0.4
                criticality_multiplier = max(criticality_multiplier, 1.5)
            elif anomaly_type == "ASSERTION_FAILURE":
                base_probability += 0.3
                criticality_multiplier = max(criticality_multiplier, 1.3)
            else:
                base_probability += 0.15

        highest_impact = max((item.get("impact_score", 0.1) for item in impact), default=0.5)

        failure_prob = min(base_probability * criticality_multiplier, 0.99)
        overall_risk_score = failure_prob * highest_impact

        if overall_risk_score >= 0.75:
            risk_level = "CRITICAL"
        elif overall_risk_score >= 0.5:
            risk_level = "HIGH"
        elif overall_risk_score >= 0.25:
            risk_level = "MEDIUM"
        else:
            risk_level = "LOW"

        trigger = "sync_orders_prod_dbt" if _platform_has_dbt(impact) else "pipeline_sync"

        failure_prediction = {
            "failure_probability": round(failure_prob, 2),
            "estimated_impact_depth": len(impact),
            "time_horizon": "2 hours" if risk_level in ["CRITICAL", "HIGH"] else "12 hours",
            "trigger_pipeline": trigger,
            "narrative": (
                f"Risk of cascading failures affecting {len(impact)} downstream analytics assets. "
                f"Downstream reports may display stale or corrupted records within the next sync cycles."
            ),
        }

        print(f"[Failure Predictor] Level: {risk_level} | Probability: {failure_prob}")
        return {
            "risk_level": risk_level,
            "failure_prediction": failure_prediction,
        }


predictor_agent = FailurePredictionAgent()
