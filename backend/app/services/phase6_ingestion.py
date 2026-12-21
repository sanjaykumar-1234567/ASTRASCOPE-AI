from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
from typing import Any, Dict, List, Optional
import uuid
import requests
from sqlalchemy.orm import Session

from app.intelligence.datasets.catalog import OFFICIAL_DATASETS
from app.intelligence.datasets.pipelines import get_manifest
from app.models.entities import DatasetProvenanceRecord, ScientificAsset
from app.services.asset_validator import MAX_UPLOAD_BYTES, SUPPORTED_3D_FORMATS, validate_3d_asset

REPO_ROOT = Path(__file__).resolve().parents[3]
GEO_STORAGE_DIR = REPO_ROOT / "data" / "processed" / "geospatial"
ATMO_STORAGE_DIR = REPO_ROOT / "data" / "processed" / "atmospheric_live"
ASSET_STORAGE_DIR = REPO_ROOT / "data" / "assets_3d"

# Verified official NASA 3D Resources GitHub repository catalog entries (GLB models).
# These point to the official nasa/NASA-3D-Resources repository; availability is checked live at import time.
VERIFIED_EXTERNAL_3D_CATALOG: List[Dict[str, Any]] = [
    {
        "external_id": "nasa-jwst-glb",
        "name": "James Webb Space Telescope (NASA 3D Resources)",
        "provider": "NASA 3D Resources",
        "category": "Spacecraft",
        "format": "glb",
        "source_url": "https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/James%20Webb%20Space%20Telescope%20(A)/James%20Webb%20Space%20Telescope%20(A).glb",
        "license_name": "NASA Open Source / Public Domain",
        "attribution": "NASA / Goddard Space Flight Center",
        "description": "Official NASA 3D model of the James Webb Space Telescope.",
    },
    {
        "external_id": "nasa-ingenuity-glb",
        "name": "Ingenuity Mars Helicopter (NASA 3D Resources)",
        "provider": "NASA 3D Resources",
        "category": "Spacecraft",
        "format": "glb",
        "source_url": "https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/Ingenuity%20Mars%20Helicopter/Ingenuity%20Mars%20Helicopter.glb",
        "license_name": "NASA Open Source / Public Domain",
        "attribution": "NASA / Jet Propulsion Laboratory",
        "description": "Official NASA 3D model of the Mars Ingenuity Helicopter.",
    },
    {
        "external_id": "nasa-voyager-glb",
        "name": "Voyager Spacecraft (NASA 3D Resources)",
        "provider": "NASA 3D Resources",
        "category": "Spacecraft",
        "format": "glb",
        "source_url": "https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/Voyager/Voyager.glb",
        "license_name": "NASA Open Source / Public Domain",
        "attribution": "NASA / Jet Propulsion Laboratory",
        "description": "Official NASA 3D model of the Voyager interstellar probe.",
    },
]


def _sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def ensure_provenance_seeded(db: Session) -> None:
    """Seed provenance records for verified existing datasets without overwriting."""
    existing_uids = {r.record_uid for r in db.query(DatasetProvenanceRecord).all()}
    added = False

    for slug, info in OFFICIAL_DATASETS.items():
        uid = f"prov-{slug}"
        if uid in existing_uids:
            continue
        manifest = get_manifest(slug)
        if not manifest:
            continue
        quality = manifest.get("data_quality_results", {})
        db.add(
            DatasetProvenanceRecord(
                record_uid=uid,
                domain=getattr(info, "domain", "scientific"),
                source=getattr(info, "official_url", getattr(info, "source_url", "Official")),
                provider=getattr(info, "provider", "Official Scientific Repository"),
                dataset_name=getattr(info, "name", slug),
                license_name=getattr(info, "license_name", getattr(info, "license", "Public / Research")),
                observation_period=manifest.get("observation_period", "Historical Archive"),
                geographic_coverage=manifest.get("geographic_coverage", "Non-georeferenced patches / single-station"),
                spatial_resolution=manifest.get("spatial_resolution", "N/A"),
                temporal_resolution=manifest.get("temporal_resolution", "N/A"),
                crs="N/A (Non-georeferenced)" if slug == "eurosat_rgb" else "WGS84 Station (41.9N, 12.5E)",
                file_format="JPEG/PNG" if "eurosat" in slug else "CSV" if "air" in slug else "HDF5",
                file_size_bytes=int(manifest.get("total_bytes", 0)),
                sha256_checksum=str(manifest.get("checksum", "")),
                validation_status="validated" if manifest.get("processing_status") == "completed" else "pending",
                missing_data_pct=float(quality.get("missing_rate_pct", 0.0)),
                quality_score=float(quality.get("quality_score", 95.0)),
                cache_status="local_disk",
                storage_path=str(manifest.get("processed_dir", "")),
                processing_history_json=json.dumps([
                    {"step": "Phase 2 Ingestion & Validation", "status": "completed", "records": manifest.get("number_of_records", 0)}
                ]),
            )
        )
        added = True

    if added:
        db.commit()


