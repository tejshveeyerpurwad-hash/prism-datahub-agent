import logging
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base
from app.config import settings

logger = logging.getLogger("prism.database")

connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False
    engine = create_engine(settings.DATABASE_URL, connect_args=connect_args)
else:
    engine = create_engine(
        settings.DATABASE_URL,
        pool_size=20,
        max_overflow=10,
        pool_pre_ping=True,
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Allow test suites to override SessionLocal for in-memory databases
SessionOverride = None

def get_session_local():
    """Returns SessionLocal or test override."""
    if SessionOverride is not None:
        return SessionOverride()
    return SessionLocal()

Base = declarative_base()


def get_db():
    db = get_session_local()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Creates all tables. Imports models here to register them on Base before create_all."""
    # Attempt pgvector extension — harmless if Postgres doesn't support it
    db = SessionLocal()
    try:
        db.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
        db.commit()
    except Exception as e:
        logger.warning("pgvector extension not available (non-fatal): %s", e)
        db.rollback()
    finally:
        db.close()

    # Import models so SQLAlchemy registers them on Base.metadata
    from app.models.incident import Incident  # noqa: F401
    from app.models.approval import Approval  # noqa: F401
    from app.models.audit import AuditLog     # noqa: F401
    from app.models.memory import KnowledgeMemory  # noqa: F401
    from app.models.organization import Organization  # noqa: F401
    from app.models.user import User, Notification  # noqa: F401
    from app.models.webhook import Webhook, EventLog, Rollback, VersionHistory  # noqa: F401
    from app.models.integration import Integration  # noqa: F401

    Base.metadata.create_all(bind=engine)
