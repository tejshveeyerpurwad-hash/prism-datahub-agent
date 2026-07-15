from fastapi import APIRouter
from app.api.endpoints import incidents, approvals, graph, memory, dashboard, mcp
from app.api.endpoints import auth, organizations, users, notifications, webhooks, rollbacks, integrations
from app.api.endpoints import scenario

api_router = APIRouter()

api_router.include_router(incidents.router, prefix="/incidents", tags=["incidents"])
api_router.include_router(approvals.router, prefix="/approvals", tags=["approvals"])
api_router.include_router(graph.router, prefix="/graph", tags=["graph"])
api_router.include_router(memory.router, prefix="/memory", tags=["memory"])
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["dashboard"])
api_router.include_router(mcp.router, prefix="/mcp", tags=["mcp"])

api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(organizations.router, prefix="/organizations", tags=["organizations"])
api_router.include_router(users.router, prefix="/users", tags=["users"])
api_router.include_router(notifications.router, prefix="/notifications", tags=["notifications"])
api_router.include_router(webhooks.router, prefix="/webhooks", tags=["webhooks"])
api_router.include_router(rollbacks.router, prefix="/rollbacks", tags=["rollbacks"])
api_router.include_router(integrations.router, prefix="/integrations", tags=["integrations"])

api_router.include_router(scenario.router, prefix="/scenario", tags=["scenario"])
