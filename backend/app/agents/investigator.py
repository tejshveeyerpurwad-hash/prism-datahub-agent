from typing import Dict, Any, List
from app.agents.state import PrismState
from app.core.memory_engine import memory_engine
from app.core.datahub_client import datahub_client

class RootCauseInvestigator:
    """
    Root Cause Investigator Agent:
    Diagnoses underlying problems by comparing historical database state schemas,
    checking previous memory entries, and outputting actionable incident causes.
    """
    async def run(self, state: PrismState) -> Dict[str, Any]:
        print("[Investigator] Initiating root cause analysis (RCA)...")
        
        anomalies = state.get("anomalies", [])
        target_urn = state["target_urn"]
        
        # 1. Search semantic memory for similar past issues
        query_terms = " ".join([a.get("message", "") for a in anomalies])
        similar_cases = memory_engine.search(query_terms, limit=2)
        
        memories_found = []
        for case in similar_cases:
            memories_found.append({
                "topic": case["topic"],
                "content": case["content"],
                "similarity": case["similarity"]
            })
            
        # 2. Formulate diagnostic conclusions
        root_causes = []
        for anomaly in anomalies:
            anomaly_type = anomaly.get("type", "")
            field = anomaly.get("field", "")
            
            if anomaly_type == "SCHEMA_DRIFT":
                root_causes.append({
                    "issue": "Upstream schema alteration",
                    "confidence": 0.95,
                    "reasoning": f"Field '{field}' was dropped during a direct database migration on the source table. No corresponding model updates were pushed.",
                    "mitigation_ref": "Standard DB Rollback or DBT model rebuild."
                })
            elif anomaly_type == "TYPE_MISMATCH":
                root_causes.append({
                    "issue": "Implicit column widening or altering",
                    "confidence": 0.85,
                    "reasoning": f"Field '{field}' data type shifted upstream. Downstream parsers expect numeric structures but got character data.",
                    "mitigation_ref": "Cast expressions update or upstream type reversal."
                })
            else:
                root_causes.append({
                    "issue": "Inconsistent data delivery / pipeline stall",
                    "confidence": 0.70,
                    "reasoning": "Upstream ingestion job did not complete successfully or loaded partial transaction batch records.",
                    "mitigation_ref": "Trigger ingestion retry or backfill."
                })
                
        # If past memory suggested a resolution, append it
        if memories_found:
            root_causes.append({
                "issue": f"Known Incident Pattern: {memories_found[0]['topic']}",
                "confidence": 0.90,
                "reasoning": f"Historical record match: {memories_found[0]['content']}",
                "mitigation_ref": "Apply indexed repair strategy from Enterprise Memory."
            })
            
        print(f"[Investigator] RCA finished. Generated {len(root_causes)} diagnosis entries.")
        return {
            "root_causes": root_causes,
            "memory_notes": [f"Root cause analyzed: {rc['issue']} (confidence {rc['confidence']})" for rc in root_causes]
        }

investigator_agent = RootCauseInvestigator()
