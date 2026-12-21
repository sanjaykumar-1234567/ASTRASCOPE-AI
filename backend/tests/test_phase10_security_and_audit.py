import io
from pathlib import Path
import sqlite3
import tempfile
from fastapi.testclient import TestClient

from app.experiments.tracker import compute_file_sha256, list_experiment_details
from app.main import app

client = TestClient(app)


def test_security_path_traversal_and_upload_validation():
    # Path traversal attempts on asset/publication/geojson endpoints
    r1 = client.get("/api/v5/assets/..%2F..%2Fetc%2Fpasswd/file")
    assert r1.status_code in (400, 404)

    r2 = client.get("/api/v6/geospatial/geojson/..%2F..%2Fastrascope.db")
    assert r2.status_code in (400, 404)

    r3 = client.get("/api/v8/publication/export/..%2F..%2Fsecret?fmt=json")
    assert r3.status_code in (400, 404)

    # Disallowed executable upload rejected
    bad_upload = client.post(
        "/api/v5/assets/upload",
        files={"file": ("malware.exe", io.BytesIO(b"MZ\x90\x00"), "application/octet-stream")},
        data={"name": "Bad Upload", "category": "Custom Models"},
    )
    assert bad_upload.status_code == 400


def test_sqlite_backup_and_restore_integrity():
    db_path = Path(__file__).resolve().parents[1] / "astrascope.db"
    assert db_path.exists()

    with tempfile.TemporaryDirectory() as tmpdir:
        backup_path = Path(tmpdir) / "astrascope_backup.db"
        src = sqlite3.connect(str(db_path))
        dst = sqlite3.connect(str(backup_path))
        src.backup(dst)
        src.close()

        tables_src = {
            row[0]
            for row in sqlite3.connect(str(db_path))
            .execute("SELECT name FROM sqlite_master WHERE type='table'")
            .fetchall()
        }
        tables_dst = {
            row[0]
            for row in dst.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
        }
        dst.close()
        assert tables_src == tables_dst
        assert {"datasets", "experiment_runs", "scientific_assets", "dataset_provenance_records", "scientific_event_records"}.issubset(tables_dst)


def test_checkpoint_sha256_integrity_and_eurosat_inference():
    runs = list_experiment_details()
    verified_count = 0
    for r in runs:
        ckpt = r.get("checkpoint_path")
        expected_sha = r.get("checkpoint_sha256")
        is_p7_p8 = r.get("dataset_version") == "1.1-causal-no-target-leak" or r.get("model_slug") == "planetary-landcover-vit"
        if is_p7_p8 and ckpt and expected_sha and Path(ckpt).exists():
            actual = compute_file_sha256(ckpt)
            assert actual == expected_sha, f"Checksum mismatch for {r['run_key']}"
            verified_count += 1
    assert verified_count >= 5

    samples_res = client.get("/api/v2/datasets/eurosat-rgb/samples?limit=2")
    assert samples_res.status_code == 200
    samples = samples_res.json().get("samples", [])
    assert len(samples) >= 1

    pred_res = client.post("/api/v2/predict/planetary", json={"filepath": samples[0]["filepath"]})
    assert pred_res.status_code == 200
    pred = pred_res.json()
    assert pred["predicted_class"]
    assert 0.0 <= pred["confidence"] <= 1.0
    assert pred["gradcam_data_uri"].startswith("data:image/png;base64,")
