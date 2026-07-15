import datetime
import logging
from typing import Dict, Any
from app.agents.state import PrismState
from app.core.memory_engine import memory_engine
from app.core.datahub_client import datahub_client

logger = logging.getLogger("prism.agent.memory")

class EnterpriseMemoryAgent:
    async def run(self, state: PrismState) -> Dict[str, Any]:
        target_urn = state["target_urn"]
        anomalies = state.get("anomalies", [])
        plan = state.get("repair_plan")
        results = state.get("execution_results", {})
        status = state.get("execution_status", "UNKNOWN")

        if not anomalies:
            print("[Memory Agent] No anomalies to index. Skipping.")
            return {}

        print(f"[Memory Agent] Indexing operational knowledge for URN: {target_urn}")

        anomaly_desc = anomalies[0].get("message", "Unknown anomaly detected.")
        repair_desc = plan.get("title", "No repair applied.") if plan else "No repair plan defined."

        dataset_short = target_urn.split(",")[-2] if "," in target_urn else "dataset"
        topic = f"Incident Resolution: {anomalies[0].get('type', 'DATA_QUALITY')} on {dataset_short}"

        content = (
            f"Incident Report:\n"
            f"- Target Entity: {target_urn}\n"
            f"- Observed Anomaly: {anomaly_desc}\n"
            f"- Resolution Strategy: {repair_desc}\n"
            f"- Execution Status: {status}\n"
            f"- Rollback Triggered: {results.get('rollback_executed', False)}\n"
        )

        memory_id = None
        try:
            memory_id = memory_engine.remember(
                urn=target_urn,
                topic=topic,
                content=content,
                metadata={
                    "incident_id": state.get("incident_id"),
                    "status": status,
                    "repair_type": plan.get("action_type") if plan else None,
                },
            )
            print(f"[Memory Agent] Indexed memory: {memory_id}")
        except Exception as e:
            logger.error("[Memory Agent] Failed to index memory: %s", e)

        now_iso = datetime.datetime.now().isoformat()
        datahub_props = {
            "prism_last_incident_status": status,
            "prism_last_incident_resolved_at": now_iso,
            "prism_last_resolution_topic": topic[:100],
        }
        if results.get("pr_url"):
            datahub_props["prism_last_repair_pr"] = results["pr_url"]

        try:
            await datahub_client.write_dataset_properties(target_urn, datahub_props)
            if status == "SUCCESS":
                await datahub_client.add_tag_to_dataset(target_urn, "PRISM_VERIFIED")
        except Exception as e:
            logger.warning("[Memory Agent] DataHub write failed: %s", e)

        print(f"[Memory Agent] Metadata written back to DataHub.")
        notes = state.get("memory_notes", [])
        if memory_id:
            notes.append(f"Indexed: {topic} (ID: {memory_id})")
        return {"memory_notes": notes}

memory_agent = EnterpriseMemoryAgent()
