from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_read_root():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"

def test_list_incidents():
    response = client.get("/api/incidents")
    assert response.status_code == 200
    assert isinstance(response.json(), list)

def test_list_approvals():
    response = client.get("/api/approvals")
    assert response.status_code == 200
    assert isinstance(response.json(), list)

def test_dashboard_summary():
    response = client.get("/api/dashboard/summary")
    assert response.status_code == 200
    assert "global_health_score" in response.json()
    assert "monthly_saved_dollars" in response.json()

def test_mcp_tools():
    response = client.get("/api/mcp/tools")
    assert response.status_code == 200
    assert "tools" in response.json()
    assert len(response.json()["tools"]) > 0
