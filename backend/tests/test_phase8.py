from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_phase8_atmospheric_and_anomaly_and_vit_validation():
    atmo = client.get("/api/v8/validation/atmospheric")
    assert atmo.status_code == 200
    abody = atmo.json()
    assert len(abody["multi_seed_summary"]) >= 2
    assert abody["rolling_origin"]["status"] == "completed"
    assert len(abody["rolling_origin"]["windows"]) == 3
    assert abody["robustness"]["status"] == "completed"
    assert len(abody["robustness"]["gaussian_perturbation"]) == 4

    anom = client.get("/api/v8/validation/anomalies")
    assert anom.status_code == 200
    assert anom.json()["status"] == "completed"
    assert len(anom.json()["threshold_sweep"]) == 3

    vit = client.get("/api/v8/validation/planetary-vit")
    assert vit.status_code == 200
    vbody = vit.json()
    assert vbody["controlled_eval_split"] is True
    assert len(vbody["runs"]) >= 2


def test_phase8_publication_and_exports_and_compat():
    wb = client.get("/api/v7/workbench/overview").json()
    run_key = wb["experiments"][0]["run_key"]

    pub = client.get(f"/api/v8/publication/experiment/{run_key}")
    assert pub.status_code == 200
    assert pub.json()["experiment"]["run_key"] == run_key

    md = client.get(f"/api/v8/publication/export/{run_key}?fmt=markdown")
    assert md.status_code == 200
    assert run_key in md.text

    csv_res = client.get(f"/api/v8/publication/export/{run_key}?fmt=csv")
    assert csv_res.status_code == 200
    assert "run_key,domain,architecture" in csv_res.text

    assert client.get("/api/v1/health").status_code == 200
    assert client.get("/api/v6/sources").status_code == 200
    assert client.get("/api/v7/workbench/overview").status_code == 200
