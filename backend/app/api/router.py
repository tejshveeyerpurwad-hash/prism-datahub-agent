from fastapi import APIRouter
from app.api.endpoints import incidents, approvals, graph, memory, dashboard, mcp

api_router = APIRouter()

api_router.include_router(incidents.router, prefix="/incidents", tags=["incidents"])
api_router.include_router(approvals.router, prefix="/approvals", tags=["approvals"])
api_router.include_router(graph.router, prefix="/graph", tags=["graph"])
api_router.include_router(memory.router, prefix="/memory", tags=["memory"])
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["dashboard"])
api_router.include_router(mcp.router, prefix="/mcp", tags=["mcp"])
