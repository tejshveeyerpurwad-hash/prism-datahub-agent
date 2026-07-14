from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from app.config import settings

engine = create_engine(
    settings.DATABASE_URL,
    pool_size=20,
    max_overflow=10,
    pool_pre_ping=True
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    # Attempt to create pgvector extension if postgres is active
    # This runs under migration or direct startup
    from sqlalchemy import text
    db = SessionLocal()
    try:
        db.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
        db.commit()
    except Exception as e:
        print(f"Skipping vector extension creation: {e}")
        db.rollback()
    finally:
        db.close()
    
    # Import all models to register them on Base
    from app.models.incident import Incident
    from app.models.approval import Approval
    from app.models.audit import AuditLog
    from app.models.memory import KnowledgeMemory
    
    Base.metadata.create_all(bind=engine)
