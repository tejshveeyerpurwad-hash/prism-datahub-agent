import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.database import Base, get_db, SessionOverride

# Use SQLite for tests
TEST_DATABASE_URL = "sqlite:///./test_prism.db"
engine = create_engine(TEST_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(autouse=True)
def setup_db():
    """Create tables before each test and drop them after."""
    SessionOverride = TestingSessionLocal
    import app.database as db_module
    db_module.SessionOverride = TestingSessionLocal

    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


def create_test_app():
    """Create a test FastAPI app with overridden dependencies."""
    from main import app as test_app

    test_app.dependency_overrides[get_db] = override_get_db

    # Override init_db to work without PostgreSQL
    Base.metadata.create_all(bind=engine)

    return test_app


@pytest.fixture
def client():
    """Provide a TestClient with SQLite backend."""
    SessionOverride = TestingSessionLocal
    import app.database as db_module
    db_module.SessionOverride = TestingSessionLocal

    app = create_test_app()
    with TestClient(app) as c:
        yield c

    db_module.SessionOverride = None
