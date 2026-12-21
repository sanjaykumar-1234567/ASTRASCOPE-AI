from pathlib import Path
from typing import Any, Dict, List, Optional
import h5py
import numpy as np
import pandas as pd
from PIL import Image

from app.intelligence.datasets.catalog import (
    DATA_RAW_DIR,
    EUROSAT_CLASSES,
    GALAXY10_CLASSES,
    OFFICIAL_DATASETS,
)


def _find_eurosat_root(base_dir: Path) -> Optional[Path]:
    for candidate in [
        base_dir / "eurosat" / "2750",
        base_dir / "EuroSAT_RGB",
        base_dir / "2750",
        base_dir,
    ]:
        if candidate.exists() and any((candidate / c).is_dir() for c in EUROSAT_CLASSES):
            return candidate
    return None


def validate_galaxy10_decals() -> Dict[str, Any]:
    spec = OFFICIAL_DATASETS["galaxy10-decals"]
    h5_path = DATA_RAW_DIR / spec.raw_subdir / spec.expected_filename
    if not h5_path.exists():
        return {
            "slug": spec.slug,
            "available": False,
            "status": "not_downloaded",
            "quality_score": None,
            "manual_instructions": spec.manual_instructions,
        }

    with h5py.File(h5_path, "r") as f:
        keys = list(f.keys())
        label_key = "ans" if "ans" in f else "labels"
        if "images" not in f or label_key not in f:
            return {
                "slug": spec.slug,
                "available": True,
                "status": "invalid_schema",
                "keys": keys,
                "quality_score": 0.0,
            }

        images_ds = f["images"]
        labels = np.array(f[label_key][:], dtype=np.int64)
        total_records = int(images_ds.shape[0])
        shape = list(images_ds.shape)

        unique, counts = np.unique(labels, return_counts=True)
        class_distribution = {
            GALAXY10_CLASSES[int(k)] if 0 <= int(k) < len(GALAXY10_CLASSES) else str(k): int(v)
            for k, v in zip(unique, counts)
        }
        invalid_labels = int(np.sum((labels < 0) | (labels >= len(GALAXY10_CLASSES))))

        # Sample up to 300 images evenly to check for NaNs or zero-variance corrupted frames
        sample_idx = np.linspace(0, max(0, total_records - 1), min(300, total_records), dtype=int)
        corrupted = 0
        for idx in sample_idx:
            arr = images_ds[int(idx)]
            if np.isnan(arr).any() or np.std(arr) == 0:
                corrupted += 1

        checked = len(sample_idx)
        corruption_rate = (corrupted / checked) if checked > 0 else 0.0
        invalid_label_rate = (invalid_labels / total_records) if total_records > 0 else 0.0
        quality_score = round(max(0.0, 100.0 * (1.0 - corruption_rate - invalid_label_rate)), 2)

        return {
            "slug": spec.slug,
            "available": True,
            "status": "validated",
            "total_records": total_records,
            "image_shape": shape[1:] if len(shape) > 1 else shape,
            "class_distribution": class_distribution,
            "missing_or_invalid_labels": invalid_labels,
            "sampled_corrupted_images": corrupted,
            "sampled_checked": checked,
            "quality_score": quality_score,
            "quality_formula": "100 * (1 - sampled_corruption_rate - invalid_label_rate)",
        }


def validate_eurosat_rgb() -> Dict[str, Any]:
    spec = OFFICIAL_DATASETS["eurosat-rgb"]
    base_dir = DATA_RAW_DIR / spec.raw_subdir
    root = _find_eurosat_root(base_dir)
    if root is None:
        return {
            "slug": spec.slug,
            "available": False,
            "status": "not_downloaded",
            "quality_score": None,
            "manual_instructions": spec.manual_instructions,
        }

    class_distribution: Dict[str, int] = {}
    dimensions: Dict[str, int] = {}
    channels: Dict[str, int] = {}
    corrupted = 0
    sampled = 0
    total_records = 0

    for cls in EUROSAT_CLASSES:
        cls_dir = root / cls
        if not cls_dir.is_dir():
            class_distribution[cls] = 0
            continue
        files = [p for p in cls_dir.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".tif", ".tiff"}]
        class_distribution[cls] = len(files)
        total_records += len(files)

        for img_path in files[:40]:
            sampled += 1
            try:
                with Image.open(img_path) as im:
                    im.verify()
                with Image.open(img_path) as im2:
                    dim_key = f"{im2.size[0]}x{im2.size[1]}"
                    dimensions[dim_key] = dimensions.get(dim_key, 0) + 1
                    channels[im2.mode] = channels.get(im2.mode, 0) + 1
            except Exception:
                corrupted += 1

    corruption_rate = (corrupted / sampled) if sampled > 0 else 0.0
    missing_classes = sum(1 for v in class_distribution.values() if v == 0)
    class_penalty = (missing_classes / len(EUROSAT_CLASSES)) * 100.0
    quality_score = round(max(0.0, 100.0 * (1.0 - corruption_rate) - class_penalty), 2)

    return {
        "slug": spec.slug,
        "available": True,
        "status": "validated",
        "root_path": str(root),
        "total_records": total_records,
        "class_distribution": class_distribution,
        "sampled_dimensions": dimensions,
        "sampled_channels": channels,
        "sampled_corrupted_images": corrupted,
        "sampled_checked": sampled,
        "quality_score": quality_score,
        "quality_formula": "100 * (1 - sampled_corruption_rate) - missing_class_penalty",
    }


