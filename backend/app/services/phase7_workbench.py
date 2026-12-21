"""Phase 7 Track F: Scientific Model Research Workbench & Concurrency-Safe Training Manager."""
from datetime import datetime, timezone
import json
import os
import platform
import threading
from typing import Any, Dict, List, Optional
import uuid
import torch
from sqlalchemy.orm import Session

from app.database.session import SessionLocal
from app.experiments.tracker import compute_file_sha256, list_experiment_details
from app.intelligence.atmospheric.phase7_atmo_dl import train_atmospheric_dl_model
from app.intelligence.planetary.phase7_geospatial_dl import train_planetary_vit
from app.models.entities import ModelPromotionRecord, ResearchTrainingJob

_TRAIN_LOCK = threading.Lock()


def get_hardware_profile() -> Dict[str, Any]:
    return {
        "device": "cuda" if torch.cuda.is_available() else "cpu",
        "cuda_available": bool(torch.cuda.is_available()),
        "gpu_name": torch.cuda.get_device_name(0) if torch.cuda.is_available() else None,
        "cpu_count": os.cpu_count() or 1,
        "platform": platform.platform(),
        "torch_version": torch.__version__,
    }


def list_workbench_overview(db: Session) -> Dict[str, Any]:
    runs = list_experiment_details()
    promos = {p.run_key: p.stage for p in db.query(ModelPromotionRecord).all()}
    jobs = db.query(ResearchTrainingJob).order_by(ResearchTrainingJob.created_at.desc()).limit(20).all()

    enriched_runs = []
    for r in runs:
        ckpt = r.get("checkpoint_path")
        actual_sha = compute_file_sha256(ckpt) if ckpt else None
        enriched_runs.append({
            "run_key": r["run_key"],
            "domain": r["domain"],
            "name": r["name"],
            "architecture": r["architecture"],
            "dataset_slug": r["dataset_slug"],
            "dataset_version": r.get("dataset_version"),
            "eval_sample_hash": r.get("eval_sample_hash"),
            "forecast_horizon": r.get("forecast_horizon"),
            "duration_seconds": r.get("duration_seconds"),
            "timestamp": r.get("timestamp"),
            "checkpoint_path": ckpt,
            "checkpoint_verified": bool(actual_sha and actual_sha == r.get("checkpoint_sha256")),
            "checkpoint_sha256": actual_sha or r.get("checkpoint_sha256"),
            "promotion_stage": promos.get(r["run_key"], "candidate"),
            "metrics": {
                k: v for k, v in r.get("metrics", {}).items() if k not in {"confusion_matrix", "per_class", "class_names"}
            },
        })

    return {
        "hardware": get_hardware_profile(),
        "total_experiments": len(enriched_runs),
        "experiments": enriched_runs,
        "training_jobs": [
            {
                "job_uid": j.job_uid,
                "domain": j.domain,
                "task_name": j.task_name,
                "status": j.status,
                "hyperparameters": json.loads(j.hyperparameters_json or "{}"),
                "result": json.loads(j.result_json or "{}"),
                "error_message": j.error_message,
                "created_at": j.created_at.isoformat() if j.created_at else None,
            }
            for j in jobs
        ],
    }


def compare_domain_models(db: Session, domain: str, horizon: Optional[str] = None) -> Dict[str, Any]:
    runs = [r for r in list_experiment_details() if r["domain"] == domain]
    if horizon:
        runs = [r for r in runs if r.get("forecast_horizon") == horizon]

    eval_hashes = {r.get("eval_sample_hash") for r in runs if r.get("eval_sample_hash")}
    dataset_versions = {r.get("dataset_version") for r in runs if r.get("dataset_version")}
    controlled = len(eval_hashes) <= 1 and len(dataset_versions) <= 1 and len(runs) > 0

    warning = None
    if not controlled and len(runs) > 1:
        warning = (
            "UNCONTROLLED COMPARISON WARNING: Listed runs differ in dataset_version or eval_sample_hash "
            "(e.g., different sample counts or split configurations). Do not rank without matching splits."
        )

    return {
        "domain": domain,
        "horizon": horizon,
        "controlled_comparison": controlled,
        "warning": warning,
        "eval_sample_hashes": sorted(eval_hashes),
        "runs": [
            {
                "run_key": r["run_key"],
                "architecture": r["architecture"],
                "dataset_version": r.get("dataset_version"),
                "eval_sample_hash": r.get("eval_sample_hash"),
                "duration_seconds": r.get("duration_seconds"),
                "metrics": {
                    k: v for k, v in r.get("metrics", {}).items() if k not in {"confusion_matrix", "per_class", "class_names"}
                },
            }
            for r in runs
        ],
    }


