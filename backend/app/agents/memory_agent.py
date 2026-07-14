import datetime
from typing import Dict, Any
from app.agents.state import PrismState
from app.core.memory_engine import memory_engine
from app.core.datahub_client import datahub_client


class EnterpriseMemoryAgent:
    """
    Enterprise Memory Agent:
    Captures post-incident resolution workflows, indexes them in the semantic memory database,
    and writes key learnings back into DataHub custom properties/tags.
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

        # Write metadata back to DataHub
        now_iso = datetime.datetime.now().isoformat()
        datahub_props = {
            "prism_last_incident_status": status,
            "prism_last_incident_resolved_at": now_iso,
            "prism_last_resolution_topic": topic[:100],
        }
        if results.get("pr_url"):
            datahub_props["prism_last_repair_pr"] = results["pr_url"]

        await datahub_client.write_dataset_properties(target_urn, datahub_props)
        if status == "SUCCESS":
            await datahub_client.add_tag_to_dataset(target_urn, "PRISM_VERIFIED")

        print(f"[Memory Agent] Metadata written back to DataHub.")
        return {
            "memory_notes": state.get("memory_notes", []) + [f"Indexed: {topic} (ID: {memory_id})"]
        }


memory_agent = EnterpriseMemoryAgent()
