from pathlib import Path
import tempfile
from fastapi.testclient import TestClient
import h5py
import numpy as np

from app.experiments.tracker import compute_file_sha256, list_experiment_details
from app.intelligence.cosmic.acquisition import _validate_sdss_h5
from app.main import app

client = TestClient(app)


def test_galaxy10_status_and_sdss_processed_and_checkpoints():
    res = client.get("/api/v3/cosmic/galaxy10/status")
    assert res.status_code == 200
    body = res.json()
    assert body["slug"] == "galaxy10-decals"
    assert body["status"] in {"download_interrupted", "not_acquired", "processed"}

    sdss = body["sdss_alternative"]
    assert sdss["slug"] == "galaxy10-sdss"
    assert sdss["status"] == "processed"
    assert sdss["sha256_verified"] is True
    assert sdss["model_training_available"] is True
    assert sdss["validation"]["total_records"] == 21785

    # Verify trained CosmicViTBaseline & CosmicConvAutoencoder checkpoints
    cosmic_runs = [r for r in list_experiment_details() if r.get("dataset_slug") == "galaxy10-sdss"]
    assert len(cosmic_runs) >= 2
    for r in cosmic_runs:
        ckpt = Path(r["checkpoint_path"])
        assert ckpt.exists()
        assert compute_file_sha256(ckpt) == r["checkpoint_sha256"]


def test_controlled_hdf5_validation_fixture():
    with tempfile.TemporaryDirectory() as tmpdir:
        h5_path = Path(tmpdir) / "fixture.h5"
        with h5py.File(h5_path, "w") as f:
            f.create_dataset("images", data=np.zeros((10, 69, 69, 3), dtype=np.uint8))
            f.create_dataset("ans", data=np.arange(10, dtype=np.int64))
        val = _validate_sdss_h5(h5_path)
        assert val["available"] is True
        assert val["total_records"] == 10
        assert len(val["class_distribution"]) == 10
