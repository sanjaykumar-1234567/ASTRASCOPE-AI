from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_phase9_dataset_audit_and_operations_overview():
    audit = client.get("/api/v9/datasets/audit")
    assert audit.status_code == 200
    abody = audit.json()
    assert len(abody["completed_datasets"]) >= 2
    assert len(abody["manual_acquisition_required"]) >= 2

    ops = client.get("/api/v9/operations/overview")
    assert ops.status_code == 200
    obody = ops.json()
    assert len(obody["schedules"]) >= 5
    assert obody["inference_count"] >= 2
    assert obody["event_count"] >= 1


def test_phase9_inference_gating_and_event_review_and_agent():
    # Cosmic inference must reject cleanly while Galaxy10 is unacquired
    bad_inf = client.post("/api/v9/inference/run", json={"domain": "cosmic"})
    assert bad_inf.status_code == 400

    # Atmospheric inference succeeds with real checkpoint
    atmo_inf = client.post("/api/v9/inference/run", json={"domain": "atmospheric"})
    assert atmo_inf.status_code == 200
    assert atmo_inf.json()["inference_uid"].startswith("inf-")

    # Event review persists
    ops = client.get("/api/v9/operations/overview").json()
    ev_uid = ops["events"][0]["event_uid"]
    rev = client.post(f"/api/v9/events/{ev_uid}/review", json={"review_status": "acknowledged"})
    assert rev.status_code == 200
    assert rev.json()["review_status"] == "acknowledged"

    # Research Agent produces traceable investigation
    inv = client.post("/api/v9/agent/investigate", json={"query": "Investigate atmospheric events and dataset readiness"})
    assert inv.status_code == 200
    ibody = inv.json()
    assert ibody["investigation_uid"].startswith("inv-")
    assert len(ibody["findings"]) >= 3
    assert len(ibody["evidence_refs"]) >= 3

    invs = client.get("/api/v9/agent/investigations")
    assert invs.status_code == 200
    assert invs.json()["total"] >= 1


def test_phase9_backward_compatibility():
    assert client.get("/api/v1/health").status_code == 200
    assert client.get("/api/v6/sources").status_code == 200
    assert client.get("/api/v7/workbench/overview").status_code == 200
    assert client.get("/api/v8/validation/atmospheric").status_code == 200
