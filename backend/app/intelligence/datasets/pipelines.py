import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List
import h5py
import numpy as np
import pandas as pd

from app.intelligence.common.metrics import stratified_split_indices

from app.intelligence.datasets.catalog import (
    DATA_PROCESSED_DIR,
    DATA_RAW_DIR,
    EUROSAT_CLASSES,
    GALAXY10_CLASSES,
    OFFICIAL_DATASETS,
)
from app.intelligence.datasets.validators import (
    _find_eurosat_root,
    validate_dataset,
)


def _compute_version_hash(payload: Dict[str, Any]) -> str:
    encoded = json.dumps(payload, sort_keys=True).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()[:12]


def _write_manifest(slug: str, manifest: Dict[str, Any]) -> Path:
    out_dir = DATA_PROCESSED_DIR / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = out_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest_path


def get_manifest(slug: str) -> Dict[str, Any] | None:
    manifest_path = DATA_PROCESSED_DIR / slug / "manifest.json"
    if not manifest_path.exists():
        return None
    return json.loads(manifest_path.read_text(encoding="utf-8"))


def process_uci_air_quality(target_col: str = "CO(GT)") -> Dict[str, Any]:
    spec = OFFICIAL_DATASETS["uci-air-quality"]
    validation = validate_dataset(spec.slug)
    if not validation.get("available"):
        return {"slug": spec.slug, "status": "blocked_not_downloaded", "validation": validation}

    csv_path = DATA_RAW_DIR / spec.raw_subdir / "AirQualityUCI.csv"
    df = pd.read_csv(csv_path, sep=";", decimal=",")
    df = df.dropna(axis=1, how="all").dropna(axis=0, how="all")
    df["timestamp"] = pd.to_datetime(
        df["Date"].astype(str) + " " + df["Time"].astype(str).str.replace(".", ":", regex=False),
        format="%d/%m/%Y %H:%M:%S",
        errors="coerce",
    )
    df = df.dropna(subset=["timestamp"]).drop_duplicates(subset=["timestamp"]).sort_values("timestamp").reset_index(drop=True)

    sensor_cols = [c for c in df.columns if c not in {"Date", "Time", "timestamp"}]
    for col in sensor_cols:
        df[col] = pd.to_numeric(df[col], errors="coerce").replace(-200.0, np.nan)

    # Drop columns with > 80% missing (e.g. NMHC(GT) in UCI Air Quality)
    kept_cols: List[str] = []
    dropped_cols: List[str] = []
    for col in sensor_cols:
        if df[col].isna().mean() > 0.80:
            dropped_cols.append(col)
        else:
            kept_cols.append(col)

    df = df[["timestamp"] + kept_cols].copy()
    # Forward-fill only (no future leakage) and drop remaining leading NaNs
    df[kept_cols] = df[kept_cols].ffill()
    df = df.dropna(subset=[target_col] + kept_cols).reset_index(drop=True)

    # Temporal cyclical features
    df["hour_sin"] = np.sin(2 * np.pi * df["timestamp"].dt.hour / 24.0)
    df["hour_cos"] = np.cos(2 * np.pi * df["timestamp"].dt.hour / 24.0)
    df["dow_sin"] = np.sin(2 * np.pi * df["timestamp"].dt.day_of_week / 7.0)
    df["dow_cos"] = np.cos(2 * np.pi * df["timestamp"].dt.day_of_week / 7.0)

    # Lag features (strictly causal: past observations only)
    for lag in [1, 3, 6, 12, 24]:
        df[f"{target_col}_lag_{lag}h"] = df[target_col].shift(lag)
    df[f"{target_col}_roll_mean_6h"] = df[target_col].shift(1).rolling(6).mean()
    df[f"{target_col}_roll_std_6h"] = df[target_col].shift(1).rolling(6).std()

    # Multi-horizon targets (1h ahead default, plus 6h ahead)
    df["target_t_plus_1h"] = df[target_col]
    df["target_t_plus_6h"] = df[target_col].shift(-5)
    df = df.dropna().reset_index(drop=True)

    # Chronological 70 / 15 / 15 split (prevents temporal leakage)
    n = len(df)
    train_end = int(n * 0.70)
    val_end = int(n * 0.85)

    out_dir = DATA_PROCESSED_DIR / spec.slug
    out_dir.mkdir(parents=True, exist_ok=True)
    df.iloc[:train_end].to_csv(out_dir / "train.csv", index=False)
    df.iloc[train_end:val_end].to_csv(out_dir / "val.csv", index=False)
    df.iloc[val_end:].to_csv(out_dir / "test.csv", index=False)

    feature_cols = [
        c for c in df.columns
        if c not in {"timestamp", target_col, "target_t_plus_1h", "target_t_plus_6h"}
    ]
    manifest = {
        "dataset_name": spec.name,
        "slug": spec.slug,
        "domain": spec.domain,
        "source": spec.source_name,
        "official_url": spec.official_url,
        "license": spec.license_name,
        "acquisition_date": datetime.now(timezone.utc).isoformat(),
        "version": _compute_version_hash({"records": n, "features": feature_cols, "target": target_col}),
        "number_of_records": n,
        "splits": {"train": train_end, "val": val_end - train_end, "test": n - val_end},
        "split_strategy": "chronological_70_15_15_no_shuffle",
        "target_column": target_col,
        "features": feature_cols,
        "dropped_high_missing_columns": dropped_cols,
        "classes": [],
        "data_quality_results": validation,
        "processing_status": "processed",
    }
    _write_manifest(spec.slug, manifest)
    return manifest


