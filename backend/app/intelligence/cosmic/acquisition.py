from datetime import datetime, timezone
import hashlib
from pathlib import Path
import shutil
import threading
from typing import Any, Dict, Literal, Optional
import h5py
import numpy as np
import requests

from app.experiments.tracker import compute_file_sha256
from app.intelligence.datasets.catalog import (
    DATA_PROCESSED_DIR,
    DATA_RAW_DIR,
    GALAXY10_CLASSES,
    OFFICIAL_DATASETS,
)
from app.intelligence.datasets.pipelines import get_manifest, process_galaxy10_decals, stratified_split_indices
from app.intelligence.datasets.validators import validate_galaxy10_decals

EXPECTED_GALAXY10_DECALS_BYTES = 2_735_267_419
EXPECTED_GALAXY10_DECALS_SHA256 = "19aefc477c41bb7f77ff07599a6b82a038dc042f889a111b0d4d98bb755c1571"

EXPECTED_GALAXY10_SDSS_BYTES = 210_234_548
EXPECTED_GALAXY10_SDSS_SHA256 = "969a6b1cefcc36e09fffa86febd2f699a4aa19b837ba0427f01b0bc6ded458af"
GALAXY10_SDSS_URL = "https://zenodo.org/records/10844811/files/Galaxy10.h5?download=1"
GALAXY10_SDSS_DIR = DATA_RAW_DIR / "cosmic" / "galaxy10_sdss"
GALAXY10_SDSS_FILE = GALAXY10_SDSS_DIR / "Galaxy10.h5"

_DOWNLOAD_STATE: Dict[str, Dict[str, Any]] = {
    "decals": {"active": False, "last_error": None},
    "sdss": {"active": False, "last_error": None},
}
_DL_LOCK = threading.Lock()


def _validate_sdss_h5(h5_path: Path) -> Dict[str, Any]:
    with h5py.File(h5_path, "r") as f:
        if "images" not in f or ("ans" not in f and "labels" not in f):
            return {"available": False, "status": "corrupted_hdf5", "error": "Missing images or ans/labels keys"}
        images_ds = f["images"]
        label_key = "ans" if "ans" in f else "labels"
        labels = np.array(f[label_key][:], dtype=np.int64)
        total = int(images_ds.shape[0])
        unique, counts = np.unique(labels, return_counts=True)
        dist = {
            GALAXY10_CLASSES[int(k)] if 0 <= int(k) < len(GALAXY10_CLASSES) else str(int(k)): int(v)
            for k, v in zip(unique, counts)
        }
        return {
            "slug": "galaxy10-sdss",
            "available": True,
            "status": "validated",
            "total_records": total,
            "image_shape": list(images_ds.shape[1:]),
            "class_distribution": dist,
        }


def process_galaxy10_sdss(seed: int = 42) -> Dict[str, Any]:
    if not GALAXY10_SDSS_FILE.exists():
        return {"slug": "galaxy10-sdss", "status": "not_acquired"}
    validation = _validate_sdss_h5(GALAXY10_SDSS_FILE)
    if not validation.get("available"):
        return validation
    with h5py.File(GALAXY10_SDSS_FILE, "r") as f:
        label_key = "ans" if "ans" in f else "labels"
        labels = np.array(f[label_key][:], dtype=np.int64)
    train_idx, val_idx, test_idx = stratified_split_indices(labels, seed=seed)
    out_dir = DATA_PROCESSED_DIR / "galaxy10-sdss"
    out_dir.mkdir(parents=True, exist_ok=True)
    np.savez(out_dir / "splits.npz", train_idx=train_idx, val_idx=val_idx, test_idx=test_idx)
    return {
        "slug": "galaxy10-sdss",
        "processing_status": "processed",
        "number_of_records": int(len(labels)),
        "splits": {"train": int(len(train_idx)), "val": int(len(val_idx)), "test": int(len(test_idx))},
        "validation": validation,
    }


