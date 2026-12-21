import hashlib
import json
import platform
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
import numpy as np
from sqlalchemy.orm import Session
import torch
import xgboost as xgb

from app.intelligence.datasets.catalog import PROJECT_ROOT
from app.models.entities import ExperimentRun

EXPERIMENTS_RUNS_DIR = PROJECT_ROOT / "experiments" / "runs"


def compute_file_sha256(path: Optional[str | Path]) -> Optional[str]:
    if not path:
        return None
    p = Path(path)
    if not p.exists() or not p.is_file():
        return None
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def compute_eval_sample_hash(sample_ids: List[Any]) -> str:
    payload = json.dumps([str(x) for x in sample_ids], separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()[:16]


def get_git_commit() -> Optional[str]:
    try:
        out = subprocess.check_output(
            ["git", "rev-parse", "--short", "HEAD"],
            cwd=str(PROJECT_ROOT),
            stderr=subprocess.DEVNULL,
            timeout=3,
        )
        return out.decode("utf-8").strip()
    except Exception:
        return None


def compute_reproducibility_score(record: Dict[str, Any]) -> Dict[str, Any]:
    checks = {
        "dataset_version": bool(record.get("dataset_version")),
        "dataset_checksum": bool(record.get("dataset_checksum")),
        "data_source_and_license": bool(record.get("data_source")) and bool(record.get("license")),
        "hyperparameters": bool(record.get("hyperparameters")),
        "random_seed": record.get("random_seed") is not None or bool(record.get("reproducibility", {}).get("seed") is not None),
        "split_strategy": bool(record.get("split_strategy")) or bool(record.get("reproducibility", {}).get("split_strategy")),
        "eval_sample_hash": bool(record.get("eval_sample_hash")),
        "checkpoint_sha256": bool(record.get("checkpoint_sha256")),
        "environment_versions": bool(record.get("environment")),
        "known_limitations": bool(record.get("known_limitations")),
    }
    passed = sum(1 for v in checks.values() if v)
    score = round((passed / len(checks)) * 100.0, 1)
    return {"score": score, "passed": passed, "total": len(checks), "checks": checks}


def record_experiment_run(
    db: Session,
    *,
    domain: str,
    name: str,
    model_slug: str,
    dataset_slug: str,
    dataset_version: str,
    architecture: str,
    hyperparameters: Dict[str, Any],
    duration_seconds: float,
    metrics: Dict[str, Any],
    checkpoint_path: str,
    reproducibility: Dict[str, Any],
    artifacts: Optional[Dict[str, Any]] = None,
    notes: str = "",
    dataset_checksum: Optional[str] = None,
    data_source: Optional[str] = None,
    license_name: Optional[str] = None,
    eval_sample_hash: Optional[str] = None,
    forecast_horizon: Optional[str] = None,
    feature_list: Optional[List[str]] = None,
    preprocessing_config: Optional[Dict[str, Any]] = None,
    normalization_params: Optional[Dict[str, Any]] = None,
    known_limitations: Optional[str] = None,
) -> Dict[str, Any]:
    """Persist a completed experiment run to disk (JSON) and SQLite without overwriting prior runs."""
    EXPERIMENTS_RUNS_DIR.mkdir(parents=True, exist_ok=True)
    ts = datetime.now(timezone.utc)
    ts_compact = ts.strftime("%Y%m%dT%H%M%SZ")
    run_key = f"{domain}-{model_slug}-{ts_compact}"

    counter = 1
    base_key = run_key
    while (EXPERIMENTS_RUNS_DIR / f"{run_key}.json").exists():
        run_key = f"{base_key}-{counter}"
        counter += 1

    ckpt_sha256 = compute_file_sha256(checkpoint_path) if checkpoint_path else None
    env_info = {
        "python": sys.version.split()[0],
        "platform": platform.platform(),
        "torch": torch.__version__,
        "numpy": np.__version__,
        "xgboost": xgb.__version__,
        "git_commit": get_git_commit(),
    }

    full_record: Dict[str, Any] = {
        "run_key": run_key,
        "name": name,
        "domain": domain,
        "model_slug": model_slug,
        "dataset_slug": dataset_slug,
        "dataset_version": dataset_version,
        "dataset_checksum": dataset_checksum,
        "data_source": data_source,
        "license": license_name,
        "architecture": architecture,
        "hyperparameters": hyperparameters,
        "random_seed": reproducibility.get("seed"),
        "split_strategy": reproducibility.get("split_strategy"),
        "eval_sample_hash": eval_sample_hash,
        "forecast_horizon": forecast_horizon,
        "feature_list": feature_list,
        "preprocessing_config": preprocessing_config,
        "normalization_params": normalization_params,
        "duration_seconds": round(duration_seconds, 3),
        "metrics": metrics,
        "checkpoint_path": checkpoint_path,
        "checkpoint_sha256": ckpt_sha256,
        "reproducibility": reproducibility,
        "environment": env_info,
        "artifacts": artifacts or {},
        "timestamp": ts.isoformat(),
        "status": "completed",
        "notes": notes,
        "known_limitations": known_limitations or notes,
    }
    full_record["reproducibility_completeness"] = compute_reproducibility_score(full_record)

    run_file = EXPERIMENTS_RUNS_DIR / f"{run_key}.json"
    run_file.write_text(json.dumps(full_record, indent=2), encoding="utf-8")

    db_row = ExperimentRun(
        run_key=run_key,
        name=name,
        domain=domain,
        model_slug=model_slug,
        dataset_slug=dataset_slug,
        status="completed",
        parameters_json=json.dumps(
            {
                "dataset_version": dataset_version,
                "architecture": architecture,
                "hyperparameters": hyperparameters,
                "duration_seconds": round(duration_seconds, 3),
                "metrics": metrics,
                "checkpoint_path": checkpoint_path,
                "checkpoint_sha256": ckpt_sha256,
                "eval_sample_hash": eval_sample_hash,
                "reproducibility": reproducibility,
                "run_file": str(run_file),
            }
        ),
        notes=notes,
    )
    db.add(db_row)
    db.commit()
    return full_record


def load_experiment_detail(run_key: str) -> Optional[Dict[str, Any]]:
    run_file = EXPERIMENTS_RUNS_DIR / f"{run_key}.json"
    if not run_file.exists():
        return None
    data = json.loads(run_file.read_text(encoding="utf-8"))
    if "reproducibility_completeness" not in data:
        data["reproducibility_completeness"] = compute_reproducibility_score(data)
    return data


def list_experiment_details(domain: Optional[str] = None) -> List[Dict[str, Any]]:
    if not EXPERIMENTS_RUNS_DIR.exists():
        return []
    items: List[Dict[str, Any]] = []
    for p in sorted(EXPERIMENTS_RUNS_DIR.glob("*.json"), reverse=True):
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            if domain and data.get("domain") != domain:
                continue
            if "reproducibility_completeness" not in data:
                data["reproducibility_completeness"] = compute_reproducibility_score(data)
            items.append(data)
        except Exception:
            continue
    return items


def compare_experiments_controlled(domain: Optional[str] = None) -> Dict[str, Any]:
    """Compare experiments and explicitly flag whether comparisons are controlled."""
    runs = list_experiment_details(domain=domain)
    warnings: List[str] = []

    eval_hashes = {r.get("eval_sample_hash") for r in runs if r.get("eval_sample_hash")}
    missing_hash_runs = [r["run_key"] for r in runs if not r.get("eval_sample_hash")]
    datasets = {r.get("dataset_slug") for r in runs}

    if len(datasets) > 1:
        warnings.append(f"Multiple datasets present ({', '.join(sorted(datasets))}); cross-dataset metrics are not directly comparable.")
    if missing_hash_runs:
        warnings.append(
            f"{len(missing_hash_runs)} legacy/Phase-2 run(s) lack eval_sample_hash ({', '.join(missing_hash_runs[:3])}); exact test-set identity cannot be verified."
        )
    if len(eval_hashes) > 1:
        warnings.append("Runs evaluated on different test sample subsets (multiple eval_sample_hash values detected).")

    train_caps = {
        r.get("hyperparameters", {}).get("max_train")
        for r in runs
        if r.get("dataset_slug") == "eurosat-rgb"
    }
    if len(train_caps) > 1:
        warnings.append(
            f"EuroSAT runs used differing training sample caps ({sorted(str(x) for x in train_caps)}); comparison is not fully controlled."
        )

    is_controlled = len(runs) >= 2 and len(warnings) == 0 and len(eval_hashes) == 1

    rows = []
    for r in runs:
        m = r.get("metrics", {})
        ckpt_path = r.get("checkpoint_path")
        ckpt_exists = bool(ckpt_path and Path(ckpt_path).exists())
        row = {
            "run_key": r["run_key"],
            "domain": r["domain"],
            "dataset_slug": r.get("dataset_slug"),
            "architecture": r["architecture"],
            "model_slug": r["model_slug"],
            "forecast_horizon": r.get("forecast_horizon"),
            "eval_sample_hash": r.get("eval_sample_hash"),
            "checkpoint_exists": ckpt_exists,
            "checkpoint_sha256": r.get("checkpoint_sha256"),
            "reproducibility_score": r.get("reproducibility_completeness", {}).get("score", 0.0),
            "duration_seconds": r["duration_seconds"],
            "timestamp": r["timestamp"],
        }
        for key in ["accuracy", "precision_macro", "recall_macro", "f1_macro", "mae", "rmse", "r2"]:
            if key in m:
                row[key] = m[key]
        rows.append(row)

    return {
        "count": len(rows),
        "is_controlled_benchmark": is_controlled,
        "comparability_warnings": warnings,
        "items": rows,
    }