def process_eurosat_rgb(seed: int = 42) -> Dict[str, Any]:
    spec = OFFICIAL_DATASETS["eurosat-rgb"]
    validation = validate_dataset(spec.slug)
    if not validation.get("available"):
        return {"slug": spec.slug, "status": "blocked_not_downloaded", "validation": validation}

    root = _find_eurosat_root(DATA_RAW_DIR / spec.raw_subdir)
    assert root is not None

    records = []
    for idx, cls_name in enumerate(EUROSAT_CLASSES):
        cls_dir = root / cls_name
        if not cls_dir.is_dir():
            continue
        for p in sorted(cls_dir.iterdir()):
            if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".tif", ".tiff"}:
                records.append({"filepath": str(p), "label": idx, "class_name": cls_name})

    df = pd.DataFrame(records)
    tr_i, va_i, te_i = stratified_split_indices(df["label"].values, seed=seed)
    train_df = df.iloc[tr_i].assign(split="train")
    val_df = df.iloc[va_i].assign(split="val")
    test_df = df.iloc[te_i].assign(split="test")
    split_df = pd.concat([train_df, val_df, test_df], ignore_index=True)

    out_dir = DATA_PROCESSED_DIR / spec.slug
    out_dir.mkdir(parents=True, exist_ok=True)
    split_df.to_csv(out_dir / "splits.csv", index=False)

    manifest = {
        "dataset_name": spec.name,
        "slug": spec.slug,
        "domain": spec.domain,
        "source": spec.source_name,
        "official_url": spec.official_url,
        "license": spec.license_name,
        "acquisition_date": datetime.now(timezone.utc).isoformat(),
        "version": _compute_version_hash({"records": len(df), "seed": seed, "classes": EUROSAT_CLASSES}),
        "number_of_records": int(len(df)),
        "splits": {"train": int(len(train_df)), "val": int(len(val_df)), "test": int(len(test_df))},
        "split_strategy": "stratified_70_15_15",
        "features": ["RGB_image_64x64x3"],
        "classes": EUROSAT_CLASSES,
        "augmentation_config": {"train": ["RandomHorizontalFlip", "RandomVerticalFlip", "RandomRotation(15)"], "eval": ["Resize", "Normalize"]},
        "data_quality_results": validation,
        "processing_status": "processed",
    }
    _write_manifest(spec.slug, manifest)
    return manifest


def process_galaxy10_decals(seed: int = 42) -> Dict[str, Any]:
    spec = OFFICIAL_DATASETS["galaxy10-decals"]
    validation = validate_dataset(spec.slug)
    if not validation.get("available"):
        return {"slug": spec.slug, "status": "blocked_not_downloaded", "validation": validation}

    h5_path = DATA_RAW_DIR / spec.raw_subdir / spec.expected_filename
    with h5py.File(h5_path, "r") as f:
        label_key = "ans" if "ans" in f else "labels"
        labels = np.array(f[label_key][:], dtype=np.int64)

    train_idx, val_idx, test_idx = stratified_split_indices(labels, seed=seed)

    # Inverse-frequency class weights for class balancing
    counts = np.bincount(labels[train_idx], minlength=len(GALAXY10_CLASSES)).astype(np.float64)
    counts[counts == 0] = 1.0
    class_weights = (len(train_idx) / (len(GALAXY10_CLASSES) * counts)).round(4).tolist()

    out_dir = DATA_PROCESSED_DIR / spec.slug
    out_dir.mkdir(parents=True, exist_ok=True)
    np.savez(out_dir / "splits.npz", train_idx=train_idx, val_idx=val_idx, test_idx=test_idx)

    manifest = {
        "dataset_name": spec.name,
        "slug": spec.slug,
        "domain": spec.domain,
        "source": spec.source_name,
        "official_url": spec.official_url,
        "license": spec.license_name,
        "acquisition_date": datetime.now(timezone.utc).isoformat(),
        "version": _compute_version_hash({"records": int(len(labels)), "seed": seed}),
        "number_of_records": int(len(labels)),
        "splits": {"train": int(len(train_idx)), "val": int(len(val_idx)), "test": int(len(test_idx))},
        "split_strategy": "stratified_70_15_15",
        "class_weights": class_weights,
        "features": ["RGB_image_256x256x3"],
        "classes": GALAXY10_CLASSES,
        "augmentation_config": {"train": ["RandomHorizontalFlip", "RandomVerticalFlip", "RandomRotation(180)"], "eval": ["Resize", "Normalize"]},
        "data_quality_results": validation,
        "processing_status": "processed",
    }
    _write_manifest(spec.slug, manifest)
    return manifest


def process_dataset(slug: str) -> Dict[str, Any]:
    if slug == "uci-air-quality":
        return process_uci_air_quality()
    if slug == "eurosat-rgb":
        return process_eurosat_rgb()
    if slug == "galaxy10-decals":
        return process_galaxy10_decals()
    raise ValueError(f"Unsupported dataset slug: {slug}")
