import numpy as np
import pandas as pd
import tifffile
import torch
from fastapi.testclient import TestClient

from app.api.telemetry import telemetry_hub
from app.intelligence.atmospheric.reliability import RELIABILITY_DIR, build_strictly_causal_dataset
from app.intelligence.cosmic.acquisition import inspect_galaxy10_status
from app.intelligence.planetary.change_detection import detect_bitemporal_change
from app.intelligence.planetary.geospatial import inspect_geotiff
from app.intelligence.planetary.segmentation import (
    PlanetaryUNet,
    check_segmentation_readiness,
    compute_segmentation_metrics,
)
from app.main import app


def _write_test_geotiff(path, arr, epsg=32632, x0=500000.0, y0=5000000.0, scale=10.0):
    extratags = [
        (33550, "d", 3, (scale, scale, 0.0), True),
        (33922, "d", 6, (0.0, 0.0, 0.0, x0, y0, 0.0), True),
        (34735, "H", 8, (1, 1, 0, 1, 3072, 0, 1, epsg), True),
    ]
    tifffile.imwrite(path, arr, extratags=extratags)


def test_galaxy10_acquisition_status():
    st = inspect_galaxy10_status()
    assert st["slug"] == "galaxy10-decals"
    assert "source_url" in st


def test_geotiff_metadata_and_change_detection(tmp_path):
    before_p = tmp_path / "before.tif"
    after_p = tmp_path / "after.tif"
    other_crs_p = tmp_path / "other_crs.tif"
    far_p = tmp_path / "far.tif"

    img1 = np.full((32, 32, 3), 50, dtype=np.uint8)
    img2 = np.full((32, 32, 3), 50, dtype=np.uint8)
    img2[:16, :16, :] = 220  # 25% of pixels changed

    _write_test_geotiff(before_p, img1, epsg=32632, x0=500000.0, y0=5000000.0, scale=10.0)
    _write_test_geotiff(after_p, img2, epsg=32632, x0=500000.0, y0=5000000.0, scale=10.0)
    _write_test_geotiff(other_crs_p, img2, epsg=4326, x0=9.0, y0=45.0, scale=0.001)
    _write_test_geotiff(far_p, img2, epsg=32632, x0=600000.0, y0=5000000.0, scale=10.0)

    meta = inspect_geotiff(before_p, acquisition_date="2026-01-01")
    assert meta["crs"] == "EPSG:32632"
    assert meta["is_georeferenced"] is True
    assert meta["width"] == 32 and meta["height"] == 32 and meta["bands"] == 3

    # Compatible change detection
    res = detect_bitemporal_change(before_p, after_p, "2026-01-01", "2026-06-01", change_threshold=0.20)
    assert res["status"] == "completed"
    assert res["changed_percentage"] == 25.0
    assert res["changed_area_m2"] == 256 * 100.0

    # CRS mismatch rejected
    bad_crs = detect_bitemporal_change(before_p, other_crs_p)
    assert bad_crs["status"] == "incompatible_observations"

    # Non-overlapping bounds rejected
    bad_bounds = detect_bitemporal_change(before_p, far_p)
    assert bad_bounds["status"] == "incompatible_observations"


def test_segmentation_readiness_and_unet_smoke():
    st = check_segmentation_readiness()
    assert st["ready"] is False
    assert st["status"] == "no_pixel_masks_available"

    net = PlanetaryUNet(in_channels=3, num_classes=4, base_ch=8)
    out = net(torch.randn(1, 3, 32, 32))
    assert out.shape == (1, 4, 32, 32)

    seg_m = compute_segmentation_metrics(np.array([[0, 1], [1, 2]]), np.array([[0, 1], [0, 2]]), ["A", "B", "C"])
    assert 0.0 <= seg_m["mean_iou"] <= 1.0
    assert 0.0 <= seg_m["mean_dice"] <= 1.0


def test_atmospheric_causal_horizon_alignment():
    prep = build_strictly_causal_dataset()
    assert prep["available"] is True
    train_df = pd.read_csv(RELIABILITY_DIR / "train.csv")
    # Verify target_h1 at row i equals CO(GT) at row i+1 (when consecutive 1h steps)
    ts = pd.to_datetime(train_df["timestamp"])
    for i in range(50):
        if (ts.iloc[i + 1] - ts.iloc[i]).total_seconds() == 3600:
            assert np.isclose(train_df["target_h1"].iloc[i], train_df["CO(GT)"].iloc[i + 1])
            break


def test_phase3_api_and_websocket():
    ev = telemetry_hub.build_event(
        domain="atmospheric",
        event_type="atmospheric_observation",
        source="pytest",
        provenance="historical_replay",
        payload={"CO_GT": 1.2},
    )
    assert ev["provenance"] == "historical_replay"

    with TestClient(app) as client:
        assert client.get("/api/v3/cosmic/galaxy10/status").status_code == 200
        assert client.get("/api/v3/planetary/geospatial/rasters").status_code == 200
        assert client.get("/api/v3/planetary/segmentation/status").status_code == 200
        cmp_resp = client.get("/api/v3/benchmarks/compare")
        assert cmp_resp.status_code == 200
        assert "comparability_warnings" in cmp_resp.json()

        with client.websocket_connect("/ws/telemetry") as ws:
            ack = ws.receive_json()
            assert ack["type"] == "connection_ack"
            assert ack["provenance"] == "real"
            ws.send_text("ping")
            echo = ws.receive_json()
            assert echo["type"] == "echo_ack"
