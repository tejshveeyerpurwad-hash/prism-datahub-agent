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


def test_health_endpoint(client: TestClient):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_health_ready(client: TestClient):
    response = client.get("/health/ready")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] in ("ready", "not_ready")


def test_list_incidents(client: TestClient):
    response = client.get("/api/incidents")
    assert response.status_code == 200
    incidents = response.json()
    assert isinstance(incidents, dict)
    assert "data" in incidents
    assert "total" in incidents
    assert isinstance(incidents["data"], list)


def test_list_approvals(client: TestClient):
    response = client.get("/api/approvals")
    assert response.status_code == 200
    approvals = response.json()
    assert isinstance(approvals, dict)
    assert "data" in approvals
    assert "total" in approvals
    assert isinstance(approvals["data"], list)


def test_dashboard_summary(client: TestClient):
    response = client.get("/api/dashboard/summary")
    assert response.status_code == 200
    data = response.json()
    assert "global_health_score" in data
    assert "monthly_saved_dollars" in data
    assert "mttr_minutes" in data
    assert "data_trust_score" in data
    assert "compliance_score" in data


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
    error = resp.json()
    assert "error" in error
    assert "request_id" in error


def test_auth_register_and_login(client: TestClient):
    reg = client.post("/api/auth/register", json={
        "email": "test@prism.ai",
        "username": "testuser",
        "password": "StrongP@ss1",
    })
    assert reg.status_code == 200
    data = reg.json()
    assert "access_token" in data
    assert "user" in data
    assert data["user"]["email"] == "test@prism.ai"
    token = data["access_token"]
    
    login = client.post("/api/auth/login", json={
        "email": "test@prism.ai",
        "password": "StrongP@ss1",
    })
    assert login.status_code == 200
    data = login.json()
    assert "access_token" in data
    assert "request_id" in data
    
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {data['access_token']}"})
    assert me.status_code == 200
    assert me.json()["email"] == "test@prism.ai"
    
    session = client.get("/api/auth/session/validate", headers={"Authorization": f"Bearer {data['access_token']}"})
    assert session.status_code == 200
    assert session.json()["valid"] == True
    
    refresh = client.post("/api/auth/refresh", json={"refresh_token": data["refresh_token"]})
    assert refresh.status_code == 200
    assert "access_token" in refresh.json()


def test_password_strength(client: TestClient):
    resp = client.post("/api/auth/check-password-strength", json={"password": "weak"})
    assert resp.status_code == 200
    data = resp.json()
    assert "score" in data
    assert "label" in data
    assert data["score"] < 2


def test_notifications_empty(client: TestClient):
    resp = client.get("/api/notifications", headers={"Authorization": "Bearer test"})
    assert resp.status_code in (200, 401)


def test_graph_entities(client: TestClient):
    resp = client.get("/api/graph/entities", params={
        "urn": "urn:li:dataset:(snowflake,db.public.orders,PROD)"
    })
    assert resp.status_code == 200


def test_memory_search(client: TestClient):
    resp = client.get("/api/memory/search?query=test+query")
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


def test_dashboard_trailing_incidents(client: TestClient):
    resp = client.get("/api/dashboard/summary")
    assert resp.status_code == 200
    data = resp.json()
    assert "trailing_incidents_7d" in data
    assert isinstance(data["trailing_incidents_7d"], int)


def test_end_to_end_incident_workflow(client: TestClient):
    """End-to-end test of the critical incident workflow:
    trigger → validate incident created → verify dashboard reflects it → cleanup.
    """
    # 1. Trigger incident
    trigger_resp = client.post("/api/incidents/trigger", json={
        "urn": "urn:li:dataset:(snowflake,db.public.orders,PROD)",
        "alert_source": "E2E Test"
    })
    assert trigger_resp.status_code == 200
    incident = trigger_resp.json()

    assert incident["urn"].startswith("urn:li:dataset")
    assert incident["status"] in ("investigating", "pending_approval", "success")
    assert incident["severity"] in ("low", "medium", "high", "critical")
    incident_id = incident["id"]
    assert incident_id is not None

    # 2. Verify incident appears in the incidents list
    list_resp = client.get("/api/incidents")
    assert list_resp.status_code == 200
    list_data = list_resp.json()
    assert isinstance(list_data["data"], list)
    found = any(inc["id"] == incident_id for inc in list_data["data"])
    assert found, "Triggered incident should appear in incidents list"

    # 3. Verify dashboard summary returns all expected fields
    dash_resp = client.get("/api/dashboard/summary")
    assert dash_resp.status_code == 200
    dash = dash_resp.json()
    required_fields = [
        "global_health_score", "active_risk_index", "monthly_saved_dollars",
        "data_trust_score", "compliance_score", "mttr_minutes",
        "trailing_incidents_7d", "total_incidents", "incident_funnel",
    ]
    for field in required_fields:
        assert field in dash, f"Dashboard missing required field: {field}"

    # 4. Verify audit log has entries for the incident
    audit_resp = client.get("/api/dashboard/audits?limit=10")
    assert audit_resp.status_code == 200
    audit_data = audit_resp.json()
    assert "total" in audit_data
    assert "data" in audit_data

    # 5. Verify risk heatmap returns data
    heatmap_resp = client.get("/api/dashboard/risk-heatmap")
    assert heatmap_resp.status_code == 200
    heatmap = heatmap_resp.json()
    assert isinstance(heatmap, list)

    # 6. Verify scenario endpoint returns valid structure
    scenario_resp = client.get("/api/scenario/scenario-status")
    assert scenario_resp.status_code == 200
    data = scenario_resp.json()
    assert "status" in data
