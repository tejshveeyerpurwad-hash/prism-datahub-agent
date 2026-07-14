import pytest
from fastapi.testclient import TestClient
from main import app


@pytest.fixture
def client():
    """Provides a TestClient that overrides DB with SQLite."""
    from tests.conftest import create_test_app
    test_app = create_test_app()
    with TestClient(test_app) as c:
        yield c


def test_read_root(client: TestClient):
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["service"] == "PRISM"


def test_list_incidents(client: TestClient):
    response = client.get("/api/incidents")
    assert response.status_code == 200
    incidents = response.json()
    assert isinstance(incidents, list)


def test_list_approvals(client: TestClient):
    response = client.get("/api/approvals")
    assert response.status_code == 200
    approvals = response.json()
    assert isinstance(approvals, list)


def test_dashboard_summary(client: TestClient):
    response = client.get("/api/dashboard/summary")
    assert response.status_code == 200
    data = response.json()
    assert "global_health_score" in data
    assert "monthly_saved_dollars" in data


def test_mcp_tools(client: TestClient):
    response = client.get("/api/mcp/tools")
    assert response.status_code == 200
    data = response.json()
    assert "tools" in data
    assert len(data["tools"]) > 0


def test_trigger_and_verify_incident(client: TestClient):
    trigger_resp = client.post("/api/incidents/trigger", json={
        "urn": "urn:li:dataset:(snowflake,db.public.orders,PROD)",
        "alert_source": "Test Suite"
    })
    assert trigger_resp.status_code == 200
    incident = trigger_resp.json()
    assert incident["urn"].startswith("urn:li:dataset")
    assert incident["status"] == "investigating"


def test_auth_endpoints(client: TestClient):
    resp = client.post("/api/auth/login", json={
        "email": "admin@prism.ai",
        "password": "admin123"
    })
    # Should fail because user doesn't exist
    assert resp.status_code == 401


def test_notifications_empty(client: TestClient):
    resp = client.get("/api/notifications", headers={"Authorization": "Bearer test"})
    assert resp.status_code in (200, 401)  # either works or auth fails


def test_graph_entities(client: TestClient):
    resp = client.get("/api/graph/entities", params={
        "urn": "urn:li:dataset:(snowflake,db.public.orders,PROD)"
    })
    # Should work in mock mode
    assert resp.status_code == 200


def test_memory_search(client: TestClient):
    resp = client.get("/api/memory/search?query=test+query")
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)
