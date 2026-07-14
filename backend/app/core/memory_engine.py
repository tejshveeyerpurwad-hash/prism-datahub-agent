import json
import math
from typing import List, Dict, Any, Optional
from app.database import get_session_local
from app.models.memory import KnowledgeMemory
from app.config import settings


def _cosine_similarity(a: List[float], b: List[float]) -> float:
    """Pure-Python cosine similarity for fallback when pgvector is unavailable."""
    dot = sum(x * y for x, y in zip(a, b))
    mag_a = math.sqrt(sum(x * x for x in a))
    mag_b = math.sqrt(sum(y * y for y in b))
    if mag_a == 0 or mag_b == 0:
        return 0.0
    return dot / (mag_a * mag_b)


class MemoryEngine:
    """
    Handles enterprise long-term knowledge retention.
    Uses OpenAI-compatible embeddings with a pure-Python cosine similarity fallback.
    """

    def __init__(self):
        self.api_key = settings.OPENAI_API_KEY
        self.api_base = settings.OPENAI_API_BASE
        self.model = "text-embedding-3-small"
        self.is_mock = not self.api_key or self.api_key == "mock-key"

    def _get_embedding(self, text_to_embed: str) -> List[float]:
        """Generates a 1536-dimensional embedding. Falls back to deterministic mock vector."""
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
            print(f"Embedding error: {e}. Using mock vector.")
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
            all_memories = db.query(KnowledgeMemory).all()

            scored = []
            for mem in all_memories:
                stored_vec = mem.embedding
                if stored_vec and isinstance(stored_vec, list):
                    sim = _cosine_similarity(query_vec, stored_vec)
                    if sim >= threshold:
                        scored.append((sim, mem))

            scored.sort(key=lambda x: x[0], reverse=True)

            results = []
            for sim, mem in scored[:limit]:
                results.append(
                    {
                        "id": str(mem.id),
                        "urn": mem.urn,
                        "topic": mem.topic,
                        "content": mem.content,
                        "metadata_fields": mem.metadata_fields,
                        "similarity": round(sim, 4),
                        "created_at": mem.created_at.isoformat() if mem.created_at else None,
                    }
                )
            return results
        except Exception as e:
            print(f"Memory search error: {e}")
            return []
        finally:
            db.close()


memory_engine = MemoryEngine()
