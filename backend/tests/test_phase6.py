import io
import json
from fastapi.testclient import TestClient

from app.intelligence.satellite.mission import _split_antimeridian_segments, propagate_sgp4_missions
from app.main import app

client = TestClient(app)


def test_sgp4_antimeridian_split_and_bounds():
    track = [
        {"lon": 175.0, "lat": 10.0},
        {"lon": 179.0, "lat": 12.0},
        {"lon": -178.0, "lat": 14.0},
        {"lon": -174.0, "lat": 16.0},
    ]
    segments = _split_antimeridian_segments(track)
    assert len(segments) == 2
    assert segments[0][-1][0] == 180.0
    assert segments[1][0][0] == -180.0

    missions = propagate_sgp4_missions(duration_minutes=30, step_minutes=5)
    assert len(missions["satellites"]) >= 1
    for sat in missions["satellites"]:
        assert "ground_track_segments" in sat
        assert "footprint_polygon" in sat
        for pt in sat["ground_track"]:
            assert -90.0 <= pt["lat"] <= 90.0
            assert -180.0 <= pt["lon"] <= 180.0
            assert pt["alt_km"] > 0


def test_phase6_sources_and_provenance():
    res = client.get("/api/v6/sources")
    assert res.status_code == 200
    body = res.json()
    assert body["total"] >= 8
    ids = {s["source_id"] for s in body["sources"]}
    assert {"nasa_gibs", "copernicus_stac", "sdss_dr18", "open_meteo", "nasa_3d_resources"}.issubset(ids)

    bad = client.post("/api/v6/sources/does_not_exist/check")
    assert bad.status_code == 404

    prov = client.get("/api/v6/provenance")
    assert prov.status_code == 200
    pbody = prov.json()
    assert "records" in pbody
    assert "analytics" in pbody


def test_phase6_geojson_ingestion_and_validation():
    bad_geo = io.BytesIO(b'{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"Point","coordinates":[250, 10]}}]}')
    bad_res = client.post(
        "/api/v6/geospatial/ingest",
        files={"file": ("bad.geojson", bad_geo, "application/geo+json")},
        data={"dataset_name": "Bad Coords"},
    )
    assert bad_res.status_code == 400

    valid_geo = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {"name": "Test AOI"},
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [[[-105.3, 40.0], [-105.2, 40.0], [-105.2, 40.1], [-105.3, 40.1], [-105.3, 40.0]]],
                },
            }
        ],
    }
    res = client.post(
        "/api/v6/geospatial/ingest",
        files={"file": ("aoi.geojson", io.BytesIO(json.dumps(valid_geo).encode("utf-8")), "application/geo+json")},
        data={"dataset_name": "Phase6 Test AOI", "source": "Pytest", "license_name": "CC0"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["crs"] == "EPSG:4326 (WGS84)"
    assert len(data["sha256_checksum"]) == 64

    fetch = client.get(f"/api/v6/geospatial/geojson/{data['record_uid']}")
    assert fetch.status_code == 200
    assert fetch.json()["dataset_name"] == "Phase6 Test AOI"


def test_phase6_digital_twin_and_external_catalog_and_compat():
    save_res = client.post(
        "/api/v6/digital-twin/configs",
        json={
            "name": "Phase6 Test Twin",
            "target_module": "atmospheric-3d-lab",
            "config": {"opacity": 0.8, "layers": ["temperature", "wind"]},
        },
    )
    assert save_res.status_code == 200
    assert save_res.json()["twin_uid"].startswith("twin-")

    list_res = client.get("/api/v6/digital-twin/configs?target_module=atmospheric-3d-lab")
    assert list_res.status_code == 200
    assert any(c["name"] == "Phase6 Test Twin" for c in list_res.json()["configs"])

    cat = client.get("/api/v6/external-assets/catalog")
    assert cat.status_code == 200
    assert cat.json()["total"] >= 3

    meta = client.get("/api/v1/metadata")
    assert meta.status_code == 200
    assert meta.json()["version"] == "6.0.0"