def inspect_galaxy10_sdss_status() -> Dict[str, Any]:
    part_path = GALAXY10_SDSS_FILE.with_suffix(".h5.part")
    state = _DOWNLOAD_STATE["sdss"]
    proc_splits = DATA_PROCESSED_DIR / "galaxy10-sdss" / "splits.npz"
    if not GALAXY10_SDSS_FILE.exists():
        part_bytes = part_path.stat().st_size if part_path.exists() else 0
        status = (
            "downloading"
            if state["active"]
            else "download_failed"
            if state["last_error"]
            else "download_interrupted"
            if part_bytes > 0
            else "not_acquired"
        )
        return {
            "slug": "galaxy10-sdss",
            "name": "Galaxy10 SDSS (Alternative 210 MB)",
            "source_url": "https://zenodo.org/records/10844811",
            "direct_file_url": GALAXY10_SDSS_URL,
            "license": "CC BY 4.0",
            "expected_path": str(GALAXY10_SDSS_FILE),
            "expected_bytes": EXPECTED_GALAXY10_SDSS_BYTES,
            "actual_bytes": 0,
            "partial_bytes": part_bytes,
            "progress_pct": round((part_bytes / EXPECTED_GALAXY10_SDSS_BYTES) * 100.0, 2),
            "file_exists": False,
            "status": status,
            "model_training_available": False,
            "last_error": state["last_error"],
        }

    actual_bytes = GALAXY10_SDSS_FILE.stat().st_size
    sha = compute_file_sha256(GALAXY10_SDSS_FILE)
    if sha != EXPECTED_GALAXY10_SDSS_SHA256:
        return {
            "slug": "galaxy10-sdss",
            "name": "Galaxy10 SDSS (Alternative 210 MB)",
            "source_url": "https://zenodo.org/records/10844811",
            "expected_path": str(GALAXY10_SDSS_FILE),
            "expected_bytes": EXPECTED_GALAXY10_SDSS_BYTES,
            "actual_bytes": actual_bytes,
            "sha256": sha,
            "file_exists": True,
            "status": "acquired_unvalidated",
            "model_training_available": False,
        }
    val = _validate_sdss_h5(GALAXY10_SDSS_FILE)
    is_proc = proc_splits.exists()
    return {
        "slug": "galaxy10-sdss",
        "name": "Galaxy10 SDSS (Alternative 210 MB)",
        "source_url": "https://zenodo.org/records/10844811",
        "direct_file_url": GALAXY10_SDSS_URL,
        "license": "CC BY 4.0",
        "expected_path": str(GALAXY10_SDSS_FILE),
        "expected_bytes": EXPECTED_GALAXY10_SDSS_BYTES,
        "actual_bytes": actual_bytes,
        "sha256": sha,
        "sha256_verified": True,
        "file_exists": True,
        "status": "processed" if is_proc else val.get("status", "validated"),
        "model_training_available": bool(is_proc and val.get("available")),
        "validation": val,
    }


def inspect_galaxy10_status() -> Dict[str, Any]:
    """Inspect Galaxy10 DECaLS (primary) and Galaxy10 SDSS (alternative) independently."""
    spec = OFFICIAL_DATASETS["galaxy10-decals"]
    target_dir = DATA_RAW_DIR / spec.raw_subdir
    h5_path = target_dir / spec.expected_filename
    part_path = h5_path.with_suffix(h5_path.suffix + ".part")
    state = _DOWNLOAD_STATE["decals"]
    sdss_status = inspect_galaxy10_sdss_status()

    if not h5_path.exists():
        part_bytes = part_path.stat().st_size if part_path.exists() else 0
        status = (
            "downloading"
            if state["active"]
            else "download_failed"
            if state["last_error"]
            else "download_interrupted"
            if part_bytes > 0
            else "not_acquired"
        )
        return {
            "slug": spec.slug,
            "name": spec.name,
            "source_url": "https://zenodo.org/records/10845026",
            "direct_file_url": spec.official_url,
            "license": spec.license_name,
            "expected_path": str(h5_path),
            "expected_bytes": EXPECTED_GALAXY10_DECALS_BYTES,
            "actual_bytes": 0,
            "partial_bytes": part_bytes,
            "progress_pct": round((part_bytes / EXPECTED_GALAXY10_DECALS_BYTES) * 100.0, 2),
            "file_exists": False,
            "status": status,
            "model_training_available": False,
            "last_error": state["last_error"],
            "manual_instructions": spec.manual_instructions,
            "sdss_alternative": sdss_status,
            "checked_at": datetime.now(timezone.utc).isoformat(),
        }

    file_bytes = h5_path.stat().st_size
    if file_bytes < EXPECTED_GALAXY10_DECALS_BYTES * 0.90:
        return {
            "slug": spec.slug,
            "name": spec.name,
            "source_url": "https://zenodo.org/records/10845026",
            "direct_file_url": spec.official_url,
            "license": spec.license_name,
            "expected_path": str(h5_path),
            "expected_bytes": EXPECTED_GALAXY10_DECALS_BYTES,
            "actual_bytes": file_bytes,
            "file_exists": True,
            "status": "corrupted_or_truncated",
            "model_training_available": False,
            "manual_instructions": spec.manual_instructions,
            "sdss_alternative": sdss_status,
            "checked_at": datetime.now(timezone.utc).isoformat(),
        }

    sha = compute_file_sha256(h5_path)
    validation = validate_galaxy10_decals()
    manifest = get_manifest("galaxy10-decals")
    proc_splits = DATA_PROCESSED_DIR / "galaxy10-decals" / "splits.npz"
    is_processed = bool(manifest and manifest.get("processing_status") == "processed" and proc_splits.exists())

    return {
        "slug": spec.slug,
        "name": spec.name,
        "source_url": "https://zenodo.org/records/10845026",
        "direct_file_url": spec.official_url,
        "license": spec.license_name,
        "expected_path": str(h5_path),
        "expected_bytes": EXPECTED_GALAXY10_DECALS_BYTES,
        "actual_bytes": file_bytes,
        "sha256": sha,
        "sha256_verified": sha == EXPECTED_GALAXY10_DECALS_SHA256,
        "file_exists": True,
        "status": "processed" if is_processed else validation.get("status", "validated"),
        "model_training_available": bool(is_processed and validation.get("available")),
        "validation": validation,
        "manifest": manifest,
        "sdss_alternative": sdss_status,
        "checked_at": datetime.now(timezone.utc).isoformat(),
    }


