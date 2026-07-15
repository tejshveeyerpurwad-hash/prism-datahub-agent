import logging
from typing import Dict, Any, List
from app.agents.state import PrismState
from app.core.datahub_client import datahub_client

logger = logging.getLogger("prism.agent.dependency")

class DependencyIntelligenceAgent:
    async def run(self, state: PrismState) -> Dict[str, Any]:
        urn = state["target_urn"]
        print(f"[Dependency Intel] Tracing lineages downstream of: {urn}")

        try:
            relationships = await datahub_client.get_lineage(urn, direction="DOWNSTREAM")
        except Exception as e:
            logger.error("[Dependency Intel] DataHub lineage fetch failed: %s", e)
            return {"downstream_impact": []}

        downstream_impact = []
        for rel in relationships:
            entity = rel.get("entity") or {}
            entity_urn = entity.get("urn")
            entity_name = entity.get("name", "Unknown Asset")
            platform = entity.get("platform", {}).get("name", "generic")

            impact_score = 0.5
            if "dashboard" in entity_name.lower():
                impact_score = 0.95
            elif "fact" in entity_name.lower() or "summary" in entity_name.lower():
                impact_score = 0.8

            downstream_impact.append({
                "urn": entity_urn,
                "name": entity_name,
                "platform": platform,
                "impact_score": impact_score,
                "relationship_type": rel.get("type", "Downstream")
            })

        print(f"[Dependency Intel] Mapped {len(downstream_impact)} downstream dependencies.")
        return {
            "downstream_impact": downstream_impact
        }

dependency_agent = DependencyIntelligenceAgent()
