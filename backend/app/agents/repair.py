from typing import Dict, Any
from app.agents.state import PrismState

class AutonomousRepairPlanner:
    """
    Autonomous Repair Planner Agent:
    Evaluates root causes and proposes ranking repair strategies,
    attaching code/SQL scripts, risk scores, and rollbacks.
    """
    async def run(self, state: PrismState) -> Dict[str, Any]:
        print("[Repair Planner] Formulating healing procedures and repair scripts...")
        
        root_causes = state.get("root_causes", [])
        target_urn = state["target_urn"]
        
        # Analyze first root cause to pick a strategy
        primary_cause = root_causes[0] if root_causes else {"issue": "Unknown data validation anomaly"}
        issue_type = primary_cause.get("issue", "")
        
        strategies = []
        
        if "schema" in issue_type.lower() or "column" in issue_type.lower() or "drift" in issue_type.lower():
            # SQL / Code fix strategy
            strategies.append({
                "id": "strat_dbt_fix",
                "rank": 1,
                "title": "Update DBT schema model structure",
                "description": "Pushes code branch adding the dropped column back to DBT config or casts type to resolve mismatch.",
                "risk": "MEDIUM",
                "action_type": "git_pr",
                "details": {
                    "repo": "enterprise-data-platform/dbt-models",
                    "file_path": "models/staging/stg_orders.sql",
                    "diff": """diff --git a/models/staging/stg_orders.sql b/models/staging/stg_orders.sql
index c93f0b2..80aefd1 100644
--- a/models/staging/stg_orders.sql
+++ b/models/staging/stg_orders.sql
@@ -5,5 +5,6 @@ select
     order_id,
     customer_id,
-    amount,
+    -- Auto-repaired schema definition
+    cast(amount as double precision) as amount,
     status,
     created_at
""",
                    "commit_message": "fix(dbt): resolve amount type casting mismatch from upstream source schema"
                },
                "rollback_plan": "Revert Git pull request and redeploy staging build."
            })
            
            strategies.append({
                "id": "strat_ddl_alter",
                "rank": 2,
                "title": "Direct database table override DDL",
                "description": "Executes ALTER TABLE command directly on target database to update schema structure.",
                "risk": "HIGH",
                "action_type": "schema_migration",
                "details": {
                    "sql": "ALTER TABLE db.public.orders ALTER COLUMN amount TYPE float8;"
                },
                "rollback_plan": "ALTER TABLE db.public.orders ALTER COLUMN amount TYPE varchar;"
            })
            
        else:
            # Operational Pipeline restart strategy
            strategies.append({
                "id": "strat_pipeline_rerun",
                "rank": 1,
                "title": "Trigger pipeline backfill and clear checkpoints",
                "description": "Reschedules task execution on Airflow pipeline to re-fetch missed datasets.",
                "risk": "LOW",
                "action_type": "pipeline_backfill",
                "details": {
                    "pipeline_id": "sync_orders_prod_dbt",
                    "target_date": "2026-07-14"
                },
                "rollback_plan": "No rollback needed for read-only pipeline sync rerun."
            })
            
        # Select best plan
        selected_plan = strategies[0] if strategies else None
        
        print(f"[Repair Planner] Selected repair strategy: {selected_plan['title']} (Risk: {selected_plan['risk']})")
        return {
            "repair_plan": selected_plan
        }

repair_planner_agent = AutonomousRepairPlanner()
