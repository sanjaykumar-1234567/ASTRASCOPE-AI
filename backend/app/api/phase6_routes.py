import json
from typing import Any, Dict, List, Optional
import uuid
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.entities import DatasetProvenanceRecord, DigitalTwinConfig, IngestionJobRecord
from app.services.phase6_ingestion import (
    VERIFIED_EXTERNAL_3D_CATALOG,
    import_external_3d_asset,
    ingest_geojson_bytes,
    ingest_open_meteo_atmosphere,
    list_provenance_records,
)
from app.services.source_registry import check_source_health, list_sources

router = APIRouter(prefix="/api/v6", tags=["astrascope-v6-phase6"])


class OpenMeteoRequest(BaseModel):
    latitude: float = Field(default=41.9028, ge=-90.0, le=90.0)
    longitude: float = Field(default=12.4964, ge=-180.0, le=180.0)
    location_name: str = Field(default="Rome Observatory", min_length=1, max_length=150)


class ExternalAssetImportRequest(BaseModel):
    external_id: str = Field(..., min_length=2, max_length=100)


class DigitalTwinConfigIn(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    target_module: str = Field(..., min_length=2, max_length=80)
    config: Dict[str, Any] = Field(default_factory=dict)


@router.get("/sources")
def get_sources(db: Session = Depends(get_db)) -> Dict[str, Any]:
    items = list_sources(db)
    return {"total": len(items), "sources": items}


@router.post("/sources/{source_id}/check")
def run_source_health_check(source_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    try:
        return check_source_health(db, source_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/provenance")
def get_provenance(
    domain: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=200),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    return list_provenance_records(db, domain=domain, limit=limit)


@router.post("/geospatial/ingest")
async def ingest_geojson(
    file: UploadFile = File(...),
    dataset_name: str = Form("Uploaded GeoJSON Layer"),
    source: str = Form("User Geospatial Upload"),
    license_name: str = Form("CC BY 4.0"),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    raw = await file.read()
    try:
        return ingest_geojson_bytes(
            db,
            raw_bytes=raw,
            filename=file.filename or "layer.geojson",
            dataset_name=dataset_name,
            source=source,
            license_name=license_name,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/geospatial/geojson/{record_uid}")
def get_geospatial_geojson(record_uid: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    rec = db.query(DatasetProvenanceRecord).filter(DatasetProvenanceRecord.record_uid == record_uid).first()
    if not rec or not rec.storage_path:
        raise HTTPException(status_code=404, detail="Geospatial record not found")
    try:
        with open(rec.storage_path, "r", encoding="utf-8") as f:
            geo = json.load(f)
    except Exception as exc:
        raise HTTPException(status_code=404, detail=f"GeoJSON file unavailable: {exc}") from exc
    return {"record_uid": rec.record_uid, "dataset_name": rec.dataset_name, "crs": rec.crs, "geojson": geo}


@router.post("/atmospheric/ingest-openmeteo")
def ingest_openmeteo(req: OpenMeteoRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    try:
        return ingest_open_meteo_atmosphere(db, req.latitude, req.longitude, req.location_name)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Open-Meteo ingestion failed: {exc}") from exc


@router.get("/external-assets/catalog")
def get_external_assets_catalog() -> Dict[str, Any]:
    return {"total": len(VERIFIED_EXTERNAL_3D_CATALOG), "items": VERIFIED_EXTERNAL_3D_CATALOG}


@router.post("/external-assets/import")
def import_external_asset(req: ExternalAssetImportRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    try:
        return import_external_3d_asset(db, req.external_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"External asset download failed: {exc}") from exc


@router.get("/digital-twin/configs")
def list_digital_twin_configs(
    target_module: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    q = db.query(DigitalTwinConfig)
    if target_module:
        q = q.filter(DigitalTwinConfig.target_module == target_module)
    rows = q.order_by(DigitalTwinConfig.updated_at.desc()).all()
    return {
        "total": len(rows),
        "configs": [
            {
                "twin_uid": r.twin_uid,
                "name": r.name,
                "target_module": r.target_module,
                "config": json.loads(r.config_json or "{}"),
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ],
    }


@router.post("/digital-twin/configs")
def save_digital_twin_config(req: DigitalTwinConfigIn, db: Session = Depends(get_db)) -> Dict[str, Any]:
    uid = f"twin-{uuid.uuid4().hex[:10]}"
    row = DigitalTwinConfig(
        twin_uid=uid,
        name=req.name,
        target_module=req.target_module,
        config_json=json.dumps(req.config),
    )
    db.add(row)
    db.commit()
    return {"twin_uid": uid, "name": row.name, "target_module": row.target_module}


@router.get("/jobs")
def list_ingestion_jobs(db: Session = Depends(get_db)) -> Dict[str, Any]:
    rows = db.query(IngestionJobRecord).order_by(IngestionJobRecord.created_at.desc()).limit(50).all()
    return {
        "total": len(rows),
        "jobs": [
            {
                "job_uid": r.job_uid,
                "job_type": r.job_type,
                "source_id": r.source_id,
                "status": r.status,
                "detail": r.detail,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ],
    }