def list_provenance_records(db: Session, domain: Optional[str] = None, limit: int = 100) -> Dict[str, Any]:
    ensure_provenance_seeded(db)
    q = db.query(DatasetProvenanceRecord)
    if domain:
        q = q.filter(DatasetProvenanceRecord.domain == domain)
    rows = q.order_by(DatasetProvenanceRecord.acquisition_time.desc()).limit(limit).all()

    items = [
        {
            "record_uid": r.record_uid,
            "domain": r.domain,
            "source": r.source,
            "provider": r.provider,
            "dataset_name": r.dataset_name,
            "license_name": r.license_name,
            "acquisition_time": r.acquisition_time.isoformat() if r.acquisition_time else None,
            "observation_period": r.observation_period,
            "geographic_coverage": r.geographic_coverage,
            "spatial_resolution": r.spatial_resolution,
            "temporal_resolution": r.temporal_resolution,
            "crs": r.crs,
            "file_format": r.file_format,
            "file_size_bytes": r.file_size_bytes,
            "sha256_checksum": r.sha256_checksum,
            "validation_status": r.validation_status,
            "missing_data_pct": r.missing_data_pct,
            "quality_score": r.quality_score,
            "cache_status": r.cache_status,
            "processing_history": json.loads(r.processing_history_json or "[]"),
        }
        for r in rows
    ]

    # Analytics derived strictly from stored DB rows
    format_counts: Dict[str, int] = {}
    validation_counts: Dict[str, int] = {}
    domain_bytes: Dict[str, int] = {}
    total_bytes = 0
    for it in items:
        format_counts[it["file_format"]] = format_counts.get(it["file_format"], 0) + 1
        validation_counts[it["validation_status"]] = validation_counts.get(it["validation_status"], 0) + 1
        domain_bytes[it["domain"]] = domain_bytes.get(it["domain"], 0) + it["file_size_bytes"]
        total_bytes += it["file_size_bytes"]

    avg_quality = round(sum(it["quality_score"] for it in items) / len(items), 2) if items else 0.0

    return {
        "total": len(items),
        "records": items,
        "analytics": {
            "total_storage_bytes": total_bytes,
            "average_quality_score": avg_quality,
            "format_distribution": [{"format": k, "count": v} for k, v in format_counts.items()],
            "validation_outcomes": [{"status": k, "count": v} for k, v in validation_counts.items()],
            "storage_by_domain": [{"domain": k, "bytes": v} for k, v in domain_bytes.items()],
        },
    }


