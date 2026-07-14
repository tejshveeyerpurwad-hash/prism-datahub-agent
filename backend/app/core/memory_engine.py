import json
from typing import List, Dict, Any, Optional
from sqlalchemy import text
from app.database import SessionLocal
from app.models.memory import KnowledgeMemory, HAS_PGVECTOR
from app.config import settings

class MemoryEngine:
    """
    Handles enterprise long-term knowledge retention. 
    Implements semantic search utilizing pgvector and OpenAI-compatible embeddings,
    with a text-matching fallback.
    """
    def __init__(self):
        self.api_key = settings.OPENAI_API_KEY
        self.api_base = settings.OPENAI_API_BASE
        self.model = "text-embedding-3-small"
        self.is_mock = not self.api_key or self.api_key == "mock-key"

    def _get_embedding(self, text_to_embed: str) -> List[float]:
        """Generates a 1536-dimensional vector embedding for a given text segment."""
        if self.is_mock:
            # Return a mock deterministic vector based on text sum
            val = float(sum(ord(c) for c in text_to_embed) % 100) / 100.0
            return [val] * 1536

        # Standard OpenAI API HTTP POST
        import httpx
        url = f"{self.api_base}/embeddings"
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json"
        }
        payload = {
            "input": text_to_embed,
            "model": self.model
        }
        try:
            with httpx.Client(timeout=10.0) as client:
                res = client.post(url, json=payload, headers=headers)
                res.raise_for_status()
                return res.json()["data"][0]["embedding"]
        except Exception as e:
            print(f"Embedding generation error: {e}. Falling back to mock vector.")
            val = float(sum(ord(c) for c in text_to_embed) % 100) / 100.0
            return [val] * 1536

    def remember(self, urn: Optional[str], topic: str, content: str, metadata: Optional[Dict[str, Any]] = None) -> str:
        """Indexes an operational learning point or mitigation strategy."""
        db = SessionLocal()
        try:
            vector = self._get_embedding(content)
            memory_entry = KnowledgeMemory(
                urn=urn,
                topic=topic,
                content=content,
                embedding=vector,
                metadata_fields=metadata or {}
            )
            db.add(memory_entry)
            db.commit()
            db.refresh(memory_entry)
            return str(memory_entry.id)
        except Exception as e:
            db.rollback()
            print(f"Error saving to knowledge memory: {e}")
            raise e
        finally:
            db.close()

    def search(self, query: str, limit: int = 3, threshold: float = 0.7) -> List[Dict[str, Any]]:
        """Queries the memory database using cosine similarity (or text-matching fallback)."""
        db = SessionLocal()
        try:
            if HAS_PGVECTOR:
                # Calculate query vector
                vector = self._get_embedding(query)
                vector_str = json.dumps(vector)
                
                # Execute cosine similarity query: <=> represents cosine distance in pgvector
                # Similarity is 1 - distance, so 1 - (embedding <=> :vec) > threshold
                sql = text("""
                    SELECT id, urn, topic, content, metadata_fields, 1 - (embedding <=> CAST(:vector AS vector)) as similarity
                    FROM knowledge_memory
                    WHERE 1 - (embedding <=> CAST(:vector AS vector)) >= :threshold
                    ORDER BY similarity DESC
                    LIMIT :limit
                """)
                res = db.execute(sql, {"vector": vector_str, "threshold": threshold, "limit": limit})
                
                results = []
                for row in res:
                    results.append({
                        "id": str(row[0]),
                        "urn": row[1],
                        "topic": row[2],
                        "content": row[3],
                        "metadata_fields": row[4],
                        "similarity": float(row[5])
                    })
                return results
            else:
                # Text matching fallback (simple ILIKE queries on content / topic)
                memories = db.query(KnowledgeMemory).filter(
                    (KnowledgeMemory.content.ilike(f"%{query}%")) | 
                    (KnowledgeMemory.topic.ilike(f"%{query}%"))
                ).limit(limit).all()
                
                return [
                    {
                        "id": str(m.id),
                        "urn": m.urn,
                        "topic": m.topic,
                        "content": m.content,
                        "metadata_fields": m.metadata_fields,
                        "similarity": 1.0
                    }
                    for m in memories
                ]
        except Exception as e:
            print(f"Error executing similarity search: {e}")
            return []
        finally:
            db.close()

memory_engine = MemoryEngine()
