import numpy as np
from fastapi.testclient import TestClient

from app.intelligence.cosmic.discovery import compute_pca_and_anomalies
from app.intelligence.planetary.indices import compute_spectral_indices_from_bands
from app.intelligence.satellite.mission import propagate_sgp4_missions
from app.main import app


def test_pca_and_unsupervised_anomalies():
    rng = np.random.default_rng(42)
    X = rng.normal(0, 1, size=(20, 6))
    X[0] = np.array([10.0, 10.0, 10.0, 10.0, 10.0, 10.0])  # clear outlier
    res = compute_pca_and_anomalies(X, n_components=3, anomaly_percentile=90.0)
    assert res["n_samples"] == 20
    assert res["anomaly_count"] >= 1
    assert res["points"][0]["is_anomaly"] is True


def test_spectral_indices_computation():
    red = np.array([[10.0, 50.0], [10.0, 50.0]], dtype=np.float32)
    green = np.array([[20.0, 60.0], [20.0, 60.0]], dtype=np.float32)
    nir = np.array([[80.0, 10.0], [80.0, 10.0]], dtype=np.float32)
    swir = np.array([[30.0, 70.0], [30.0, 70.0]], dtype=np.float32)
    idx = compute_spectral_indices_from_bands(red, green, nir, swir)
    assert "NDVI" in idx and "NDWI" in idx and "NBR" in idx and "NDBI" in idx
    assert idx["NDVI"]["vegetation_fraction"] == 0.5


def test_sgp4_propagation():
    res = propagate_sgp4_missions(duration_minutes=30, step_minutes=10)
    assert res["propagation_engine"].startswith("SGP4")
    assert len(res["satellites"]) >= 3
    sat0 = res["satellites"][0]
    assert len(sat0["ground_track"]) == 4
    assert 100.0 < sat0["current_position"]["alt_km"] < 2000.0


def test_phase4_api_endpoints():
    with TestClient(app) as client:
        assert client.get("/api/v4/command-center/summary").status_code == 200
        assert client.get("/api/v4/cosmic/discovery").status_code == 200
        assert client.get("/api/v4/planetary/disaster-intelligence").status_code == 200

        atmo = client.get("/api/v4/atmospheric/anomalies")
        assert atmo.status_code == 200
        assert atmo.json()["available"] is True

        missions = client.get("/api/v4/satellite/missions?duration_minutes=30&step_minutes=10")
        assert missions.status_code == 200
        assert len(missions.json()["satellites"]) >= 3

        graph = client.get("/api/v4/cross-domain/graph")
        assert graph.status_code == 200
        assert graph.json()["graph"]["node_count"] > 0

        sim = client.post(
            "/api/v4/simulation/run",
            json={"scenario": "wildfire_spread", "wind_speed": 15.0, "steps": 6},
        )
        assert sim.status_code == 200
        assert sim.json()["provenance"] == "SIMPLIFIED SCENARIO"

        xai = client.get("/api/v4/explainability/summary")
        assert xai.status_code == 200
        assert len(xai.json()["gradcam_explanations"]) >= 1
