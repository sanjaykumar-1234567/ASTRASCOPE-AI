import base64
import io
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
import pandas as pd
from PIL import Image
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database.session import SessionLocal, get_db
from app.experiments.tracker import (
    list_experiment_details,
    load_experiment_detail,
    record_experiment_run,
)
from app.intelligence.atmospheric.engine import train_atmospheric_lstm, train_atmospheric_xgboost
from app.intelligence.cosmic.engine import (
    predict_cosmic_sample,
    train_cosmic_cnn,
    train_cosmic_resnet18,
)
from app.intelligence.datasets.catalog import (
    DATA_PROCESSED_DIR,
    DATA_RAW_DIR,
    OFFICIAL_DATASETS,
)
from app.intelligence.datasets.pipelines import get_manifest, process_dataset
from app.intelligence.datasets.validators import validate_dataset
from app.intelligence.planetary.engine import (
    predict_planetary_sample,
    train_planetary_cnn,
    train_planetary_resnet18,
    train_planetary_xgboost,
)

router = APIRouter(prefix="/api/v2", tags=["astrascope-v2-research"])

TRAINING_JOBS: Dict[str, Dict[str, Any]] = {}


class TrainJobRequest(BaseModel):
    domain: str
    architecture: str
    epochs: int = 3
    seed: int = 42
    max_train: Optional[int] = 2000
    max_eval: Optional[int] = 500


class PlanetaryPredictRequest(BaseModel):
    filepath: str
    checkpoint_path: Optional[str] = None


class CosmicPredictRequest(BaseModel):
    sample_index: int = 0
    checkpoint_path: Optional[str] = None


def _dataset_summary(slug: str) -> Dict[str, Any]:
    spec = OFFICIAL_DATASETS[slug]
    manifest = get_manifest(slug)
    raw_dir = DATA_RAW_DIR / spec.raw_subdir
    raw_exists = raw_dir.exists() and any(raw_dir.iterdir())
    if manifest:
        acq_status = "processed"
    elif raw_exists:
        acq_status = "downloaded_unprocessed"
    else:
        acq_status = "manual_acquisition_required"

    return {
        "slug": spec.slug,
        "name": spec.name,
        "domain": spec.domain,
        "source": spec.source_name,
        "official_url": spec.official_url,
        "license": spec.license_name,
        "acquisition_status": acq_status,
        "processing_status": manifest.get("processing_status") if manifest else "not_processed",
        "number_of_records": manifest.get("number_of_records") if manifest else 0,
        "quality_score": (
            manifest.get("data_quality_results", {}).get("quality_score") if manifest else None
        ),
        "classes": spec.classes,
        "manual_instructions": spec.manual_instructions,
        "manifest": manifest,
    }


@router.get("/datasets")
def list_v2_datasets() -> List[Dict[str, Any]]:
    return [_dataset_summary(slug) for slug in OFFICIAL_DATASETS]


@router.get("/datasets/{slug}")
def get_v2_dataset_detail(slug: str) -> Dict[str, Any]:
    if slug not in OFFICIAL_DATASETS:
        raise HTTPException(status_code=404, detail=f"Dataset '{slug}' not found")
    return _dataset_summary(slug)


@router.post("/datasets/{slug}/validate")
def validate_v2_dataset(slug: str) -> Dict[str, Any]:
    if slug not in OFFICIAL_DATASETS:
        raise HTTPException(status_code=404, detail=f"Dataset '{slug}' not found")
    return validate_dataset(slug)


@router.post("/datasets/{slug}/process")
def process_v2_dataset(slug: str) -> Dict[str, Any]:
    if slug not in OFFICIAL_DATASETS:
        raise HTTPException(status_code=404, detail=f"Dataset '{slug}' not found")
    return process_dataset(slug)


