import csv
import io
import json
from typing import Any, Dict, List
import numpy as np
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import PlainTextResponse

from app.experiments.tracker import compute_file_sha256, list_experiment_details
from app.intelligence.atmospheric.phase8_validation import (
    run_labeled_spike_anomaly_validation,
    run_perturbation_robustness_and_autocorr,
    run_rolling_origin_evaluation,
)

router = APIRouter(prefix="/api/v8", tags=["astrascope-v8-phase8"])


@router.get("/validation/atmospheric")
def get_atmospheric_validation() -> Dict[str, Any]:
    runs = [
        r for r in list_experiment_details()
        if r["domain"] == "atmospheric" and r.get("dataset_version") == "1.1-causal-no-target-leak"
    ]
    by_arch: Dict[str, List[Dict[str, Any]]] = {}
    for r in runs:
        by_arch.setdefault(r["architecture"], []).append(r)

    multi_seed_summary = []
    for arch, arch_runs in by_arch.items():
        maes = [float(r["metrics"]["mae"]) for r in arch_runs if "mae" in r.get("metrics", {})]
        rmses = [float(r["metrics"]["rmse"]) for r in arch_runs if "rmse" in r.get("metrics", {})]
        r2s = [float(r["metrics"]["r2"]) for r in arch_runs if "r2" in r.get("metrics", {})]
        covs = [float(r["metrics"]["empirical_test_coverage"]) for r in arch_runs if "empirical_test_coverage" in r.get("metrics", {})]
        multi_seed_summary.append({
            "architecture": arch,
            "seed_count": len(arch_runs),
            "dataset_version": "1.1-causal-no-target-leak",
            "mae_mean": round(float(np.mean(maes)), 4) if maes else None,
            "mae_std": round(float(np.std(maes)), 4) if maes else None,
            "rmse_mean": round(float(np.mean(rmses)), 4) if rmses else None,
            "r2_mean": round(float(np.mean(r2s)), 4) if r2s else None,
            "coverage_mean": round(float(np.mean(covs)), 4) if covs else None,
        })

    return {
        "multi_seed_summary": multi_seed_summary,
        "rolling_origin": run_rolling_origin_evaluation(),
        "robustness": run_perturbation_robustness_and_autocorr(),
        "leakage_audit_note": (
            "Phase 8 detected that Phase 7 v1.0-causal DL runs accidentally included target_h1/h3/h6 in feature columns. "
            "Historical runs are preserved unchanged; v1.1-causal-no-target-leak runs exclude all target_* columns."
        ),
    }


@router.get("/validation/anomalies")
def get_anomaly_validation() -> Dict[str, Any]:
    return run_labeled_spike_anomaly_validation()


@router.get("/validation/planetary-vit")
def get_planetary_vit_validation() -> Dict[str, Any]:
    vit_runs = [r for r in list_experiment_details() if r.get("model_slug") == "planetary-landcover-vit"]
    eval_hashes = {r.get("eval_sample_hash") for r in vit_runs if r.get("eval_sample_hash")}
    return {
        "controlled_eval_split": len(eval_hashes) <= 1 and len(vit_runs) > 0,
        "eval_sample_hashes": sorted(eval_hashes),
        "runs": [
            {
                "run_key": r["run_key"],
                "hyperparameters": r.get("hyperparameters"),
                "duration_seconds": r.get("duration_seconds"),
                "checkpoint_sha256": r.get("checkpoint_sha256"),
                "accuracy": r.get("metrics", {}).get("accuracy"),
                "f1_macro": r.get("metrics", {}).get("f1_macro"),
                "training_history": r.get("artifacts", {}).get("training_history", []),
            }
            for r in vit_runs
        ],
    }


@router.get("/publication/experiment/{run_key}")
def get_publication_experiment(run_key: str) -> Dict[str, Any]:
    runs = list_experiment_details()
    run = next((r for r in runs if r["run_key"] == run_key), None)
    if not run:
        raise HTTPException(status_code=404, detail="Experiment run not found")
    ckpt = run.get("checkpoint_path")
    actual_sha = compute_file_sha256(ckpt) if ckpt else None
    return {
        "experiment": run,
        "checkpoint_verified": bool(actual_sha and actual_sha == run.get("checkpoint_sha256")),
        "actual_checkpoint_sha256": actual_sha,
    }


@router.get("/publication/export/{run_key}")
def export_publication_artifact(
    run_key: str,
    fmt: str = Query(default="markdown", pattern="^(json|csv|markdown)$"),
):
    runs = list_experiment_details()
    run = next((r for r in runs if r["run_key"] == run_key), None)
    if not run:
        raise HTTPException(status_code=404, detail="Experiment run not found")

    if fmt == "json":
        return PlainTextResponse(
            content=json.dumps(run, indent=2),
            media_type="application/json",
            headers={"Content-Disposition": f'attachment; filename="{run_key}_manifest.json"'},
        )

    metrics = {
        k: v for k, v in run.get("metrics", {}).items()
        if k not in {"confusion_matrix", "per_class", "class_names"}
    }
    if fmt == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["run_key", "domain", "architecture", "dataset_slug", "dataset_version", "metric", "value"])
        for k, v in metrics.items():
            writer.writerow([run_key, run["domain"], run["architecture"], run["dataset_slug"], run.get("dataset_version"), k, v])
        return PlainTextResponse(
            content=buf.getvalue(),
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="{run_key}_metrics.csv"'},
        )

    # Markdown report
    lines = [
        f"# ASTRASCOPE AI Research Report: {run['name']}",
        "",
        f"- **Run Key**: `{run_key}`",
        f"- **Domain**: `{run['domain']}`",
        f"- **Architecture**: `{run['architecture']}`",
        f"- **Dataset**: `{run['dataset_slug']}` (Version `{run.get('dataset_version')}`)",
        f"- **Eval Sample Hash**: `{run.get('eval_sample_hash')}`",
        f"- **Checkpoint SHA-256**: `{run.get('checkpoint_sha256')}`",
        f"- **Timestamp**: `{run.get('timestamp')}`",
        "",
        "## Measured Evaluation Metrics",
        "| Metric | Value |",
        "|---|---|",
    ]
    for k, v in metrics.items():
        lines.append(f"| `{k}` | `{v}` |")
    lines.extend([
        "",
        "## Scientific Limitations & Provenance",
        f"{run.get('known_limitations') or 'Standard dataset scope applies.'}",
    ])
    return PlainTextResponse(
        content="\n".join(lines),
        media_type="text/markdown",
        headers={"Content-Disposition": f'attachment; filename="{run_key}_report.md"'},
    )
