import json
from typing import Any, Dict, Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.experiments.tracker import list_experiment_details
from app.intelligence.anomalies.phase7_anomaly_engine import (
    run_atmospheric_anomaly_benchmark,
    run_planetary_patch_anomalies,
)
from app.intelligence.cosmic.acquisition import inspect_galaxy10_status
from app.intelligence.cosmic.phase7_cosmic_dl import run_sdss_catalog_embedding_and_anomalies
from app.intelligence.explainability.phase7_xai import build_phase7_xai_report
from app.intelligence.planetary.segmentation import check_segmentation_readiness
from app.models.entities import ResearchTrainingJob
from app.services.phase7_workbench import (
    compare_domain_models,
    launch_training_job,
    list_workbench_overview,
    set_model_promotion,
)

router = APIRouter(prefix="/api/v7", tags=["astrascope-v7-phase7"])


class TrainJobRequest(BaseModel):
    task_name: Literal["planetary_vit", "atmospheric_tcn", "atmospheric_transformer"]
    epochs: int = Field(default=3, ge=1, le=25)
    horizon: int = Field(default=1, ge=1, le=6)
    max_train: int = Field(default=1200, ge=100, le=5000)
    max_eval: int = Field(default=400, ge=50, le=1500)
    seed: int = Field(default=42, ge=0, le=99999)


class PromotionRequest(BaseModel):
    run_key: str = Field(..., min_length=3, max_length=120)
    stage: Literal["candidate", "staging", "production", "archived"]
    notes: str = Field(default="", max_length=300)


@router.get("/workbench/overview")
def get_workbench_overview(db: Session = Depends(get_db)) -> Dict[str, Any]:
    return list_workbench_overview(db)


@router.post("/workbench/train")
def start_training_job(req: TrainJobRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    try:
        return launch_training_job(
            db,
            task_name=req.task_name,
            params={
                "epochs": req.epochs,
                "horizon": req.horizon,
                "max_train": req.max_train,
                "max_eval": req.max_eval,
                "seed": req.seed,
            },
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/workbench/jobs/{job_uid}")
def get_training_job_status(job_uid: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    job = db.query(ResearchTrainingJob).filter(ResearchTrainingJob.job_uid == job_uid).first()
    if not job:
        raise HTTPException(status_code=404, detail="Training job not found")
    return {
        "job_uid": job.job_uid,
        "domain": job.domain,
        "task_name": job.task_name,
        "status": job.status,
        "hyperparameters": json.loads(job.hyperparameters_json or "{}"),
        "result": json.loads(job.result_json or "{}"),
        "error_message": job.error_message,
    }


@router.post("/workbench/promote")
def promote_model(req: PromotionRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    try:
        return set_model_promotion(db, req.run_key, req.stage, req.notes)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/workbench/compare")
def compare_models(
    domain: str = Query(..., min_length=2),
    horizon: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    return compare_domain_models(db, domain=domain, horizon=horizon)


@router.get("/geospatial/summary")
def get_geospatial_dl_summary(db: Session = Depends(get_db)) -> Dict[str, Any]:
    comp = compare_domain_models(db, domain="planetary")
    return {
        "segmentation_readiness": check_segmentation_readiness(),
        "classification_comparison": comp,
        "architectures": [
            {"name": "PlanetaryPatchTransformer (ViT-3L-4H)", "task": "Patch Classification", "status": "implemented"},
            {"name": "ResNet-18 Transfer", "task": "Patch Classification", "status": "trained"},
            {"name": "SimpleVisionCNN", "task": "Patch Classification", "status": "trained"},
            {"name": "XGBoost Feature Classifier", "task": "Patch Classification", "status": "trained"},
            {"name": "PlanetaryUNet & ResNetSegmentationEncoder", "task": "Semantic Segmentation", "status": "awaiting_pixel_masks"},
        ],
    }


@router.get("/cosmic/summary")
def get_cosmic_dl_summary(include_sdss: bool = Query(default=False)) -> Dict[str, Any]:
    galaxy10 = inspect_galaxy10_status()
    cosmic_runs = [r for r in list_experiment_details() if r["domain"] == "cosmic"]
    sdss_trained = any(r.get("dataset_slug") == "galaxy10-sdss" for r in cosmic_runs)
    sdss_analysis = run_sdss_catalog_embedding_and_anomalies(limit=20) if include_sdss else None
    return {
        "galaxy10": galaxy10,
        "trained_experiments": cosmic_runs,
        "sdss_analysis": sdss_analysis,
        "architectures": [
            {"name": "SimpleVisionCNN", "task": "Galaxy10 Morphology", "status": "awaiting_galaxy10_decals"},
            {"name": "ResNet-18 Transfer", "task": "Galaxy10 Morphology", "status": "awaiting_galaxy10_decals"},
            {"name": "CosmicViTBaseline", "task": "Galaxy10 Morphology", "status": "trained (Galaxy10 SDSS)" if sdss_trained else "implemented_awaiting_galaxy10"},
            {"name": "CosmicConvAutoencoder", "task": "Unsupervised Embeddings & Anomalies", "status": "trained (Galaxy10 SDSS)" if sdss_trained else "implemented"},
            {"name": "PCA + IsolationForest (SDSS DR18)", "task": "Catalog Embeddings & Outliers", "status": "ready_on_demand"},
        ],
    }


@router.get("/atmospheric/summary")
def get_atmospheric_dl_summary(
    horizon: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    return compare_domain_models(db, domain="atmospheric", horizon=horizon)


@router.get("/anomalies/benchmark")
def get_cross_domain_anomaly_benchmark(
    contamination: float = Query(default=0.05, ge=0.01, le=0.25),
) -> Dict[str, Any]:
    return {
        "atmospheric": run_atmospheric_anomaly_benchmark(contamination=contamination),
        "planetary": run_planetary_patch_anomalies(limit=120),
        "cosmic_galaxy10": inspect_galaxy10_status(),
    }


@router.get("/explainability/research")
def get_phase7_xai_research() -> Dict[str, Any]:
    return build_phase7_xai_report()
