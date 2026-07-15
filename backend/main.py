import time
import json
import logging
from datetime import datetime, timezone
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import settings
from app.database import init_db
from app.api.router import api_router
from app.core.middleware import RequestIDMiddleware
from app.core.errors import get_request_id, PrismError


class StructuredFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        log_entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        if hasattr(record, "request_id"):
            log_entry["request_id"] = record.request_id
        if record.exc_info and record.exc_info[0]:
            log_entry["exception"] = self.formatException(record.exc_info)
        return json.dumps(log_entry)


handler = logging.StreamHandler()
handler.setFormatter(StructuredFormatter())
logging.basicConfig(level=logging.INFO, handlers=[handler])
logger = logging.getLogger("prism")

try:
    logger.info("Initializing Database and Schemas...")
    init_db()
    logger.info("Database Initialization Complete.")
except Exception as db_err:
    logger.error("Database migration/initialization error: %s", db_err)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="PRISM: Autonomous Enterprise Intelligence Operating System powered by DataHub",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
        "https://prism-frontend.vercel.app",
        "https://prism.ai",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Request-ID", "X-API-Key"],
    expose_headers=["X-Request-ID", "X-Response-Time-Ms"],
    max_age=600,
)
app.add_middleware(RequestIDMiddleware)


@app.exception_handler(PrismError)
async def prism_error_handler(request: Request, exc: PrismError):
    return JSONResponse(status_code=exc.status_code, content=exc.to_dict())


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": True,
            "message": exc.detail if isinstance(exc.detail, str) else "An error occurred",
            "code": "HTTP_ERROR",
            "request_id": get_request_id(),
            "details": {},
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    import traceback
    error_detail = traceback.format_exception(type(exc), exc, exc.__traceback__)
    logger.error("Unhandled exception: %s\n%s", exc, "".join(error_detail))
    return JSONResponse(
        status_code=500,
        content={
            "error": True,
            "message": f"PRISM encountered an unexpected error: {type(exc).__name__}: {exc}",
            "code": "INTERNAL_ERROR",
            "request_id": get_request_id(),
            "details": {"error_type": type(exc).__name__, "traceback": "".join(error_detail[-5:])},
        },
    )


app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/")
def read_root():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "uptime_seconds": round(time.time() - start_time, 2) if "start_time" in dir() else 0,
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "timestamp": __import__("datetime").datetime.now(__import__("zoneinfo").ZoneInfo("UTC")).isoformat(),
    }


@app.get("/health/ready")
def readiness_probe():
    from app.database import get_session_local
    try:
        db = get_session_local()
        db.execute(__import__("sqlalchemy").text("SELECT 1"))
        db.close()
        db_ok = True
    except Exception as e:
        logger.warning("Readiness probe failed: %s", e)
        db_ok = False
    return {
        "status": "ready" if db_ok else "not_ready",
        "database": "connected" if db_ok else "disconnected",
    }


start_time = time.time()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