def validate_uci_air_quality() -> Dict[str, Any]:
    spec = OFFICIAL_DATASETS["uci-air-quality"]
    base_dir = DATA_RAW_DIR / spec.raw_subdir
    csv_path = base_dir / "AirQualityUCI.csv"
    if not csv_path.exists():
        return {
            "slug": spec.slug,
            "available": False,
            "status": "not_downloaded",
            "quality_score": None,
            "manual_instructions": spec.manual_instructions,
        }

    df = pd.read_csv(csv_path, sep=";", decimal=",")
    df = df.dropna(axis=1, how="all").dropna(axis=0, how="all")

    # Parse timestamp
    ts = pd.to_datetime(
        df["Date"].astype(str) + " " + df["Time"].astype(str).str.replace(".", ":", regex=False),
        format="%d/%m/%Y %H:%M:%S",
        errors="coerce",
    )
    df["timestamp"] = ts
    invalid_timestamps = int(df["timestamp"].isna().sum())
    df = df.dropna(subset=["timestamp"]).sort_values("timestamp")

    duplicate_rows = int(df.duplicated(subset=["timestamp"]).sum())
    diffs = df["timestamp"].diff().dropna()
    temporal_gaps = int((diffs > pd.Timedelta(hours=1)).sum())

    sensor_cols = [c for c in df.columns if c not in {"Date", "Time", "timestamp"}]
    missing_stats: Dict[str, Dict[str, Any]] = {}
    outlier_stats: Dict[str, int] = {}
    total_cells = len(df) * max(1, len(sensor_cols))
    total_missing = 0

    for col in sensor_cols:
        series = pd.to_numeric(df[col], errors="coerce").replace(-200.0, np.nan)
        miss = int(series.isna().sum())
        total_missing += miss
        missing_stats[col] = {
            "missing_count": miss,
            "missing_pct": round((miss / len(df)) * 100.0, 2) if len(df) > 0 else 0.0,
        }
        valid = series.dropna()
        if len(valid) > 10:
            q1, q3 = valid.quantile(0.25), valid.quantile(0.75)
            iqr = q3 - q1
            outliers = int(((valid < q1 - 1.5 * iqr) | (valid > q3 + 1.5 * iqr)).sum())
            outlier_stats[col] = outliers
        else:
            outlier_stats[col] = 0

    completeness = 1.0 - (total_missing / total_cells) if total_cells > 0 else 0.0
    dup_rate = (duplicate_rows / len(df)) if len(df) > 0 else 0.0
    ts_validity = 1.0 - (invalid_timestamps / (len(df) + invalid_timestamps)) if (len(df) + invalid_timestamps) > 0 else 0.0
    quality_score = round(max(0.0, min(100.0, (0.7 * completeness + 0.2 * ts_validity + 0.1 * (1.0 - dup_rate)) * 100.0)), 2)

    return {
        "slug": spec.slug,
        "available": True,
        "status": "validated",
        "total_records": int(len(df)),
        "features": sensor_cols,
        "date_range": {
            "start": df["timestamp"].min().isoformat() if len(df) > 0 else None,
            "end": df["timestamp"].max().isoformat() if len(df) > 0 else None,
        },
        "invalid_timestamps": invalid_timestamps,
        "duplicate_timestamps": duplicate_rows,
        "temporal_gaps_gt_1h": temporal_gaps,
        "missing_value_stats": missing_stats,
        "iqr_outlier_counts": outlier_stats,
        "quality_score": quality_score,
        "quality_formula": "100 * (0.70 * sensor_completeness + 0.20 * timestamp_validity + 0.10 * (1 - duplicate_rate))",
    }


def validate_dataset(slug: str) -> Dict[str, Any]:
    if slug == "galaxy10-decals":
        return validate_galaxy10_decals()
    if slug == "eurosat-rgb":
        return validate_eurosat_rgb()
    if slug == "uci-air-quality":
        return validate_uci_air_quality()
    raise ValueError(f"Unsupported dataset slug: {slug}")
