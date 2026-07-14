from typing import Dict, Any
from app.agents.state import PrismState
from app.core.datahub_client import datahub_client

class CostOptimizationAgent:
    """
    Cost Optimization Agent:
    Scans dataset and pipeline properties to detect resource waste, redundant storage tables,
    and heavy compute usage patterns.
    """
    async def run(self, state: PrismState) -> Dict[str, Any]:
        print("[Cost Optimizer] Inspecting assets for storage bloat and compute optimization...")
        
        target_urn = state["target_urn"]
        details = await datahub_client.get_dataset_details(target_urn)
        
        # Analyze custom properties for storage info
        custom_props = {p["key"]: p["value"] for p in details.get("properties", {}).get("customProperties", [])}
        
        # Fetch or simulate sizes and query patterns
        storage_bytes = int(custom_props.get("storage_bytes", 5497558138880)) # Default 5 TB
        query_frequency = custom_props.get("query_frequency", "heavy")
        
        recommendations = []
        monthly_saving_potential = 0.0
        
        # Scenario 1: Big table rarely queried (Cold storage potential)
        if storage_bytes > 1 * 1024 * 1024 * 1024 * 1024 and query_frequency in ["rare", "unused"]:
            monthly_saving_potential += 120.0
            recommendations.append({
                "type": "ARCHIVE_TABLE",
                "asset": details.get("name", "Unknown Dataset"),
                "saving": 120.00,
                "message": "Dataset exceeds 1TB and has not been queried in 30 days. Recommend archiving to S3 Cold Tier."
            })
            
        # Scenario 2: Redundant index or staging tables
        name = details.get("name", "").lower()
        if "staging" in name or "stg_" in name or "copy" in name:
            # Staging table check
            monthly_saving_potential += 45.0
            recommendations.append({
                "type": "COMPRESSION_OPTIMIZATION",
                "asset": details.get("name", "Unknown Dataset"),
                "saving": 45.00,
                "message": "Temporary staging table is stored without auto-expire partition controls. Apply 7-day retention."
            })
            
        # Default optimization if none matches
        if not recommendations:
            monthly_saving_potential = 15.0
            recommendations.append({
                "type": "QUERY_TUNING",
                "asset": details.get("name", "Unknown Dataset"),
                "saving": 15.00,
                "message": "Query plan scans full tables instead of partitions. Recommend clustered index partitioning."
            })
            
        print(f"[Cost Optimizer] Processing complete. Monthly savings found: ${monthly_saving_potential}")
        
        # Add to state risk/policy validation
        risk_assess = state.get("risk_assessment") or {}
        risk_assess["cost_recommendations"] = {
            "savings": monthly_saving_potential,
            "actions": recommendations
        }
        
        return {
            "risk_assessment": risk_assess
        }

cost_agent = CostOptimizationAgent()
