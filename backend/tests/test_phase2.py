import h5py
import numpy as np
from fastapi.testclient import TestClient

from app.experiments.tracker import list_experiment_details, record_experiment_run
from app.intelligence.common.metrics import eval_classification_metrics, eval_regression_metrics, stratified_split_indices
from app.intelligence.cosmic.engine import Galaxy10HDF5Dataset
from app.intelligence.datasets.validators import validate_dataset
from app.main import app


def test_metrics_and_stratified_split():
    labels = np.array([0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2])
    tr, va, te = stratified_split_indices(labels, seed=42)
    assert len(tr) + len(va) + len(te) == len(labels)
    assert len(set(tr) & set(va)) == 0
    assert len(set(tr) & set(te)) == 0

    cls_m = eval_classification_metrics(np.array([0, 1, 2, 0]), np.array([0, 1, 1, 0]), ["A", "B", "C"])
    assert cls_m["accuracy"] == 0.75
    assert len(cls_m["confusion_matrix"]) == 3

    reg_m = eval_regression_metrics(np.array([1.0, 2.0, 3.0]), np.array([1.0, 2.0, 3.0]))
    assert reg_m["mae"] == 0.0
    assert reg_m["r2"] == 1.0


def test_real_dataset_validators():
    uci = validate_dataset("uci-air-quality")
    assert uci["available"] is True
    assert uci["total_records"] > 9000
    assert uci["quality_score"] > 80.0

    eurosat = validate_dataset("eurosat-rgb")
    assert eurosat["available"] is True
    assert eurosat["total_records"] == 27000
    assert eurosat["quality_score"] == 100.0


def test_cosmic_hdf5_loader_smoke(tmp_path):
    """Smoke test HDF5 dataset loader on a temporary fixture (not reported as research)."""
    from torchvision import transforms

    h5_file = tmp_path / "sample_galaxy10.h5"
    with h5py.File(h5_file, "w") as f:
        f.create_dataset("images", data=np.random.randint(0, 255, size=(6, 64, 64, 3), dtype=np.uint8))
        f.create_dataset("ans", data=np.array([0, 1, 2, 0, 1, 2], dtype=np.int64))

    ds = Galaxy10HDF5Dataset(h5_file, np.array([0, 2, 4]), transforms.ToTensor())
    assert len(ds) == 3
    img_t, lbl = ds[0]
    assert img_t.shape == (3, 64, 64)
    assert lbl == 0


def test_phase2_api_endpoints():
    with TestClient(app) as client:
        ds_resp = client.get("/api/v2/datasets")
        assert ds_resp.status_code == 200
        datasets = ds_resp.json()
        assert len(datasets) == 3

        val_resp = client.post("/api/v2/datasets/uci-air-quality/validate")
        assert val_resp.status_code == 200
        assert val_resp.json()["available"] is True

        exp_resp = client.get("/api/v2/experiments")
        assert exp_resp.status_code == 200
        assert isinstance(exp_resp.json(), list)

        cmp_resp = client.get("/api/v2/experiments/compare/summary")
        assert cmp_resp.status_code == 200
        assert "items" in cmp_resp.json()


def test_experiment_persistence_non_overwrite(tmp_path, monkeypatch):
    import app.experiments.tracker as tracker_mod
    from app.database.session import SessionLocal

    monkeypatch.setattr(tracker_mod, "EXPERIMENTS_RUNS_DIR", tmp_path)
    db = SessionLocal()
    try:
        r1 = record_experiment_run(
            db,
            domain="atmospheric",
            name="Smoke Test 1",
            model_slug="smoke-xgb",
            dataset_slug="uci-air-quality",
            dataset_version="testv1",
            architecture="XGBoost",
            hyperparameters={"n_estimators": 10},
            duration_seconds=0.1,
            metrics={"mae": 0.5, "rmse": 0.7, "r2": 0.8},
            checkpoint_path="models/atmospheric/smoke.json",
            reproducibility={"seed": 42},
        )
        r2 = record_experiment_run(
            db,
            domain="atmospheric",
            name="Smoke Test 2",
            model_slug="smoke-xgb",
            dataset_slug="uci-air-quality",
            dataset_version="testv1",
            architecture="XGBoost",
            hyperparameters={"n_estimators": 20},
            duration_seconds=0.2,
            metrics={"mae": 0.4, "rmse": 0.6, "r2": 0.85},
            checkpoint_path="models/atmospheric/smoke2.json",
            reproducibility={"seed": 43},
        )
        assert r1["run_key"] != r2["run_key"]
        all_runs = list_experiment_details()
        assert len(all_runs) == 2
    finally:
        db.close()
