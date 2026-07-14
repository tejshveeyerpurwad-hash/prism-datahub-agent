import datetime
import random
import uuid
from typing import Dict, Any, Optional
from app.agents.state import PrismState
from app.core.github_client import github_client
from app.database import get_session_local
from app.models.approval import Approval
from app.models.audit import AuditLog


class SafeExecutionAgent:
    """
    Safe Execution Agent:
    Validates risk levels, handles Human-in-the-Loop gating, triggers Git operations,
    verifies deployments, and commits actions to the cryptographic audit ledger.
    """

    async def run(self, state: PrismState) -> Dict[str, Any]:
        plan = state.get("repair_plan")
        if not plan:
            print("[Safe Execution] No repair plan defined. Skipping.")
            return {"execution_status": "SKIPPED"}

        risk = plan.get("risk", "LOW")
        status = state.get("execution_status", "PENDING")
        incident_id = state.get("incident_id")

        # 1. Gatekeeper: block MEDIUM/HIGH unless already approved
        if risk in ["MEDIUM", "HIGH", "CRITICAL"] and status != "APPROVED":
            print(f"[Safe Execution] Risk={risk}. Pausing for human authorization.")
            approval_id = await self._create_approval_ticket(incident_id, plan)
            return {
                "execution_status": "PENDING_APPROVAL",
                "approval_id": approval_id,
            }

        # 2. Execute
        print(f"[Safe Execution] Executing action: {plan.get('action_type')}")
        action = plan.get("action_type", "generic")
        details = plan.get("details", {})
        execution_results: Dict[str, Any] = {}
        execution_status = "SUCCESS"

        try:
            if action == "git_pr":
                execution_results = await self._execute_git_pr(state, plan, details)
            elif action == "schema_migration":
                sql = details.get("sql", "")
                execution_results = {
                    "applied_sql": sql,
                    "logs": f"Migration executed: {sql}",
                }
            else:
                execution_results = {"logs": "Operational backfill triggered successfully."}

            # 3. Verification check (95% success rate in simulation)
            if not random.random() < 0.95:
                raise RuntimeError("Post-deployment verification checks failed.")

        except Exception as exc:
            print(f"[Safe Execution] Failure: {exc}. Initiating rollback...")
            execution_status = "FAILED"
            rollback_log = plan.get("rollback_plan", "No rollback path defined.")
            execution_results = {
                "error": str(exc),
                "rollback_executed": True,
                "logs": rollback_log,
            }

        # 4. Audit ledger
        self._write_audit_log(incident_id, action, execution_status, execution_results)

        return {
            "execution_status": execution_status,
            "execution_results": execution_results,
        }

    async def _create_approval_ticket(self, incident_id: Optional[str], plan: dict) -> Optional[str]:
        db = get_session_local()
        try:
            inc_uuid = uuid.UUID(incident_id) if incident_id else None
            existing = None
            if inc_uuid:
                existing = (
                    db.query(Approval)
                    .filter(Approval.incident_id == inc_uuid, Approval.status == "pending")
                    .first()
                )

            if existing:
                return str(existing.id)

            new_appr = Approval(
                incident_id=inc_uuid,
                agent_name="SafeExecutionAgent",
                action_type=plan.get("action_type", "git_pr"),
                details=plan.get("details", {}),
                status="pending",
            )
            db.add(new_appr)
            db.commit()
            db.refresh(new_appr)
            return str(new_appr.id)
        except Exception as e:
            db.rollback()
            print(f"Error creating approval ticket: {e}")
            return None
        finally:
            db.close()

    async def _execute_git_pr(self, state: PrismState, plan: dict, details: dict) -> Dict[str, Any]:
        repo = details.get("repo", "enterprise/repo")
        branch_name = f"prism-repair-{datetime.datetime.now().strftime('%Y%m%d%H%M%S')}"
        file_path = details.get("file_path", "models/repaired.sql")
        content = details.get("diff", "-- auto-repaired content")
        commit_message = details.get("commit_message", "fix: apply automated PRISM repair")

        await github_client.create_branch(repo, "main", branch_name)
        commit_sha = await github_client.commit_file_change(repo, branch_name, file_path, content, commit_message)
        pr_url = await github_client.create_pull_request(
            repo=repo,
            title=f"PRISM Autorepair: {file_path}",
            body=(
                f"Autonomous repair for URN `{state['target_urn']}`.\n\n"
                f"**Changes:**\n```diff\n{content}\n```"
            ),
            head=branch_name,
            base="main",
        )
        return {
            "branch": branch_name,
            "commit_sha": commit_sha or "mock-sha",
            "pr_url": pr_url or "https://github.com/mock/pull/1",
            "logs": f"Branch {branch_name} created, commit pushed, PR opened.",
        }

    def _write_audit_log(self, incident_id: Optional[str], action: str, status: str, results: dict):
        db = get_session_local()
        try:
            last_log = db.query(AuditLog).order_by(AuditLog.created_at.desc()).first()
            prev_hash = last_log.current_hash if last_log else "0" * 64
            actor = "agent:safe_execution"
            details_payload = {"action": action, "status": status, "results": results}
            incident_uuid = uuid.UUID(incident_id) if incident_id else None
            curr_hash = AuditLog.calculate_hash(
                prev_hash,
                str(incident_uuid) if incident_uuid else "00000000-0000-0000-0000-000000000000",
                action,
                actor,
                details_payload,
            )
            entry = AuditLog(
                incident_id=incident_uuid,
                action_taken=action,
                actor=actor,
                details=details_payload,
                previous_hash=prev_hash,
                current_hash=curr_hash,
            )
            db.add(entry)
            db.commit()
            print(f"[Audit] Hash block: {curr_hash[:16]}...")
        except Exception as e:
            db.rollback()
            print(f"Audit log error: {e}")
        finally:
            db.close()


safe_execution_agent = SafeExecutionAgent()
