from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def test_health_endpoint():
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"


def test_simulate_sensor_fail():
    res = client.post(
        "/simulate",
        json={"scenario": "SENSOR_FAIL", "fault_tick": 3, "adc_raw": 9999},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["scenario"] == "SENSOR_FAIL"
    assert data["final_state"] == "FAULT_SAFE"


def test_invalid_scenario_rejected():
    res = client.post("/simulate", json={"scenario": "INVALID_MODE"})
    assert res.status_code == 422


def test_state_endpoint():
    res = client.get("/state")
    assert res.status_code == 200
