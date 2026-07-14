from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.core.memory_engine import memory_engine
from app.schemas.memory import MemoryCreate, MemoryResponse
from app.models.memory import KnowledgeMemory

router = APIRouter()

@router.get("/search")
def search_knowledge_memory(
    query: str = Query(..., description="Semantic search query"),
    limit: int = Query(5, description="Limit result count"),
    threshold: float = Query(0.3, description="Minimum cosine similarity threshold")
):
    """Executes semantic cosine searches on Enterprise Memory using vector embeddings."""
    results = memory_engine.search(query, limit=limit, threshold=threshold)
    return results

@router.post("/learn", response_model=MemoryResponse)
def create_custom_learning(payload: MemoryCreate):
    """Manually inserts enterprise mitigation rules or findings into memory database."""
    try:
        memory_id = memory_engine.remember(
            urn=payload.urn,
            topic=payload.topic,
            content=payload.content,
            metadata=payload.metadata_fields
        )
        
        # Pull model instance to return response
        db = SessionLocal()
        try:
            db_mem = db.query(KnowledgeMemory).filter(KnowledgeMemory.id == memory_id).first()
            if not db_mem:
                raise HTTPException(status_code=500, detail="Failed to fetch created memory record")
            return db_mem.to_dict()
        finally:
            db.close()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database memory recording error: {e}")

from app.database import SessionLocal
