from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_phase7_workbench_geospatial_cosmic_atmospheric_endpoints():
    wb = client.get("/api/v7/workbench/overview")
    assert wb.status_code == 200
    body = wb.json()
    assert "hardware" in body
    assert body["total_experiments"] >= 1

    geo = client.get("/api/v7/geospatial/summary")
    assert geo.status_code == 200
    gbody = geo.json()
    assert gbody["segmentation_readiness"]["ready"] is False
    assert gbody["segmentation_readiness"]["status"] == "no_pixel_masks_available"

    cos = client.get("/api/v7/cosmic/summary")
    assert cos.status_code == 200
    assert "galaxy10" in cos.json()

    atmo = client.get("/api/v7/atmospheric/summary?horizon=1h")
    assert atmo.status_code == 200
    assert atmo.json()["domain"] == "atmospheric"


def test_phase7_anomalies_and_xai_and_promotion():
    anom = client.get("/api/v7/anomalies/benchmark")
    assert anom.status_code == 200
    abody = anom.json()
    assert abody["atmospheric"]["status"] == "completed"
    assert len(abody["atmospheric"]["model_summary"]) == 4
    assert abody["planetary"]["status"] == "completed"

    xai = client.get("/api/v7/explainability/research")
    assert xai.status_code == 200
    xbody = xai.json()
    assert xbody["atmospheric_xai"]["status"] == "completed"
    assert len(xbody["atmospheric_xai"]["permutation_importance"]) >= 5
    assert len(xbody["atmospheric_xai"]["feature_ablation"]) >= 3

    # Test promotion endpoint
    wb = client.get("/api/v7/workbench/overview").json()
    first_key = wb["experiments"][0]["run_key"]
    promo = client.post(
        "/api/v7/workbench/promote",
        json={"run_key": first_key, "stage": "staging", "notes": "Pytest verification"},
    )
    assert promo.status_code == 200
    assert promo.json()["stage"] == "staging"


def test_phase7_preserves_prior_versions():
    assert client.get("/api/v1/health").status_code == 200
    assert client.get("/api/v6/sources").status_code == 200