def download_galaxy10_resumable(variant: Literal["decals", "sdss"] = "decals", max_retries: int = 3) -> Dict[str, Any]:
    """Resumable HTTP download with disk-space check, .part recovery, SHA-256 verification, and HDF5 processing."""
    if variant == "sdss":
        url = GALAXY10_SDSS_URL
        dest = GALAXY10_SDSS_FILE
        expected_bytes = EXPECTED_GALAXY10_SDSS_BYTES
        expected_sha = EXPECTED_GALAXY10_SDSS_SHA256
    else:
        spec = OFFICIAL_DATASETS["galaxy10-decals"]
        url = "https://zenodo.org/records/10845026/files/Galaxy10_DECals.h5?download=1"
        dest = DATA_RAW_DIR / spec.raw_subdir / spec.expected_filename
        expected_bytes = EXPECTED_GALAXY10_DECALS_BYTES
        expected_sha = EXPECTED_GALAXY10_DECALS_SHA256

    dest.parent.mkdir(parents=True, exist_ok=True)
    part = dest.with_suffix(dest.suffix + ".part")

    if dest.exists() and compute_file_sha256(dest) == expected_sha:
        proc = process_galaxy10_sdss() if variant == "sdss" else process_galaxy10_decals()
        return {"status": "already_acquired", "path": str(dest), "sha256": expected_sha, "processed": proc}

    free_bytes = shutil.disk_usage(dest.parent).free
    if free_bytes < expected_bytes * 1.1:
        raise RuntimeError(f"Insufficient disk space: need {expected_bytes * 1.1 / 1e9:.2f} GB, free {free_bytes / 1e9:.2f} GB")

    _DOWNLOAD_STATE[variant]["active"] = True
    _DOWNLOAD_STATE[variant]["last_error"] = None
    try:
        for attempt in range(1, max_retries + 1):
            try:
                existing = part.stat().st_size if part.exists() else 0
                headers = {"Range": f"bytes={existing}-"} if existing > 0 else {}
                with requests.get(url, headers=headers, stream=True, timeout=(15, 60)) as resp:
                    if resp.status_code == 200 and existing > 0:
                        existing = 0
                        mode = "wb"
                    elif resp.status_code == 206:
                        mode = "ab"
                    elif resp.status_code == 416 and existing >= expected_bytes:
                        break
                    else:
                        resp.raise_for_status()
                        mode = "wb"

                    with open(part, mode) as f:
                        for chunk in resp.iter_content(chunk_size=1024 * 1024):
                            if chunk:
                                f.write(chunk)
                break
            except Exception as exc:
                _DOWNLOAD_STATE[variant]["last_error"] = f"Attempt {attempt} failed: {exc}"
                if attempt == max_retries:
                    raise

        sha = compute_file_sha256(part)
        if sha != expected_sha:
            raise RuntimeError(f"SHA-256 mismatch: expected {expected_sha}, got {sha}")

        part.replace(dest)
        proc = process_galaxy10_sdss() if variant == "sdss" else process_galaxy10_decals()
        return {"status": "completed", "variant": variant, "path": str(dest), "sha256": sha, "processed": proc}
    except Exception as exc:
        _DOWNLOAD_STATE[variant]["last_error"] = str(exc)
        return {"status": "download_failed", "variant": variant, "error": str(exc)}
    finally:
        _DOWNLOAD_STATE[variant]["active"] = False


def start_galaxy10_download_bg(variant: Literal["decals", "sdss"] = "decals") -> Dict[str, Any]:
    with _DL_LOCK:
        if _DOWNLOAD_STATE[variant]["active"]:
            return {"status": "downloading", "variant": variant, "deduplicated": True}
        t = threading.Thread(target=download_galaxy10_resumable, args=(variant,), daemon=True)
        t.start()
        return {"status": "downloading", "variant": variant, "deduplicated": False}
