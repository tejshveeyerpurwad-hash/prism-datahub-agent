import logging
from fastapi import APIRouter, Query, HTTPException
from typing import List

from app.database import SessionLocal
from app.core.memory_engine import memory_engine
from app.schemas.memory import MemoryCreate, MemoryResponse
from app.models.memory import KnowledgeMemory
from app.core.errors import NotFoundError, ValidationError, get_request_id

logger = logging.getLogger("prism.memory")
router = APIRouter()


@router.get("/search")
def search_knowledge_memory(
    query: str = Query(..., min_length=2, description="Semantic search query"),
    limit: int = Query(5, ge=1, le=50),
    threshold: float = Query(0.3, ge=0.0, le=1.0),
):
    if not query or len(query.strip()) < 2:
        raise ValidationError(
            message="Search query must be at least 2 characters.",
            error_code="INVALID_QUERY",
        )
    results = memory_engine.search(query, limit=limit, threshold=threshold)
    return results


@router.post("/learn", response_model=MemoryResponse)
def create_custom_learning(payload: MemoryCreate):
    if not payload.topic or len(payload.topic.strip()) < 2:
        raise ValidationError(
            message="Topic must be at least 2 characters.",
            error_code="INVALID_TOPIC",
        )
    if not payload.content or len(payload.content.strip()) < 2:
        raise ValidationError(
            message="Content must be at least 2 characters.",
            error_code="INVALID_CONTENT",
        )
    try:
        memory_id = memory_engine.remember(
            urn=payload.urn,
            topic=payload.topic,
            content=payload.content,
            metadata=payload.metadata_fields,
        )
        db = SessionLocal()
        try:
            db_mem = db.query(KnowledgeMemory).filter(KnowledgeMemory.id == memory_id).first()
            if not db_mem:
                raise NotFoundError(
                    message="Failed to fetch created memory record.",
                    error_code="MEMORY_NOT_FOUND",
                )
            return db_mem.to_dict()
        finally:
            db.close()
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Memory recording error: %s", e)
        raise ValidationError(
            message="Unable to store memory. Please try again.",
            error_code="MEMORY_STORE_ERROR",
        )
