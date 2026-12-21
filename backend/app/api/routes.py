import json
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.database.session import get_db
from app.models.entities import (
    DatasetRecord,
    ExperimentRun,
    ModelRegistration,
    SimulationConfig,
)
from app.schemas.common import (
    DatasetOut,
    DomainSummary,
    ExperimentOut,
    HealthResponse,
    MetadataResponse,
    ModelOut,
    VisualizationConfigCollection,
    VisualizationConfigOut,
)

router = APIRouter(prefix="/api/v1", tags=["astrascope-v1"])


@router.get("/health", response_model=HealthResponse)
def health_check(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> HealthResponse:
    """Verify service availability and SQLite database connectivity."""
    db_ok = False
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Database health check failed: {exc}") from exc

    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        database_connected=db_ok,
        timestamp=datetime.now(timezone.utc),
    )


@router.get("/metadata", response_model=MetadataResponse)
def get_metadata(settings: Settings = Depends(get_settings)) -> MetadataResponse:
    """Return platform identity, active phase, and domain architecture metadata."""
    return MetadataResponse(
        name=settings.app_name,
        tagline=settings.app_tagline,
        version=settings.app_version,
        phase="Phase 10: Universal & Planetary Scientific Intelligence Platform",
        environment=settings.environment,
        websocket_ready=True,
        websocket_endpoint="/ws/telemetry",
        domains=[
            DomainSummary(
                id="cosmic",
                name="Cosmic Intelligence",
                description="Astronomical observations, Galaxy10 SDSS classification, and anomaly detection.",
                phase_status="operational_ml_dl_and_3d_observatory",
            ),
            DomainSummary(
                id="planetary",
                name="Planetary Intelligence",
                description="Sentinel-2 L2A GeoTIFF indices, EuroSAT classification, and Earth Digital Twin.",
                phase_status="operational_ml_dl_and_3d_observatory",
            ),
            DomainSummary(
                id="atmospheric",
                name="Atmospheric Intelligence",
                description="Causal air-quality forecasting, conformal intervals, and atmospheric anomaly detection.",
                phase_status="operational_ml_dl_and_3d_observatory",
            ),
        ],
    )


@router.get("/datasets", response_model=List[DatasetOut])
def list_datasets(
    domain: Optional[str] = Query(default=None, description="Filter by domain: cosmic, planetary, atmospheric"),
    db: Session = Depends(get_db),
) -> List[DatasetOut]:
    """Return registered datasets (Phase 1 sample and reference catalog)."""
    query = db.query(DatasetRecord)
    if domain:
        query = query.filter(DatasetRecord.domain == domain.lower())
    return query.order_by(DatasetRecord.id.asc()).all()


@router.get("/models", response_model=List[ModelOut])
def list_models(
    domain: Optional[str] = Query(default=None, description="Filter by domain: cosmic, planetary, atmospheric"),
    db: Session = Depends(get_db),
) -> List[ModelOut]:
    """Return registered model scaffolds. No trained weights or fabricated metrics in Phase 1."""
    query = db.query(ModelRegistration)
    if domain:
        query = query.filter(ModelRegistration.domain == domain.lower())
    return query.order_by(ModelRegistration.id.asc()).all()


@router.get("/experiments", response_model=List[ExperimentOut])
def list_experiments(
    domain: Optional[str] = Query(default=None, description="Filter by domain: cosmic, planetary, atmospheric"),
    db: Session = Depends(get_db),
) -> List[ExperimentOut]:
    """Return experiment run records."""
    query = db.query(ExperimentRun)
    if domain:
        query = query.filter(ExperimentRun.domain == domain.lower())
    rows = query.order_by(ExperimentRun.id.asc()).all()
    results: List[ExperimentOut] = []
    for row in rows:
        try:
            params = json.loads(row.parameters_json or "{}")
        except json.JSONDecodeError:
            params = {}
        results.append(
            ExperimentOut(
                id=row.id,
                run_key=row.run_key,
                name=row.name,
                domain=row.domain,
                model_slug=row.model_slug,
                dataset_slug=row.dataset_slug,
                status=row.status,
                parameters=params,
                notes=row.notes,
                created_at=row.created_at,
            )
        )
    return results


@router.get("/visualizations/config", response_model=VisualizationConfigCollection)
def get_visualization_configs(db: Session = Depends(get_db)) -> VisualizationConfigCollection:
    """Return configuration metadata for the four Phase 1 3D visualization engines."""
    rows = db.query(SimulationConfig).order_by(SimulationConfig.id.asc()).all()
    items: List[VisualizationConfigOut] = []
    for row in rows:
        try:
            cfg = json.loads(row.config_json or "{}")
        except json.JSONDecodeError:
            cfg = {}
        items.append(
            VisualizationConfigOut(
                slug=row.slug,
                name=row.name,
                visualization_type=row.visualization_type,
                is_illustrative=row.is_illustrative,
                config=cfg,
                updated_at=row.updated_at,
            )
        )
    return VisualizationConfigCollection(
        items=items,
        note="Phase 1 visualization configurations. Illustrative simulations are explicitly flagged.",
    )


ws_router = APIRouter(tags=["websocket-scaffold"])


@ws_router.websocket("/ws/telemetry")
async def telemetry_websocket(websocket: WebSocket) -> None:
    """WebSocket scaffold for future real-time visualization and model inference streams."""
    await websocket.accept()
    await websocket.send_json(
        {
            "type": "connection_ack",
            "service": "ASTRASCOPE AI",
            "mode": "phase1_scaffold",
            "message": "WebSocket channel ready for Phase 2 real-time telemetry and inference.",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )
    try:
        while True:
            data = await websocket.receive_text()
            await websocket.send_json(
                {
                    "type": "echo_ack",
                    "received": data,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
            )
    except WebSocketDisconnect:
        return
