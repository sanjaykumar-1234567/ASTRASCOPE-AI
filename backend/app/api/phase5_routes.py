import hashlib
import json
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.intelligence.datasets.catalog import PROJECT_ROOT
from app.models.entities import ProceduralModelConfig, SceneConfiguration, ScientificAsset
from app.services.asset_validator import MAX_UPLOAD_BYTES, SUPPORTED_3D_FORMATS, validate_3d_asset

router = APIRouter(prefix="/api/v5", tags=["astrascope-v5-3d-studio"])

ASSETS_STORAGE_DIR = PROJECT_ROOT / "data" / "assets_3d"

ASSET_CATEGORIES = [
    "Earth",
    "Planets",
    "Moons",
    "Solar System",
    "Galaxies",
    "Spacecraft",
    "Satellites",
    "Atmosphere",
    "Scientific Structures",
    "Custom Models",
]

NASA_3D_CATALOG = [
    {
        "id": "nasa-3d-resources",
        "name": "NASA 3D Resources (Official Repository)",
        "url": "https://nasa3d.arc.nasa.gov/models",
        "license": "NASA Media Usage Guidelines (Non-commercial / Educational / Research)",
        "formats": ["GLB", "OBJ", "STL", "FBX"],
        "notes": "Download official spacecraft, Mars terrain, and Moon models manually and import via Scientific Asset Library.",
    },
    {
        "id": "nasa-eyes-assets",
        "name": "NASA Science Solar System & Spacecraft References",
        "url": "https://science.nasa.gov/3d-resources/",
        "license": "NASA Public Domain / Media Usage Guidelines",
        "formats": ["GLB", "GLTF"],
        "notes": "Verify per-model attribution before importing third-party derivatives.",
    },
]


class SceneSaveRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: str = ""
    config: Dict[str, Any]


class ProceduralConfigRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    generator_type: str = Field(..., min_length=1, max_length=64)
    seed: int = 42
    parameters: Dict[str, Any]


