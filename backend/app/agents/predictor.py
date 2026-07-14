from typing import Dict, Any
from app.agents.state import PrismState

class FailurePredictionAgent:
    """
    Failure Prediction Agent:
    Predicts incident escalation, data corruption, or operational down-time
    based on observer anomalies and lineage graphs.
    """
    async def run(self, state: PrismState) -> Dict[str, Any]:
        print("[Failure Predictor] Assessing failure risks across the pipeline lineage...")
        
        anomalies = state.get("anomalies", [])
        impact = state.get("downstream_impact", [])
        
        # Calculate failure probability based on anomaly severity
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
                
        # Calculate impact-weight
        highest_impact = max([item.get("impact_score", 0.1) for item in impact]) if impact else 0.5
        
        failure_prob = min(base_probability * criticality_multiplier, 0.99)
        overall_risk_score = failure_prob * highest_impact
        
        # Decide risk level categorization
        if overall_risk_score >= 0.75:
            risk_level = "CRITICAL"
        elif overall_risk_score >= 0.5:
            risk_level = "HIGH"
        elif overall_risk_score >= 0.25:
            risk_level = "MEDIUM"
        else:
            risk_level = "LOW"
            
        failure_prediction = {
            "failure_probability": round(failure_prob, 2),
            "estimated_impact_depth": len(impact),
            "time_horizon": "2 hours" if risk_level in ["CRITICAL", "HIGH"] else "12 hours",
            "trigger_pipeline": "sync_orders_prod_dbt" if platform_has_dbt(impact) else "unknown_dbt_run",
            "narrative": f"High risk of cascading failures affecting {len(impact)} analytics views. Downstream reports will display stale or corrupted records within the next sync cycles."
        }
        
        print(f"[Failure Predictor] Risk evaluation completed. Level: {risk_level} (Prob: {failure_prob})")
        return {
            "risk_level": risk_level,
            "failure_prediction": failure_prediction
        }

def platform_has_dbt(impact_list) -> bool:
    for item in impact_list:
        if "dbt" in item.get("name", "").lower():
            return True
    return False

predictor_agent = FailurePredictionAgent()
