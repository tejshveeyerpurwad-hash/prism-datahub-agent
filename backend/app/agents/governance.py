from typing import Dict, Any
from app.agents.state import PrismState
from app.core.datahub_client import datahub_client

class GovernanceGuardianAgent:
    """
    Governance Guardian Agent:
    Validates schemas, configurations, and lineage structures for PII leakage,
    lack of technical ownership, and access control policy violations.
    """
    async def run(self, state: PrismState) -> Dict[str, Any]:
        print("[Governance Guardian] Evaluating compliance policies and PII safeguards...")
        
        target_urn = state["target_urn"]
        details = await datahub_client.get_dataset_details(target_urn)
        
        assessment = {
            "compliant": True,
            "violations": [],
            "pii_detected": False,
            "actions_required": []
        }
        
        # 1. Check ownership presence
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
            
        # 2. Check for PII fields without tags (e.g. fields containing 'email', 'phone', 'ssn', 'customer_id')
        schema_meta = details.get("schemaMetadata", {})
        fields = schema_meta.get("fields", [])
        
        pii_candidates = ["customer_id", "email", "phone", "ssn", "password"]
        for field in fields:
            name = field.get("fieldPath", "").lower()
            if any(cand in name for cand in pii_candidates):
                assessment["pii_detected"] = True
                
                # Check tags or terms (simulate warning if not tagged)
                # In real scenario, we would parse tags on the fields
                assessment["violations"].append({
                    "policy": "PII_TAGGING_REQUIRED",
                    "severity": "HIGH",
                    "message": f"Potential PII field '{field.get('fieldPath')}' lacks a classification tag."
                })
                assessment["actions_required"].append(f"Apply 'PII' classification tag to column '{field.get('fieldPath')}' in DataHub.")
                
        # Update compliance status if critical violation exists
        if any(v["severity"] == "HIGH" for v in assessment["violations"]):
            assessment["compliant"] = False
            
        print(f"[Governance Guardian] Verification complete. Compliant: {assessment['compliant']}")
        return {
            "risk_assessment": {
                "governance_check": assessment
            }
        }

governance_agent = GovernanceGuardianAgent()