def _asset_to_dict(row: ScientificAsset) -> Dict[str, Any]:
    try:
        val_info = json.loads(row.validation_json or "{}")
    except json.JSONDecodeError:
        val_info = {}
    return {
        "asset_uid": row.asset_uid,
        "name": row.name,
        "category": row.category,
        "format": row.format,
        "original_filename": row.original_filename,
        "file_size_bytes": row.file_size_bytes,
        "sha256": row.sha256,
        "source": row.source,
        "license_name": row.license_name,
        "attribution": row.attribution,
        "description": row.description,
        "validation_status": row.validation_status,
        "validation": val_info,
        "file_url": f"/api/v5/assets/{row.asset_uid}/file",
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


@router.get("/assets/categories")
def get_asset_categories() -> Dict[str, Any]:
    return {"categories": ASSET_CATEGORIES, "supported_formats": sorted(SUPPORTED_3D_FORMATS)}


@router.get("/assets")
def list_assets(
    category: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    query = db.query(ScientificAsset)
    if category and category != "All":
        query = query.filter(ScientificAsset.category == category)
    rows = query.order_by(ScientificAsset.id.desc()).all()
    items = [_asset_to_dict(r) for r in rows]
    if q:
        ql = q.strip().lower()
        items = [
            it for it in items
            if ql in it["name"].lower() or ql in it["description"].lower() or ql in it["original_filename"].lower()
        ]
    return items


@router.post("/assets/upload")
async def upload_3d_asset(
    file: UploadFile = File(...),
    name: str = Form(...),
    category: str = Form("Custom Models"),
    source: str = Form("User Upload"),
    license_name: str = Form("Unspecified"),
    attribution: str = Form(""),
    description: str = Form(""),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    orig_name = Path(file.filename or "model.glb").name
    ext = Path(orig_name).suffix.lower().lstrip(".")
    if ext not in SUPPORTED_3D_FORMATS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported 3D format '.{ext}'. Allowed: {sorted(SUPPORTED_3D_FORMATS)}",
        )
    if category not in ASSET_CATEGORIES:
        category = "Custom Models"

    raw_bytes = await file.read()
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail=f"File exceeds {MAX_UPLOAD_BYTES // (1024 * 1024)} MB limit.")

    asset_uid = str(uuid.uuid4())[:12]
    ASSETS_STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    safe_dest = ASSETS_STORAGE_DIR / f"{asset_uid}.{ext}"
    safe_dest.write_bytes(raw_bytes)

    validation = validate_3d_asset(safe_dest, ext)
    if validation.get("status") == "invalid":
        safe_dest.unlink(missing_ok=True)
        raise HTTPException(
            status_code=422,
            detail=f"3D asset validation failed: {'; '.join(validation.get('warnings', ['Invalid structure']))}",
        )

    sha256 = hashlib.sha256(raw_bytes).hexdigest()
    row = ScientificAsset(
        asset_uid=asset_uid,
        name=name.strip() or orig_name,
        category=category,
        format=ext,
        original_filename=orig_name,
        storage_path=str(safe_dest),
        file_size_bytes=len(raw_bytes),
        sha256=sha256,
        source=source,
        license_name=license_name,
        attribution=attribution,
        description=description,
        validation_status=validation["status"],
        validation_json=json.dumps(validation),
    )
    try:
        db.add(row)
        db.commit()
        db.refresh(row)
    except Exception as exc:
        safe_dest.unlink(missing_ok=True)
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to persist asset metadata: {exc}") from exc

    return _asset_to_dict(row)


@router.get("/assets/{asset_uid}")
def get_asset_detail(asset_uid: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    row = db.query(ScientificAsset).filter(ScientificAsset.asset_uid == asset_uid).first()
    if not row:
        raise HTTPException(status_code=404, detail=f"Asset '{asset_uid}' not found")
    return _asset_to_dict(row)


@router.get("/assets/{asset_uid}/file")
def download_asset_file(asset_uid: str, db: Session = Depends(get_db)):
    row = db.query(ScientificAsset).filter(ScientificAsset.asset_uid == asset_uid).first()
    if not row or not Path(row.storage_path).exists():
        raise HTTPException(status_code=404, detail=f"Asset file '{asset_uid}' not found")
    media_type = "model/gltf-binary" if row.format == "glb" else "model/gltf+json" if row.format == "gltf" else "application/octet-stream"
    return FileResponse(path=row.storage_path, media_type=media_type, filename=row.original_filename)


@router.post("/assets/{asset_uid}/validate")
def revalidate_asset(asset_uid: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    row = db.query(ScientificAsset).filter(ScientificAsset.asset_uid == asset_uid).first()
    if not row or not Path(row.storage_path).exists():
        raise HTTPException(status_code=404, detail=f"Asset '{asset_uid}' not found")
    val = validate_3d_asset(Path(row.storage_path), row.format)
    row.validation_status = val["status"]
    row.validation_json = json.dumps(val)
    db.commit()
    db.refresh(row)
    return _asset_to_dict(row)


@router.delete("/assets/{asset_uid}")
def delete_asset(asset_uid: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    row = db.query(ScientificAsset).filter(ScientificAsset.asset_uid == asset_uid).first()
    if not row:
        raise HTTPException(status_code=404, detail=f"Asset '{asset_uid}' not found")
    Path(row.storage_path).unlink(missing_ok=True)
    db.delete(row)
    db.commit()
    return {"deleted": True, "asset_uid": asset_uid}


@router.get("/scenes")
def list_scenes(db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    rows = db.query(SceneConfiguration).order_by(SceneConfiguration.id.desc()).all()
    return [
        {
            "scene_uid": r.scene_uid,
            "name": r.name,
            "description": r.description,
            "config": json.loads(r.config_json or "{}"),
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.post("/scenes")
def save_scene(req: SceneSaveRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    uid = f"scene-{str(uuid.uuid4())[:8]}"
    row = SceneConfiguration(
        scene_uid=uid,
        name=req.name,
        description=req.description,
        config_json=json.dumps(req.config),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"scene_uid": row.scene_uid, "name": row.name, "config": req.config}


@router.get("/procedural/configs")
def list_procedural_configs(db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    rows = db.query(ProceduralModelConfig).order_by(ProceduralModelConfig.id.desc()).all()
    return [
        {
            "config_uid": r.config_uid,
            "name": r.name,
            "generator_type": r.generator_type,
            "seed": r.seed,
            "parameters": json.loads(r.parameters_json or "{}"),
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.post("/procedural/configs")
def save_procedural_config(req: ProceduralConfigRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    uid = f"proc-{str(uuid.uuid4())[:8]}"
    row = ProceduralModelConfig(
        config_uid=uid,
        name=req.name,
        generator_type=req.generator_type,
        seed=req.seed,
        parameters_json=json.dumps(req.parameters),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {
        "config_uid": row.config_uid,
        "name": row.name,
        "generator_type": row.generator_type,
        "seed": row.seed,
        "parameters": req.parameters,
    }


@router.get("/external/catalog")
def get_external_3d_catalog() -> Dict[str, Any]:
    return {
        "sources": NASA_3D_CATALOG,
        "blender_workflow": "Blender -> Export glTF 2.0 (.glb, +Y Up, Apply Modifiers, Embed Textures) -> Upload to Scientific Asset Library",
    }
