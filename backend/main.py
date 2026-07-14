from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import init_db
from app.api.router import api_router

# Initialize database schemas and pgvector extension
try:
    print("[PRISM Backend] Initializing Database and Schemas...")
    init_db()
    print("[PRISM Backend] Database Initialization Complete.")
except Exception as db_err:
    print(f"[PRISM Backend] Database migration/initialization error: {db_err}")

# Build FastAPI Application
app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="PRISM: Autonomous Enterprise Intelligence Operating System powered by DataHub"
)

# Enable CORS for the local React dashboard
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict this to the web app's domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount REST API Router
app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/")
def read_root():
    """Simple baseline status check."""
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "database": "connected"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