@router.get("/datasets/{slug}/samples")
def get_v2_dataset_samples(
    slug: str,
    limit: int = Query(default=12, ge=1, le=50),
) -> Dict[str, Any]:
    if slug not in OFFICIAL_DATASETS:
        raise HTTPException(status_code=404, detail=f"Dataset '{slug}' not found")

    if slug == "eurosat-rgb":
        splits_csv = DATA_PROCESSED_DIR / slug / "splits.csv"
        if not splits_csv.exists():
            return {"slug": slug, "available": False, "samples": []}
        df = pd.read_csv(splits_csv)
        test_df = df[df["split"] == "test"]
        # Pick diverse classes
        sample_rows = test_df.groupby("class_name", group_keys=False).head(max(1, limit // 5)).head(limit)
        items = []
        for _, row in sample_rows.iterrows():
            fp = row["filepath"]
            try:
                with Image.open(fp) as im:
                    buf = io.BytesIO()
                    im.convert("RGB").save(buf, format="PNG")
                    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
                items.append(
                    {
                        "filepath": fp,
                        "class_name": row["class_name"],
                        "label": int(row["label"]),
                        "image_data_uri": f"data:image/png;base64,{b64}",
                    }
                )
            except Exception:
                continue
        return {"slug": slug, "available": True, "samples": items}

    if slug == "uci-air-quality":
        test_csv = DATA_PROCESSED_DIR / slug / "test.csv"
        if not test_csv.exists():
            return {"slug": slug, "available": False, "samples": []}
        df = pd.read_csv(test_csv).tail(limit)
        cols = [c for c in ["timestamp", "CO(GT)", "C6H6(GT)", "NOx(GT)", "NO2(GT)", "T", "RH"] if c in df.columns]
        return {"slug": slug, "available": True, "samples": df[cols].to_dict(orient="records")}

    return {"slug": slug, "available": False, "samples": [], "note": OFFICIAL_DATASETS[slug].manual_instructions}


@router.get("/models")
def list_v2_models() -> List[Dict[str, Any]]:
    return [
        {"slug": "cosmic-morphology-cnn", "domain": "cosmic", "architecture": "CosmicCNN Baseline", "status": "ready"},
        {"slug": "cosmic-morphology-resnet18", "domain": "cosmic", "architecture": "ResNet-18 Transfer", "status": "ready"},
        {"slug": "planetary-landcover-cnn", "domain": "planetary", "architecture": "PlanetaryCNN Baseline", "status": "ready"},
        {"slug": "planetary-landcover-resnet18", "domain": "planetary", "architecture": "ResNet-18 Transfer", "status": "ready"},
        {"slug": "planetary-landcover-xgb", "domain": "planetary", "architecture": "XGBoost Spectral/Texture", "status": "ready"},
        {"slug": "atmospheric-aqi-xgb", "domain": "atmospheric", "architecture": "XGBoost Regressor", "status": "ready"},
        {"slug": "atmospheric-aqi-lstm", "domain": "atmospheric", "architecture": "PyTorch 2-Layer LSTM", "status": "ready"},
    ]


def _run_training_job(job_id: str, req: TrainJobRequest) -> None:
    TRAINING_JOBS[job_id]["status"] = "running"
    TRAINING_JOBS[job_id]["started_at"] = datetime.now(timezone.utc).isoformat()
    db = SessionLocal()
    try:
        d = req.domain.lower()
        a = req.architecture.lower()
        if d == "atmospheric" and a == "xgboost":
            res = train_atmospheric_xgboost(seed=req.seed)
        elif d == "atmospheric" and a == "lstm":
            res = train_atmospheric_lstm(epochs=req.epochs, seed=req.seed)
        elif d == "planetary" and a == "cnn":
            res = train_planetary_cnn(epochs=req.epochs, max_train=req.max_train, max_eval=req.max_eval, seed=req.seed)
        elif d == "planetary" and a == "resnet18":
            res = train_planetary_resnet18(epochs=req.epochs, max_train=req.max_train, max_eval=req.max_eval, seed=req.seed)
        elif d == "planetary" and a == "xgboost":
            res = train_planetary_xgboost(max_train=req.max_train, max_eval=req.max_eval, seed=req.seed)
        elif d == "cosmic" and a == "cnn":
            res = train_cosmic_cnn(epochs=req.epochs, max_train=req.max_train, max_eval=req.max_eval, seed=req.seed)
        elif d == "cosmic" and a == "resnet18":
            res = train_cosmic_resnet18(epochs=req.epochs, max_train=req.max_train, max_eval=req.max_eval, seed=req.seed)
        else:
            raise ValueError(f"Unsupported domain/architecture combination: {req.domain}/{req.architecture}")

        if res.get("status") != "completed":
            TRAINING_JOBS[job_id]["status"] = "blocked"
            TRAINING_JOBS[job_id]["error"] = str(res)
            return

        saved = record_experiment_run(
            db,
            domain=res["domain"],
            name=f"{res['architecture']} ({res['dataset_slug']})",
            model_slug=res["model_slug"],
            dataset_slug=res["dataset_slug"],
            dataset_version=res["dataset_version"],
            architecture=res["architecture"],
            hyperparameters=res["hyperparameters"],
            duration_seconds=res["duration_seconds"],
            metrics=res["metrics"],
            checkpoint_path=res["checkpoint_path"],
            reproducibility=res["reproducibility"],
            artifacts=res.get("artifacts"),
            notes=res.get("notes", ""),
        )
        TRAINING_JOBS[job_id]["status"] = "completed"
        TRAINING_JOBS[job_id]["run_key"] = saved["run_key"]
    except Exception as exc:
        TRAINING_JOBS[job_id]["status"] = "failed"
        TRAINING_JOBS[job_id]["error"] = str(exc)
    finally:
        TRAINING_JOBS[job_id]["completed_at"] = datetime.now(timezone.utc).isoformat()
        db.close()


@router.post("/jobs/train")
def start_training_job(req: TrainJobRequest, background_tasks: BackgroundTasks) -> Dict[str, Any]:
    job_id = str(uuid.uuid4())[:12]
    TRAINING_JOBS[job_id] = {
        "job_id": job_id,
        "domain": req.domain,
        "architecture": req.architecture,
        "status": "queued",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "run_key": None,
        "error": None,
    }
    background_tasks.add_task(_run_training_job, job_id, req)
    return TRAINING_JOBS[job_id]


@router.get("/jobs/{job_id}")
def get_training_job_status(job_id: str) -> Dict[str, Any]:
    if job_id not in TRAINING_JOBS:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found")
    return TRAINING_JOBS[job_id]


@router.get("/experiments")
def list_v2_experiments(domain: Optional[str] = Query(default=None)) -> List[Dict[str, Any]]:
    runs = list_experiment_details(domain=domain)
    # Strip heavy per-sample arrays from list view while keeping full metrics
    summarized = []
    for r in runs:
        summarized.append(
            {
                "run_key": r["run_key"],
                "name": r["name"],
                "domain": r["domain"],
                "model_slug": r["model_slug"],
                "dataset_slug": r["dataset_slug"],
                "dataset_version": r["dataset_version"],
                "architecture": r["architecture"],
                "hyperparameters": r["hyperparameters"],
                "duration_seconds": r["duration_seconds"],
                "metrics": r["metrics"],
                "checkpoint_path": r["checkpoint_path"],
                "timestamp": r["timestamp"],
                "status": r["status"],
                "notes": r.get("notes", ""),
            }
        )
    return summarized


@router.get("/experiments/compare/summary")
def compare_v2_experiments(domain: Optional[str] = Query(default=None)) -> Dict[str, Any]:
    runs = list_experiment_details(domain=domain)
    rows = []
    for r in runs:
        m = r.get("metrics", {})
        row = {
            "run_key": r["run_key"],
            "domain": r["domain"],
            "architecture": r["architecture"],
            "model_slug": r["model_slug"],
            "duration_seconds": r["duration_seconds"],
            "timestamp": r["timestamp"],
        }
        for key in ["accuracy", "precision_macro", "recall_macro", "f1_macro", "mae", "rmse", "r2"]:
            if key in m:
                row[key] = m[key]
        rows.append(row)
    return {"count": len(rows), "items": rows}


@router.get("/experiments/{run_key}")
def get_v2_experiment_detail(run_key: str) -> Dict[str, Any]:
    detail = load_experiment_detail(run_key)
    if detail is None:
        raise HTTPException(status_code=404, detail=f"Experiment '{run_key}' not found")
    return detail


@router.post("/predict/planetary")
def predict_planetary(req: PlanetaryPredictRequest) -> Dict[str, Any]:
    if not Path(req.filepath).exists():
        raise HTTPException(status_code=404, detail="Image filepath not found")
    try:
        return predict_planetary_sample(req.filepath, req.checkpoint_path)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/predict/cosmic")
def predict_cosmic(req: CosmicPredictRequest) -> Dict[str, Any]:
    try:
        return predict_cosmic_sample(req.sample_index, req.checkpoint_path)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