def ingest_geojson_bytes(
    db: Session,
    raw_bytes: bytes,
    filename: str,
    dataset_name: str,
    source: str = "User Geospatial Upload",
    license_name: str = "CC BY 4.0",
) -> Dict[str, Any]:
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise ValueError("File exceeds 50 MB size limit")
    try:
        geo = json.loads(raw_bytes.decode("utf-8"))
    except Exception as exc:
        raise ValueError(f"Invalid GeoJSON encoding/JSON: {exc}") from exc

    gtype = geo.get("type")
    if gtype not in {"FeatureCollection", "Feature", "Polygon", "MultiPolygon", "Point", "LineString"}:
        raise ValueError(f"Unsupported GeoJSON root type: {gtype}")

    features = geo.get("features", [geo] if gtype == "Feature" else [])
    lons: List[float] = []
    lats: List[float] = []

    def _collect_coords(obj: Any) -> None:
        if isinstance(obj, list):
            if len(obj) >= 2 and isinstance(obj[0], (int, float)) and isinstance(obj[1], (int, float)):
                lon, lat = float(obj[0]), float(obj[1])
                if not (-180.0 <= lon <= 180.0 and -90.0 <= lat <= 90.0):
                    raise ValueError(f"Out-of-range WGS84 coordinate: [{lon}, {lat}]")
                lons.append(lon)
                lats.append(lat)
            else:
                for item in obj:
                    _collect_coords(item)

    if gtype in {"FeatureCollection", "Feature"}:
        for feat in features:
            _collect_coords((feat or {}).get("geometry", {}).get("coordinates", []))
    else:
        _collect_coords(geo.get("coordinates", []))

    if not lons or not lats:
        raise ValueError("GeoJSON contains no valid coordinates")

    bounds = [min(lons), min(lats), max(lons), max(lats)]
    GEO_STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    uid = f"geo-{uuid.uuid4().hex[:10]}"
    out_path = GEO_STORAGE_DIR / f"{uid}.geojson"
    out_path.write_bytes(raw_bytes)
    sha = _sha256_bytes(raw_bytes)

    rec = DatasetProvenanceRecord(
        record_uid=uid,
        domain="planetary",
        source=source,
        provider="Geospatial Ingestion Pipeline",
        dataset_name=dataset_name or filename,
        license_name=license_name,
        observation_period=datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        geographic_coverage=f"BBox [{bounds[0]:.3f}, {bounds[1]:.3f}, {bounds[2]:.3f}, {bounds[3]:.3f}]",
        spatial_resolution="Vector (GeoJSON)",
        temporal_resolution="Snapshot",
        crs="EPSG:4326 (WGS84)",
        file_format="GeoJSON",
        file_size_bytes=len(raw_bytes),
        sha256_checksum=sha,
        validation_status="validated",
        missing_data_pct=0.0,
        quality_score=100.0,
        cache_status="local_disk",
        storage_path=str(out_path),
        processing_history_json=json.dumps([
            {"step": "WGS84 Coordinate & Schema Validation", "status": "passed", "feature_count": len(features) or 1}
        ]),
    )
    db.add(rec)
    db.commit()
    return {
        "record_uid": uid,
        "dataset_name": rec.dataset_name,
        "crs": rec.crs,
        "bounds": bounds,
        "feature_count": len(features) or 1,
        "sha256_checksum": sha,
        "geojson": geo,
    }


def ingest_open_meteo_atmosphere(
    db: Session,
    latitude: float = 41.9028,
    longitude: float = 12.4964,
    location_name: str = "Rome Observatory (UCI Reference Coords)",
) -> Dict[str, Any]:
    url = (
        f"https://api.open-meteo.com/v1/forecast?latitude={latitude}&longitude={longitude}"
        "&hourly=temperature_2m,relative_humidity_2m,surface_pressure,cloud_cover,wind_speed_10m,wind_direction_10m,precipitation"
        "&forecast_days=2&timezone=UTC"
    )
    resp = requests.get(url, timeout=8)
    resp.raise_for_status()
    payload = resp.json()
    hourly = payload.get("hourly", {})
    times = hourly.get("time", [])
    if not times:
        raise ValueError("Open-Meteo response missing hourly timestamps")

    ATMO_STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    uid = f"atmo-openmeteo-{uuid.uuid4().hex[:8]}"
    raw_bytes = json.dumps(payload, indent=2).encode("utf-8")
    out_path = ATMO_STORAGE_DIR / f"{uid}.json"
    out_path.write_bytes(raw_bytes)
    sha = _sha256_bytes(raw_bytes)

    rec = DatasetProvenanceRecord(
        record_uid=uid,
        domain="atmospheric",
        source="https://api.open-meteo.com/v1/forecast",
        provider="Open-Meteo (ECMWF IFS / ERA5)",
        dataset_name=f"Open-Meteo Atmospheric Profile — {location_name}",
        license_name="CC BY 4.0",
        observation_period=f"{times[0]} to {times[-1]}",
        geographic_coverage=f"Point ({latitude:.4f}°, {longitude:.4f}°)",
        spatial_resolution="~9 km (ECMWF IFS)",
        temporal_resolution="1 hour",
        crs="EPSG:4326",
        file_format="JSON",
        file_size_bytes=len(raw_bytes),
        sha256_checksum=sha,
        validation_status="validated",
        missing_data_pct=0.0,
        quality_score=99.0,
        cache_status="local_disk",
        storage_path=str(out_path),
        processing_history_json=json.dumps([
            {"step": "Open-Meteo Hourly Atmospheric Ingestion", "status": "completed", "timesteps": len(times)}
        ]),
    )
    db.add(rec)
    db.commit()

    return {
        "record_uid": uid,
        "location_name": location_name,
        "latitude": payload.get("latitude", latitude),
        "longitude": payload.get("longitude", longitude),
        "provenance": "REAL_MODEL_FORECAST (Open-Meteo ECMWF IFS)",
        "attribution": "Open-Meteo.com (CC BY 4.0)",
        "sha256_checksum": sha,
        "hourly": hourly,
    }


