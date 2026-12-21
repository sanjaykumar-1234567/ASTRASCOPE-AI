from typing import Any, Dict, Literal
from fastapi import APIRouter, Query
from pydantic import BaseModel, Field

from app.experiments.tracker import list_experiment_details
from app.intelligence.atmospheric.anomalies import (
    detect_air_quality_anomalies,
    query_openaq_locations,
    query_openmeteo_era5_sample,
)
from app.intelligence.cosmic.acquisition import inspect_galaxy10_status
from app.intelligence.cosmic.discovery import (
    query_mast_jwst_status,
    query_sdss_dr18_sample,
)
from app.intelligence.cross_domain.graph import build_cross_domain_knowledge_graph
from app.intelligence.datasets.catalog import OFFICIAL_DATASETS
from app.intelligence.datasets.pipelines import get_manifest
from app.intelligence.explainability.service import build_explainability_summary
from app.intelligence.planetary.indices import analyze_geospatial_disaster_readiness
from app.intelligence.satellite.mission import propagate_sgp4_missions
from app.intelligence.simulation.studio import run_scientific_simulation

router = APIRouter(prefix="/api/v4", tags=["astrascope-v4-phase4"])


class SimulationRequest(BaseModel):
    scenario: Literal[
        "wildfire_spread",
        "flood_extent",
        "pollution_dispersion",
        "vegetation_change",
    ] = "wildfire_spread"
    wind_speed: float = Field(default=12.0, ge=0.0, le=100.0)
    wind_direction_deg: float = Field(default=45.0, ge=-180.0, le=360.0)
    moisture_or_roughness: float = Field(default=0.35, ge=0.0, le=1.0)
    intensity: float = Field(default=1.0, ge=0.1, le=3.0)
    steps: int = Field(default=12, ge=3, le=24)


@router.get("/command-center/summary")
def get_command_center_summary() -> Dict[str, Any]:
    """Return real aggregated metrics across all domains (no fabricated KPIs)."""
    runs = list_experiment_details()
    datasets_status = {}
    for slug in OFFICIAL_DATASETS:
        m = get_manifest(slug)
        datasets_status[slug] = {
            "processed": bool(m),
            "records": m.get("number_of_records", 0) if m else 0,
            "quality_score": m.get("data_quality_results", {}).get("quality_score") if m else None,
        }

    atmo_anom = detect_air_quality_anomalies(limit=5)
    missions = propagate_sgp4_missions(duration_minutes=30, step_minutes=15)

    return {
        "total_completed_experiments": len(runs),
        "latest_experiments": [
            {
                "run_key": r["run_key"],
                "domain": r["domain"],
                "architecture": r["architecture"],
                "timestamp": r["timestamp"],
                "metrics": {
                    k: v
                    for k, v in r.get("metrics", {}).items()
                    if k not in {"confusion_matrix", "per_class", "class_names"}
                },
            }
            for r in runs[:5]
        ],
        "datasets": datasets_status,
        "atmospheric_anomalies_detected": atmo_anom.get("anomaly_count", 0),
        "tracked_sgp4_satellites": len(missions.get("satellites", [])),
        "satellite_provenance": missions.get("provenance"),
    }


@router.get("/cosmic/discovery")
def get_cosmic_discovery(include_external: bool = Query(default=False)) -> Dict[str, Any]:
    galaxy10 = inspect_galaxy10_status()
    connectors: Dict[str, Any] = {
        "sdss_dr18": {"source": "SDSS DR18 SkyServer", "status": "ready_on_demand"},
        "mast_jwst": {"source": "STScI MAST JWST Public Archive", "status": "ready_on_demand"},
    }
    if include_external:
        connectors["sdss_dr18"] = query_sdss_dr18_sample(limit=5)
        connectors["mast_jwst"] = query_mast_jwst_status()
    return {
        "galaxy10": galaxy10,
        "connectors": connectors,
    }


@router.get("/planetary/disaster-intelligence")
def get_planetary_disaster_intelligence() -> Dict[str, Any]:
    return analyze_geospatial_disaster_readiness()


@router.get("/atmospheric/anomalies")
def get_atmospheric_anomalies(
    z_threshold: float = Query(default=2.5, ge=1.0, le=6.0),
    include_external: bool = Query(default=False),
) -> Dict[str, Any]:
    res = detect_air_quality_anomalies(z_threshold=z_threshold)
    if include_external:
        res["external_adapters"] = {
            "openaq": query_openaq_locations(limit=5),
            "era5_openmeteo": query_openmeteo_era5_sample(),
        }
    return res


@router.get("/satellite/missions")
def get_satellite_missions(
    duration_minutes: int = Query(default=90, ge=10, le=180),
    step_minutes: int = Query(default=5, ge=1, le=15),
    min_elevation_deg: float = Query(default=10.0, ge=0.0, le=45.0),
) -> Dict[str, Any]:
    return propagate_sgp4_missions(
        duration_minutes=duration_minutes,
        step_minutes=step_minutes,
        min_elevation_deg=min_elevation_deg,
    )


@router.get("/cross-domain/graph")
def get_cross_domain_graph() -> Dict[str, Any]:
    return build_cross_domain_knowledge_graph()


@router.post("/simulation/run")
def run_simulation(req: SimulationRequest) -> Dict[str, Any]:
    return run_scientific_simulation(
        scenario=req.scenario,
        wind_speed=req.wind_speed,
        wind_direction_deg=req.wind_direction_deg,
        moisture_or_roughness=req.moisture_or_roughness,
        intensity=req.intensity,
        steps=req.steps,
    )


@router.get("/explainability/summary")
def get_explainability_summary() -> Dict[str, Any]:
    return build_explainability_summary()
