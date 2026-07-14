from fastapi import APIRouter, Query, HTTPException
from typing import List
from app.database import SessionLocal
from app.core.memory_engine import memory_engine
from app.schemas.memory import MemoryCreate, MemoryResponse
from app.models.memory import KnowledgeMemory

router = APIRouter()


@router.get("/search")
def search_knowledge_memory(
    query: str = Query(..., description="Semantic search query"),
    limit: int = Query(5, description="Max results"),
    threshold: float = Query(0.3, description="Minimum cosine similarity"),
):
    """Executes semantic cosine searches on Enterprise Memory."""
    results = memory_engine.search(query, limit=limit, threshold=threshold)
    return results


@router.post("/learn", response_model=MemoryResponse)
def create_custom_learning(payload: MemoryCreate):
    """Manually inserts enterprise learnings into memory database."""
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
                raise HTTPException(status_code=500, detail="Failed to fetch created memory record")
            return db_mem.to_dict()
        finally:
            db.close()
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Memory recording error: {e}")
