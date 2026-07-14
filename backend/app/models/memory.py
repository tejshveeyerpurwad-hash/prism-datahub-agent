import uuid
from sqlalchemy import Column, String, Text, DateTime, JSON, func
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base

try:
    from pgvector.sqlalchemy import Vector
    HAS_PGVECTOR = True
except ImportError:
    HAS_PGVECTOR = False

class KnowledgeMemory(Base):
    __tablename__ = "knowledge_memory"

    id = Column(UUID(as_uuid=True), primary key=True, default=uuid.uuid4)
    urn = Column(String(512), nullable=True, index=True)
    topic = Column(String(256), nullable=False)
    content = Column(Text, nullable=False)
    
    if HAS_PGVECTOR:
        embedding = Column(Vector(1536), nullable=True)
    else:
        # Fallback to JSON list of floats if pgvector isn't loaded
        embedding = Column(JSON, nullable=True)
        
    metadata_fields = Column(JSON, nullable=True) # Using metadata_fields to avoid collision with Base.metadata
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    def to_dict(self):
        return {
            "id": str(self.id),
            "urn": self.urn,
            "topic": self.topic,
            "content": self.content,
            "metadata_fields": self.metadata_fields,
            "created_at": self.created_at.isoformat() if self.created_at else None
        }
