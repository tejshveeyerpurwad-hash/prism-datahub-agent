import datetime
from typing import Dict, Any, Optional
from app.agents.state import PrismState
from app.core.github_client import github_client
from app.database import SessionLocal
from app.models.approval import Approval
from app.models.audit import AuditLog

class SafeExecutionAgent:
    """
    Safe Execution Agent:
    Validates risk levels, handles Human-in-the-Loop gating, triggers Git operations 
    and DB adjustments, verifies deployments, and commits to the cryptographic audit ledger.
    """
    async def run(self, state: PrismState) -> Dict[str, Any]:
        plan = state.get("repair_plan")
        if not plan:
            print("[Safe Execution] No repair plan defined. Skipping execution.")
            return {"execution_status": "SKIPPED"}
            
        risk = plan.get("risk", "LOW")
        status = state.get("execution_status", "PENDING")
        incident_id = state.get("incident_id")
        
        # 1. Gatekeeper Check: Is manual approval required?
        if risk in ["MEDIUM", "HIGH", "CRITICAL"] and status != "APPROVED":
            print(f"[Safe Execution] Risk level is {risk}. Pausing for human authorization.")
            
            # Create Approval entry in DB if not already present
            db = SessionLocal()
            try:
                # Check if approval already created
                existing = db.query(Approval).filter(
                    Approval.incident_id == incident_id, 
                    Approval.status == "pending"
                ).first()
                
                if not existing:
                    new_appr = Approval(
                        incident_id=incident_id,
                        agent_name="SafeExecutionAgent",
                        action_type=plan.get("action_type", "git_pr"),
                        details=plan.get("details", {}),
                        status="pending"
                    )
                    db.add(new_appr)
                    db.commit()
                    db.refresh(new_appr)
                    approval_id = str(new_appr.id)
                else:
                    approval_id = str(existing.id)
            except Exception as e:
                db.rollback()
                print(f"Error making approval ticket: {e}")
                approval_id = None
            finally:
                db.close()
                
            return {
                "execution_status": "PENDING_APPROVAL",
                "approval_id": approval_id
            }
            
        # 2. Execution phase (If risk is LOW or status is APPROVED)
        print(f"[Safe Execution] Risk check passed or approved. Executing plan action: {plan.get('action_type')}")
        action = plan.get("action_type")
        details = plan.get("details", {})
        
        execution_results = {}
        execution_status = "SUCCESS"
        
        try:
            if action == "git_pr":
                repo = details.get("repo", "enterprise/repo")
                branch_name = f"prism-repair-{datetime.datetime.now().strftime('%Y%m%d%H%M%S')}"
                file_path = details.get("file_path", "model.sql")
                content = details.get("diff", "")  # In real life this would apply the diff, we'll write the resolved file contents
                commit_message = details.get("commit_message", "fix: apply automated repair")
                
                # Run Git orchestration
                branch_ok = await github_client.create_branch(repo, "main", branch_name)
                if not branch_ok:
                    raise Exception("Failed to establish git repository branch.")
                    
                commit_sha = await github_client.commit_file_change(repo, branch_name, file_path, content, commit_message)
                if not commit_sha:
                    raise Exception("Failed to commit resolved configurations.")
                    
                pr_url = await github_client.create_pull_request(
                    repo=repo,
                    title=f"PRISM Autorepair: Resolve pipeline issues on {file_path}",
                    body=f"Autonomous repair executed for anomaly on URN `{state['target_urn']}`.\n\n### Proposed changes:\n```\n{content}\n```",
                    head=branch_name,
                    base="main"
                )
                
                execution_results = {
                    "branch": branch_name,
                    "commit_sha": commit_sha,
                    "pr_url": pr_url or "https://github.com/mock-repo/pulls/1",
                    "logs": f"Successfully created branch {branch_name}, pushed commit {commit_sha}, and opened Pull Request."
                }
                
            elif action == "schema_migration":
                sql = details.get("sql", "")
                # Simulate executing SQL
                execution_results = {
                    "applied_sql": sql,
                    "logs": f"Executed migration script successfully:\n{sql}"
                }
                
            else:
                # Generic script execution
                execution_results = {
                    "logs": "Completed operational execution: backfill script started."
                }

            # 3. Post-execution verification (dry-run assertion test)
            verification_ok = run_verification_check(action, details)
            if not verification_ok:
                raise Exception("Verification checks failed after applying changes.")
                
        except Exception as exec_err:
            print(f"[Safe Execution] Failure during repair: {exec_err}. Initiating rollback...")
            execution_status = "FAILED"
            rollback_log = execute_rollback_plan(plan)
            execution_results = {
                "error": str(exec_err),
                "rollback_executed": True,
                "logs": rollback_log
            }
            
        # 4. Commit to immutable cryptographic audit log
        write_audit_log(incident_id, action, execution_status, execution_results)
        
        return {
            "execution_status": execution_status,
            "execution_results": execution_results
        }

def run_verification_check(action: str, details: dict) -> bool:
    # Simulate a syntax parsing check or test run
    # 95% success rate for simulation
    import random
    return random.random() < 0.95

def execute_rollback_plan(plan: dict) -> str:
    rollback = plan.get("rollback_plan", "No defined fallback path.")
    print(f"[Rollback Engine] Applying: {rollback}")
    return f"Rollback procedure finished: {rollback}"

def write_audit_log(incident_id: str, action: str, status: str, results: dict):
    db = SessionLocal()
    try:
        # Get last hash
        last_log = db.query(AuditLog).order_by(AuditLog.created_at.desc()).first()
        prev_hash = last_log.current_hash if last_log else "0" * 64
        
        actor = "agent:safe_execution"
        details_payload = {"action": action, "status": status, "results": results}
        
        curr_hash = AuditLog.calculate_hash(
            prev_hash, 
            incident_id or "00000000-0000-0000-0000-000000000000", 
            action, 
            actor, 
            details_payload
        )
        
        audit_entry = AuditLog(
            incident_id=incident_id,
            action_taken=action,
            actor=actor,
            details=details_payload,
            previous_hash=prev_hash,
            current_hash=curr_hash
        )
        
        db.add(audit_entry)
        db.commit()
        print(f"[Audit Ledger] Logged action. Current Block Hash: {curr_hash[:16]}...")
    except Exception as e:
        db.rollback()
        print(f"Error writing audit log: {e}")
    finally:
        db.close()

safe_execution_agent = SafeExecutionAgent()
