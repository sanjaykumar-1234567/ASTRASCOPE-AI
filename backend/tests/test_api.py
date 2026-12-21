from fastapi.testclient import TestClient
from app.main import app


def test_health_endpoint():
    with TestClient(app) as client:
        response = client.get("/api/v1/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["service"] == "ASTRASCOPE AI"
        assert data["database_connected"] is True


def test_metadata_endpoint():
    with TestClient(app) as client:
        response = client.get("/api/v1/metadata")
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "ASTRASCOPE AI"
        assert data["websocket_ready"] is True
        assert len(data["domains"]) == 3


def test_datasets_and_domain_filter():
    with TestClient(app) as client:
        response = client.get("/api/v1/datasets")
        assert response.status_code == 200
        all_datasets = response.json()
        assert len(all_datasets) >= 4

        cosmic_resp = client.get("/api/v1/datasets?domain=cosmic")
        assert cosmic_resp.status_code == 200
        cosmic = cosmic_resp.json()
        assert len(cosmic) >= 1
        assert all(item["domain"] == "cosmic" for item in cosmic)


def test_models_endpoint_no_fake_metrics():
    from pathlib import Path
    with TestClient(app) as client:
        response = client.get("/api/v1/models")
        assert response.status_code == 200
        models = response.json()
        assert len(models) >= 3
        by_slug = {m["slug"]: m for m in models}
        for scaffold_slug in ("cosmic-morphology-cnn", "planetary-landcover-unet", "atmospheric-aqi-xgb"):
            assert by_slug[scaffold_slug]["status"] == "untrained_scaffold"
        for m in models:
            if m["status"].startswith("trained"):
                assert Path(m["artifact_path"]).exists()


def test_experiments_endpoint():
    with TestClient(app) as client:
        response = client.get("/api/v1/experiments")
        assert response.status_code == 200
        experiments = response.json()
        assert len(experiments) >= 2
        assert all(exp["status"] in {"planned", "completed"} for exp in experiments)


def test_visualizations_config_endpoint():
    with TestClient(app) as client:
        response = client.get("/api/v1/visualizations/config")
        assert response.status_code == 200
        payload = response.json()
        assert len(payload["items"]) == 4
        types = {item["visualization_type"] for item in payload["items"]}
        assert types == {"earth", "celestial", "atmosphere", "satellite"}


def test_websocket_telemetry_scaffold():
    with TestClient(app) as client:
        with client.websocket_connect("/ws/telemetry") as ws:
            ack = ws.receive_json()
            assert ack["type"] == "connection_ack"
            ws.send_text("ping")
            echo = ws.receive_json()
            assert echo["type"] == "echo_ack"
            assert echo["received"] == "ping"
