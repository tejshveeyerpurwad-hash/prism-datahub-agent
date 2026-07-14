import pytest
import asyncio
from app.agents.graph import prism_graph
from app.agents.state import PrismState

@pytest.mark.asyncio
async def test_agent_graph_execution():
    """Validates the state transition sequence and outputs from each agent in the LangGraph graph."""
    initial_state = {
        "incident_id": "test-uuid-1234",
        "alert_source": "Test Suite",
        "target_urn": "urn:li:dataset:(urn:li:dataPlatform:postgres,app.users,PROD)",
        "anomalies": [],
        "downstream_impact": [],
        "risk_level": "LOW",
        "failure_prediction": {},
        "root_causes": [],
        "repair_plan": None,
        "risk_assessment": {},
        "approval_id": None,
        "execution_status": "PENDING",
        "execution_results": {},
        "memory_notes": []
    }
    
    # Run the compiled LangGraph workflow
    final_state = await prism_graph.ainvoke(initial_state)
    
    # Check that anomalies were detected
    assert len(final_state["anomalies"]) > 0
    assert final_state["anomalies"][0]["type"] in ["SCHEMA_DRIFT", "TYPE_MISMATCH", "GENERIC_METRIC_DRIFT"]
    
    # Check lineage traversal
    assert len(final_state["downstream_impact"]) > 0
    
    # Check predictive indicators
    assert "failure_probability" in final_state["failure_prediction"]
    assert final_state["risk_level"] in ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    
    # Check diagnostic findings
    assert len(final_state["root_causes"]) > 0
    
    # Check repair plan details
    assert final_state["repair_plan"] is not None
    assert "action_type" in final_state["repair_plan"]
    
    # Since risk level for mock can be MEDIUM/HIGH/CRITICAL, execution may pause at PENDING_APPROVAL
    # OR if it's low risk, execute completely. Let's check status transitions
    assert final_state["execution_status"] in ["PENDING_APPROVAL", "SUCCESS", "FAILED", "SKIPPED"]
