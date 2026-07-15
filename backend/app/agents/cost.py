import logging
from typing import Dict, Any
from app.agents.state import PrismState
from app.core.datahub_client import datahub_client

logger = logging.getLogger("prism.agent.cost")

class CostOptimizationAgent:
    async def run(self, state: PrismState) -> Dict[str, Any]:
        print("[Cost Optimizer] Inspecting assets for storage bloat and compute optimization...")

        target_urn = state["target_urn"]
        try:
            details = await datahub_client.get_dataset_details(target_urn)
        except Exception as e:
            logger.warning("[Cost Optimizer] DataHub fetch failed (non-blocking): %s", e)
            risk_assess = state.get("risk_assessment") or {}
            risk_assess["cost_recommendations"] = {"savings": 0.0, "actions": []}
            return {"risk_assessment": risk_assess}

        custom_props = {p["key"]: p["value"] for p in details.get("properties", {}).get("customProperties", [])}

        storage_bytes = int(custom_props.get("storage_bytes", 0))
        query_frequency = custom_props.get("query_frequency", "unknown")

        recommendations = []
        monthly_saving_potential = 0.0

        if storage_bytes > 1 * 1024 * 1024 * 1024 * 1024 and query_frequency in ["rare", "unused"]:
            monthly_saving_potential += 120.0
            recommendations.append({
                "type": "ARCHIVE_TABLE",
                "asset": details.get("name", "Unknown Dataset"),
                "saving": 120.00,
                "message": "Dataset exceeds 1TB and has not been queried in 30 days. Recommend archiving to S3 Cold Tier."
            })

        name = details.get("name", "").lower()
        if "staging" in name or "stg_" in name or "copy" in name:
            monthly_saving_potential += 45.0
            recommendations.append({
                "type": "COMPRESSION_OPTIMIZATION",
                "asset": details.get("name", "Unknown Dataset"),
                "saving": 45.00,
                "message": "Temporary staging table is stored without auto-expire partition controls. Apply 7-day retention."
            })

        if not recommendations:
            print("[Cost Optimizer] No cost optimization opportunities found.")

        risk_assess = state.get("risk_assessment") or {}
        risk_assess["cost_recommendations"] = {
            "savings": monthly_saving_potential,
            "actions": recommendations
        }

        return {"risk_assessment": risk_assess}

cost_agent = CostOptimizationAgent()
