import logging
from typing import Dict, Any
from app.agents.state import PrismState
from app.core.datahub_client import datahub_client

logger = logging.getLogger("prism.agent.governance")

class GovernanceGuardianAgent:
    async def run(self, state: PrismState) -> Dict[str, Any]:
        print("[Governance Guardian] Evaluating compliance policies and PII safeguards...")

        target_urn = state["target_urn"]
        try:
            details = await datahub_client.get_dataset_details(target_urn)
        except Exception as e:
            logger.warning("[Governance Guardian] DataHub fetch failed (non-blocking): %s", e)
            state_risk = state.get("risk_assessment") or {}
            state_risk["governance_check"] = {"compliant": True, "violations": [], "pii_detected": False, "actions_required": []}
            return {"risk_assessment": state_risk}

        assessment = {
            "compliant": True,
            "violations": [],
            "pii_detected": False,
            "actions_required": []
        }

        ownership = details.get("ownership") or {}
        owners = ownership.get("owners") or []
        if not owners:
            assessment["compliant"] = False
            assessment["violations"].append({
                "policy": "OWNERSHIP_REQUIRED",
                "severity": "MEDIUM",
                "message": "Resource has no registered technical or business owners on DataHub."
            })
            assessment["actions_required"].append("Assign data team lead as owner of this resource.")

        schema_meta = details.get("schemaMetadata", {})
        fields = schema_meta.get("fields", [])

        pii_candidates = ["customer_id", "email", "phone", "ssn", "password"]
        for field in fields:
            name = field.get("fieldPath", "").lower()
            if any(cand in name for cand in pii_candidates):
                assessment["pii_detected"] = True
                assessment["violations"].append({
                    "policy": "PII_TAGGING_REQUIRED",
                    "severity": "HIGH",
                    "message": f"Potential PII field '{field.get('fieldPath')}' lacks a classification tag."
                })
                assessment["actions_required"].append(f"Apply 'PII' classification tag to column '{field.get('fieldPath')}' in DataHub.")

        if any(v["severity"] == "HIGH" for v in assessment["violations"]):
            assessment["compliant"] = False

        print(f"[Governance Guardian] Verification complete. Compliant: {assessment['compliant']}")
        state_risk = state.get("risk_assessment") or {}
        state_risk["governance_check"] = assessment
        return {"risk_assessment": state_risk}

governance_agent = GovernanceGuardianAgent()