def import_external_3d_asset(db: Session, external_id: str) -> Dict[str, Any]:
    entry = next((e for e in VERIFIED_EXTERNAL_3D_CATALOG if e["external_id"] == external_id), None)
    if not entry:
        raise ValueError(f"Unknown external_id: {external_id}")

    resp = requests.get(entry["source_url"], timeout=20)
    resp.raise_for_status()
    raw_bytes = resp.content
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise ValueError("External asset exceeds 50 MB size limit")

    ASSET_STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    fmt = entry["format"].lower().lstrip(".")
    if fmt not in SUPPORTED_3D_FORMATS:
        raise ValueError(f"Unsupported format: {fmt}")
    ext = f".{fmt}"

    asset_uid = uuid.uuid4().hex[:12]
    stored_filename = f"{asset_uid}_{external_id}{ext}"
    file_path = ASSET_STORAGE_DIR / stored_filename
    file_path.write_bytes(raw_bytes)

    validation = validate_3d_asset(file_path, ext)
    if validation.get("status") == "invalid":
        file_path.unlink(missing_ok=True)
        raise ValueError("; ".join(validation.get("warnings", ["Invalid 3D asset"])))

    sha = _sha256_bytes(raw_bytes)
    asset = ScientificAsset(
        asset_uid=asset_uid,
        name=entry["name"],
        category=entry["category"],
        file_format=fmt,
        file_size_bytes=len(raw_bytes),
        sha256_checksum=sha,
        storage_path=str(file_path),
        vertex_count=validation.get("vertex_count", 0),
        triangle_count=validation.get("triangle_count", 0),
        mesh_count=validation.get("mesh_count", 0),
        bounding_box_json=json.dumps(validation.get("bounding_box")),
        texture_info_json=json.dumps({"material_count": validation.get("material_count", 0), "texture_count": validation.get("texture_count", 0)}),
        source=entry["provider"],
        license_name=entry["license_name"],
        attribution=entry["attribution"],
        description=entry["description"],
        validation_status=validation.get("status", "valid"),
        validation_json=json.dumps(validation),
    )
    db.add(asset)

    prov_uid = f"prov-asset-{asset_uid}"
    db.add(
        DatasetProvenanceRecord(
            record_uid=prov_uid,
            domain="3d_assets",
            source=entry["source_url"],
            provider=entry["provider"],
            dataset_name=entry["name"],
            license_name=entry["license_name"],
            observation_period="Static 3D CAD/Mesh",
            geographic_coverage="N/A",
            spatial_resolution=f"{validation.get('mesh_count', 0)} meshes / {validation.get('vertex_count', 0)} vertices",
            temporal_resolution="N/A",
            crs="glTF Y-up Right-Handed",
            file_format=fmt.upper(),
            file_size_bytes=len(raw_bytes),
            sha256_checksum=sha,
            validation_status=validation.get("status", "valid"),
            missing_data_pct=0.0,
            quality_score=100.0 if validation.get("status") == "valid" else 75.0,
            cache_status="local_disk",
            storage_path=str(file_path),
            processing_history_json=json.dumps([
                {"step": "External 3D Asset Download & Structural GLB Validation", "status": validation.get("status", "valid")}
            ]),
        )
    )
    db.commit()
    return {
        "asset_uid": asset_uid,
        "provenance_uid": prov_uid,
        "name": asset.name,
        "file_size_bytes": asset.file_size_bytes,
        "sha256_checksum": asset.sha256_checksum,
        "validation_status": asset.validation_status,
        "license_name": asset.license_name,
        "attribution": asset.attribution,
    }
