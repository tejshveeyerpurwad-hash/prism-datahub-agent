from langgraph.graph import StateGraph, END
from app.agents.state import PrismState
from app.agents.observer import observer_agent
from app.agents.dependency import dependency_agent
from app.agents.predictor import predictor_agent
from app.agents.investigator import investigator_agent
from app.agents.repair import repair_planner_agent
from app.agents.governance import governance_agent
from app.agents.cost import cost_agent
from app.agents.executive import executive_agent
from app.agents.execution import safe_execution_agent
from app.agents.memory_agent import memory_agent

# Initialize LangGraph StateGraph
workflow = StateGraph(PrismState)

# 1. Define agent execution wrappers (nodes)
async def node_observer(state: PrismState) -> dict:
    return await observer_agent.run(state)

async def node_dependency(state: PrismState) -> dict:
    return await dependency_agent.run(state)

async def node_predictor(state: PrismState) -> dict:
    return await predictor_agent.run(state)

async def node_investigator(state: PrismState) -> dict:
    return await investigator_agent.run(state)

async def node_repair_planner(state: PrismState) -> dict:
    return await repair_planner_agent.run(state)

async def node_governance(state: PrismState) -> dict:
    return await governance_agent.run(state)

async def node_cost(state: PrismState) -> dict:
    return await cost_agent.run(state)

async def node_executive(state: PrismState) -> dict:
    return await executive_agent.run(state)

async def node_execution(state: PrismState) -> dict:
    return await safe_execution_agent.run(state)

async def node_memory(state: PrismState) -> dict:
    return await memory_agent.run(state)

# 2. Add nodes to graph
workflow.add_node("observer", node_observer)
workflow.add_node("dependency", node_dependency)
workflow.add_node("predictor", node_predictor)
workflow.add_node("investigator", node_investigator)
workflow.add_node("repair_planner", node_repair_planner)
workflow.add_node("governance", node_governance)
workflow.add_node("cost", node_cost)
workflow.add_node("executive", node_executive)
workflow.add_node("execution", node_execution)
workflow.add_node("memory", node_memory)

# 3. Formulate structural execution flow (edges)
workflow.set_entry_point("observer")

# Observer -> Dependency -> Predictor -> Investigator -> Repair Planner -> Governance -> Cost -> Executive
workflow.add_edge("observer", "dependency")
workflow.add_edge("dependency", "predictor")
workflow.add_edge("predictor", "investigator")
workflow.add_edge("investigator", "repair_planner")
workflow.add_edge("repair_planner", "governance")
workflow.add_edge("governance", "cost")
workflow.add_edge("cost", "executive")
workflow.add_edge("executive", "execution")

# 4. Conditional routing based on Safe Execution Agent gating
def route_execution(state: PrismState) -> str:
    status = state.get("execution_status", "PENDING")
    # If the execution node returns PENDING_APPROVAL, we stop.
    # The application database holds the approval ticket. Once the user clicks "Approve",
    # the backend resumes the workflow starting from the execution node.
    if status == "PENDING_APPROVAL":
        return END
    return "memory"

workflow.add_conditional_edges(
    "execution",
    route_execution,
    {
        "memory": "memory",
        END: END
    }
)

workflow.add_edge("memory", END)

# Compile active workflow runnable
prism_graph = workflow.compile()
