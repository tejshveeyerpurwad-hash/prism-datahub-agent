import json
import logging
import math
from typing import List, Dict, Any, Optional
from app.database import get_session_local
from app.models.memory import KnowledgeMemory
from app.config import settings

logger = logging.getLogger("prism.memory")

def _cosine_similarity(a: List[float], b: List[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    mag_a = math.sqrt(sum(x * x for x in a))
    mag_b = math.sqrt(sum(y * y for y in b))
    if mag_a == 0 or mag_b == 0:
        return 0.0
    return dot / (mag_a * mag_b)


class MemoryEngine:
    """Handles enterprise long-term knowledge retention using vector embeddings."""

    def __init__(self):
        self.api_key = settings.OPENAI_API_KEY
        self.api_base = settings.OPENAI_API_BASE
        self.model = "text-embedding-3-small"
        self.is_mock = not self.api_key or self.api_key == "mock-key"
        if self.is_mock:
            logger.warning("MemoryEngine running in MOCK mode — embeddings are deterministic, not semantic.")

    def _get_embedding(self, text_to_embed: str) -> List[float]:
        if self.is_mock:
            val = float(sum(ord(c) for c in text_to_embed) % 100) / 100.0
            return [val] * 1536

        import httpx
        url = f"{self.api_base}/embeddings"
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        payload = {"input": text_to_embed, "model": self.model}
        try:
            with httpx.Client(timeout=10.0) as client:
                res = client.post(url, json=payload, headers=headers)
                res.raise_for_status()
                return res.json()["data"][0]["embedding"]
        except Exception as e:
            logger.error("OpenAI embedding API call failed: %s", e)
            raise
            val = float(sum(ord(c) for c in text_to_embed) % 100) / 100.0
            return [val] * 1536

    def remember(
        self,
        urn: Optional[str],
        topic: str,
        content: str,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> str:
        """Indexes an operational learning. Returns the new memory record ID."""
        db = get_session_local()
        try:
            vector = self._get_embedding(content)
            entry = KnowledgeMemory(
                urn=urn,
                topic=topic,
                content=content,
                embedding=vector,
                metadata_fields=metadata or {},
            )
            db.add(entry)
            db.commit()
            db.refresh(entry)
            return str(entry.id)
        except Exception as e:
            db.rollback()
            raise e
        finally:
            db.close()

    def search(self, query: str, limit: int = 5, threshold: float = 0.3) -> List[Dict[str, Any]]:
        """Returns memories ranked by cosine similarity to the query embedding."""
        db = get_session_local()
        try:
            query_vec = self._get_embedding(query)
            total = db.query(KnowledgeMemory).count()
            if total == 0:
                return []

            page_size = min(limit * 10, 500)
            all_memories = db.query(KnowledgeMemory).limit(page_size).all()

            scored = []
            for mem in all_memories:
                stored_vec = mem.embedding
                if stored_vec and isinstance(stored_vec, list):
                    sim = _cosine_similarity(query_vec, stored_vec)
                    if sim >= threshold:
                        scored.append((sim, mem))

            scored.sort(key=lambda x: x[0], reverse=True)

            return [
                {
                    "id": str(mem.id),
                    "urn": mem.urn,
                    "topic": mem.topic,
                    "content": mem.content,
                    "metadata_fields": mem.metadata_fields,
                    "similarity": round(sim, 4),
                    "created_at": mem.created_at.isoformat() if mem.created_at else None,
                }
                for sim, mem in scored[:limit]
            ]
        except Exception as e:
            logger.error("Memory search error: %s", e)
            return []
        finally:
            db.close()


memory_engine = MemoryEngine()
