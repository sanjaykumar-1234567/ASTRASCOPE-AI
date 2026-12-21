import asyncio
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional
from fastapi import APIRouter, BackgroundTasks, HTTPException, Query
from pydantic import BaseModel

from app.api.telemetry import stream_historical_uci_replay, telemetry_hub
from app.experiments.tracker import (
    compare_experiments_controlled,
    compute_file_sha256,
    list_experiment_details,
    load_experiment_detail,
)
from app.intelligence.atmospheric.reliability import run_causal_horizon_benchmark
from app.intelligence.cosmic.acquisition import inspect_galaxy10_status, start_galaxy10_download_bg
from app.intelligence.planetary.change_detection import detect_bitemporal_change
from app.intelligence.planetary.geospatial import inspect_geotiff, list_geospatial_rasters
from app.intelligence.planetary.segmentation import check_segmentation_readiness

router = APIRouter(prefix="/api/v3", tags=["astrascope-v3-phase3"])


class ChangeDetectionRequest(BaseModel):
    before_path: str
    after_path: str
    before_date: Optional[str] = None
    after_date: Optional[str] = None
    change_threshold: float = 0.20


class ReplayRequest(BaseModel):
    limit: int = 12
    interval_sec: float = 0.35


@router.get("/cosmic/galaxy10/status")
def get_galaxy10_status() -> Dict[str, Any]:
    """Return Galaxy10 DECaLS acquisition, checksum, and HDF5 validation status."""
    return inspect_galaxy10_status()


@router.post("/cosmic/galaxy10/download")
def trigger_galaxy10_download(
    variant: Literal["decals", "sdss"] = Query(default="sdss"),
) -> Dict[str, Any]:
    """Start resumable background acquisition for Galaxy10 DECaLS or Galaxy10 SDSS."""
    return start_galaxy10_download_bg(variant=variant)


@router.get("/planetary/geospatial/rasters")
def get_geospatial_rasters() -> Dict[str, Any]:
    """List ingested GeoTIFF rasters with CRS, spatial bounds, and preview."""
    items = list_geospatial_rasters()
    return {
        "count": len(items),
        "items": items,
        "note": "Only real georeferenced GeoTIFFs with valid CRS and bounds are marked is_georeferenced=True.",
    }


@router.post("/planetary/geospatial/inspect")
def inspect_geospatial_file(filepath: str = Query(...)) -> Dict[str, Any]:
    if not Path(filepath).exists():
        raise HTTPException(status_code=404, detail=f"GeoTIFF not found: {filepath}")
    return inspect_geotiff(filepath)


@router.get("/planetary/segmentation/status")
def get_segmentation_status() -> Dict[str, Any]:
    """Verify pixel-level ground-truth mask availability for U-Net semantic segmentation."""
    return check_segmentation_readiness()


@router.post("/planetary/change-detection")
def run_change_detection(req: ChangeDetectionRequest) -> Dict[str, Any]:
    if not Path(req.before_path).exists() or not Path(req.after_path).exists():
        raise HTTPException(status_code=404, detail="One or both GeoTIFF paths do not exist.")
    return detect_bitemporal_change(
        before_path=req.before_path,
        after_path=req.after_path,
        before_date=req.before_date,
        after_date=req.after_date,
        change_threshold=req.change_threshold,
    )


@router.get("/atmospheric/reliability/benchmark")
def get_atmospheric_reliability_benchmark(
    horizon: int = Query(default=1, description="Forecast horizon in hours: 1, 3, or 6"),
    refresh: bool = Query(default=False, description="Force re-running causal training benchmark"),
) -> Dict[str, Any]:
    """Return strictly causal multi-model benchmark (Persistence, Ridge, XGBoost, LSTM) with 90% PI."""
    if horizon not in {1, 3, 6}:
        raise HTTPException(status_code=400, detail="horizon must be 1, 3, or 6")

    if not refresh:
        runs = list_experiment_details(domain="atmospheric")
        target_h = f"{horizon}h"
        matched: Dict[str, Dict[str, Any]] = {}
        for r in runs:
            if r.get("forecast_horizon") == target_h and r.get("eval_sample_hash"):
                slug = r.get("model_slug", "")
                if slug not in matched:
                    matched[slug] = r
        if len(matched) >= 4:
            ordered_slugs = [
                f"atmospheric-persistence-h{horizon}",
                f"atmospheric-ridge-h{horizon}",
                f"atmospheric-xgb-causal-h{horizon}",
                f"atmospheric-lstm-causal-h{horizon}",
            ]
            models_out = []
            series_sample = []
            eval_hash = None
            dataset_checksum = None
            features = []
            for s in ordered_slugs:
                if s in matched:
                    r = matched[s]
                    eval_hash = eval_hash or r.get("eval_sample_hash")
                    dataset_checksum = dataset_checksum or r.get("dataset_checksum")
                    features = features or r.get("feature_list", [])
                    if not series_sample:
                        series_sample = r.get("artifacts", {}).get("series_sample", [])
                    models_out.append(
                        {
                            "model_slug": s,
                            "architecture": r.get("architecture"),
                            "duration_seconds": r.get("duration_seconds"),
                            "metrics": r.get("metrics"),
                            "checkpoint_path": r.get("checkpoint_path", ""),
                        }
                    )
            if models_out:
                return {
                    "status": "completed",
                    "horizon": target_h,
                    "eval_sample_hash": eval_hash,
                    "eval_count": len(series_sample),
                    "dataset_checksum": dataset_checksum,
                    "features": features,
                    "models": models_out,
                    "series_sample": series_sample,
                }

    return run_causal_horizon_benchmark(horizon=horizon, seed=42, lstm_epochs=8)


@router.get("/benchmarks/compare")
def get_controlled_benchmark_comparison(
    domain: Optional[str] = Query(default=None),
) -> Dict[str, Any]:
    """Return unified scientific benchmark comparison with explicit controlled/uncontrolled flags."""
    return compare_experiments_controlled(domain=domain)


@router.get("/benchmarks/verify-checkpoint/{run_key}")
def verify_experiment_checkpoint(run_key: str) -> Dict[str, Any]:
    detail = load_experiment_detail(run_key)
    if not detail:
        raise HTTPException(status_code=404, detail=f"Experiment '{run_key}' not found")
    ckpt_path = detail.get("checkpoint_path")
    recorded_sha = detail.get("checkpoint_sha256")
    actual_sha = compute_file_sha256(ckpt_path) if ckpt_path else None
    return {
        "run_key": run_key,
        "checkpoint_path": ckpt_path,
        "checkpoint_exists": bool(actual_sha),
        "recorded_sha256": recorded_sha,
        "actual_sha256": actual_sha,
        "checksum_verified": bool(actual_sha and recorded_sha and actual_sha == recorded_sha),
    }


@router.get("/telemetry/history")
def get_telemetry_history() -> Dict[str, Any]:
    return {
        "connected_clients": len(telemetry_hub.connections),
        "events": list(telemetry_hub.history),
    }


@router.post("/telemetry/replay")
async def trigger_historical_replay(req: ReplayRequest, background_tasks: BackgroundTasks) -> Dict[str, Any]:
    limit = min(max(1, req.limit), 40)
    background_tasks.add_task(stream_historical_uci_replay, limit, req.interval_sec)
    return {
        "status": "replay_started",
        "limit": limit,
        "provenance": "historical_replay",
        "source": "UCI Air Quality Historical Archive",
    }
