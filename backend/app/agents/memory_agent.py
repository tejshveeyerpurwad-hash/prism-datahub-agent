from typing import Dict, Any
from app.agents.state import PrismState
from app.core.memory_engine import memory_engine
from app.core.datahub_client import datahub_client

class EnterpriseMemoryAgent:
    """
    Enterprise Memory Agent:
    Captures post-incident resolution workflows and indexes them in the semantic memory database.
    Writes key learnings back into DataHub custom properties/tags to keep documentation fresh.
    """
    async def run(self, state: PrismState) -> Dict[str, Any]:
        target_urn = state["target_urn"]
        anomalies = state.get("anomalies", [])
        plan = state.get("repair_plan")
        results = state.get("execution_results", {})
        status = state.get("execution_status", "UNKNOWN")
        
        if not anomalies:
            print("[Memory Agent] No anomalies to index. Skipping.")
            return {}
            
        print(f"[Memory Agent] Formulating operational knowledge for URN: {target_urn}")
        
        # 1. Build learning report
        anomaly_desc = anomalies[0].get("message", "Unknown anomaly detected.")
        repair_desc = plan.get("title", "No repair applied.") if plan else "No repair plan defined."
        
        topic = f"Incident Resolution: {anomalies[0].get('type', 'DATA_QUALITY')} on {target_urn.split(',')[-2] if ',' in target_urn else 'dataset'}"
        
        content = f"""
        Incident Report:
        - Target Entity: {target_urn}
        - Observed Anomaly: {anomaly_desc}
        - Resolution Strategy: {repair_desc}
        - Execution Status: {status}
        - Rollback Triggered: {results.get('rollback_executed', False)}
        - Actions Documented: Pushed repairs via Git/SQL.
        """
        
        # 2. Index in local Vector memory database
        memory_id = memory_engine.remember(
            urn=target_urn,
            topic=topic,
            content=content,
            metadata={
                "incident_id": state.get("incident_id"),
                "status": status,
                "repair_type": plan.get("action_type") if plan else None
            }
        )
        print(f"[Memory Agent] Indexed semantic knowledge item: {memory_id}")
        
        # 3. Write metadata back to DataHub (Bidirectional update)
        datahub_properties = {
            "prism_last_incident_status": status,
            "prism_last_incident_resolved_at": str(datetime_now_iso()),
            "prism_last_resolution_topic": topic[:100]
        }
        
        # Add details about the repair pull request if applicable
        if results.get("pr_url"):
            datahub_properties["prism_last_repair_pr"] = results["pr_url"]
            
        ok = await datahub_client.write_dataset_properties(target_urn, datahub_properties)
        
        # Add compliance tags to DataHub based on governance status
        if status == "SUCCESS":
            await datahub_client.add_tag_to_dataset(target_urn, "PRISM_VERIFIED")
            
        print(f"[Memory Agent] Synchronized learning records back to DataHub. Success: {ok}")
        return {
            "memory_notes": state.get("memory_notes", []) + [f"Indexed memory: {topic} (ID: {memory_id})"]
        }

def datetime_now_iso() -> str:
    import datetime
    return datetime.datetime.now().isoformat()

memory_agent = EnterpriseMemoryAgent()