def set_model_promotion(db: Session, run_key: str, stage: str, notes: str = "") -> Dict[str, Any]:
    if stage not in {"candidate", "staging", "production", "archived"}:
        raise ValueError(f"Invalid promotion stage: {stage}")
    rec = db.query(ModelPromotionRecord).filter(ModelPromotionRecord.run_key == run_key).first()
    if rec:
        rec.stage = stage
        rec.notes = notes
        rec.updated_at = datetime.now(timezone.utc)
    else:
        rec = ModelPromotionRecord(run_key=run_key, stage=stage, notes=notes)
        db.add(rec)
    db.commit()
    return {"run_key": run_key, "stage": stage, "notes": notes}


def _execute_training_job(job_uid: str, task_name: str, params: Dict[str, Any]) -> None:
    db = SessionLocal()
    try:
        job = db.query(ResearchTrainingJob).filter(ResearchTrainingJob.job_uid == job_uid).first()
        if not job:
            return
        with _TRAIN_LOCK:
            job.status = "running"
            job.updated_at = datetime.now(timezone.utc)
            db.commit()

            if task_name == "planetary_vit":
                res = train_planetary_vit(
                    db,
                    epochs=int(params.get("epochs", 2)),
                    max_train=int(params.get("max_train", 1200)),
                    max_eval=int(params.get("max_eval", 400)),
                    seed=int(params.get("seed", 42)),
                )
            elif task_name == "atmospheric_tcn":
                res = train_atmospheric_dl_model(
                    db,
                    arch="tcn",
                    horizon=int(params.get("horizon", 1)),
                    epochs=int(params.get("epochs", 6)),
                    seed=int(params.get("seed", 42)),
                )
            elif task_name == "atmospheric_transformer":
                res = train_atmospheric_dl_model(
                    db,
                    arch="transformer",
                    horizon=int(params.get("horizon", 1)),
                    epochs=int(params.get("epochs", 6)),
                    seed=int(params.get("seed", 42)),
                )
            else:
                raise ValueError(f"Unsupported training task: {task_name}")

            job.status = "completed"
            job.result_json = json.dumps(res)
            job.updated_at = datetime.now(timezone.utc)
            db.commit()
    except Exception as exc:
        job = db.query(ResearchTrainingJob).filter(ResearchTrainingJob.job_uid == job_uid).first()
        if job:
            job.status = "failed"
            job.error_message = str(exc)
            job.updated_at = datetime.now(timezone.utc)
            db.commit()
    finally:
        db.close()


def launch_training_job(db: Session, task_name: str, params: Dict[str, Any]) -> Dict[str, Any]:
    domain_map = {
        "planetary_vit": "planetary",
        "atmospheric_tcn": "atmospheric",
        "atmospheric_transformer": "atmospheric",
    }
    if task_name not in domain_map:
        raise ValueError(f"Unsupported training task: {task_name}")

    active = db.query(ResearchTrainingJob).filter(
        ResearchTrainingJob.task_name == task_name,
        ResearchTrainingJob.status.in_(["queued", "running"]),
    ).first()
    if active:
        return {"job_uid": active.job_uid, "status": active.status, "deduplicated": True}

    job_uid = f"job-{uuid.uuid4().hex[:10]}"
    job = ResearchTrainingJob(
        job_uid=job_uid,
        domain=domain_map[task_name],
        task_name=task_name,
        status="queued",
        hyperparameters_json=json.dumps(params),
    )
    db.add(job)
    db.commit()

    thread = threading.Thread(target=_execute_training_job, args=(job_uid, task_name, params), daemon=True)
    thread.start()
    return {"job_uid": job_uid, "status": "queued", "deduplicated": False}
