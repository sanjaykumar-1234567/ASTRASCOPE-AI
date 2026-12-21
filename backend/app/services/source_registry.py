from datetime import datetime, timezone
import json
import time
from typing import Any, Dict, List, Optional
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
from sqlalchemy.orm import Session

from app.models.entities import DataSourceStatusRecord

SCIENTIFIC_SOURCES: List[Dict[str, Any]] = [
    {
        "source_id": "nasa_gibs",
        "domain": "earth_observation",
        "provider": "NASA EOSDIS Global Imagery Browse Services (GIBS)",
        "endpoint_url": "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/1.0.0/WMTSCapabilities.xml",
        "license_name": "NASA Open Data Policy (Public Domain / Attribution)",
        "attribution": "NASA EOSDIS Global Imagery Browse Services (GIBS)",
        "access_mode": "public_keyless_wmts",
        "rate_limit_rpm": 120,
    },
    {
        "source_id": "copernicus_stac",
        "domain": "earth_observation",
        "provider": "Copernicus Sentinel-2 L2A (Earth Search STAC v1)",
        "endpoint_url": "https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a",
        "license_name": "Copernicus Sentinel Data Terms (Free, full & open)",
        "attribution": "Contains modified Copernicus Sentinel data / Element84 Earth Search",
        "access_mode": "public_stac_json",
        "rate_limit_rpm": 60,
    },
    {
        "source_id": "usgs_epqs",
        "domain": "earth_observation",
        "provider": "USGS National Map Elevation Point Query Service (3DEP)",
        "endpoint_url": "https://epqs.nationalmap.gov/v1/json?x=-105.27&y=40.01&units=Meters&wkid=4326",
        "license_name": "USGS Public Domain",
        "attribution": "U.S. Geological Survey (3DEP)",
        "access_mode": "public_rest_json",
        "rate_limit_rpm": 60,
    },
    {
        "source_id": "nasa_pds",
        "domain": "planetary_science",
        "provider": "NASA Planetary Data System (PDS) API",
        "endpoint_url": "https://pds.nasa.gov/api/search/1/products?limit=1",
        "license_name": "NASA PDS Open Data (Public Domain)",
        "attribution": "NASA Planetary Data System",
        "access_mode": "public_rest_json",
        "rate_limit_rpm": 60,
    },
    {
        "source_id": "sdss_dr18",
        "domain": "astronomy",
        "provider": "Sloan Digital Sky Survey (SDSS DR18 SkyServer)",
        "endpoint_url": "https://skyserver.sdss.org/dr18/SkyServerWS/SearchTools/SqlSearch?cmd=select+top+1+objid,ra,dec+from+PhotoObj&format=json",
        "license_name": "SDSS-IV/V Public Data Release License",
        "attribution": "Sloan Digital Sky Survey (SDSS DR18)",
        "access_mode": "public_sql_rest",
        "rate_limit_rpm": 30,
    },
    {
        "source_id": "mast_jwst",
        "domain": "astronomy",
        "provider": "STScI MAST JWST Public Archive",
        "endpoint_url": "https://mast.stsci.edu/api/v0/invoke",
        "license_name": "STScI MAST Open Data",
        "attribution": "Space Telescope Science Institute (MAST)",
        "access_mode": "public_api_post",
        "rate_limit_rpm": 30,
    },
    {
        "source_id": "galaxy10_decals",
        "domain": "astronomy",
        "provider": "Zenodo Record 10845026 (Galaxy10 DECaLS)",
        "endpoint_url": "https://zenodo.org/api/records/10845026",
        "license_name": "CC BY 4.0",
        "attribution": "Henry Leung / AstroNN / DESI Legacy Imaging Surveys",
        "access_mode": "manual_or_resumable_hdf5",
        "rate_limit_rpm": 10,
    },
    {
        "source_id": "open_meteo",
        "domain": "atmospheric",
        "provider": "Open-Meteo (ECMWF IFS / ERA5 Reanalysis)",
        "endpoint_url": "https://api.open-meteo.com/v1/forecast?latitude=41.9&longitude=12.5&current=temperature_2m,wind_speed_10m,wind_direction_10m,surface_pressure,cloud_cover",
        "license_name": "CC BY 4.0 (Non-commercial / Attribution)",
        "attribution": "Open-Meteo.com & Copernicus ERA5",
        "access_mode": "public_rest_json",
        "rate_limit_rpm": 60,
    },
    {
        "source_id": "openaq_v3",
        "domain": "atmospheric",
        "provider": "OpenAQ Global Air Quality Platform",
        "endpoint_url": "https://api.openaq.org/v3/locations?limit=1",
        "license_name": "CC BY 4.0 / OpenAQ Terms (API key required on v3)",
        "attribution": "OpenAQ",
        "access_mode": "api_key_for_v3_or_cached",
        "rate_limit_rpm": 30,
    },
    {
        "source_id": "nasa_3d_resources",
        "domain": "3d_assets",
        "provider": "NASA 3D Resources (Official GitHub Repository)",
        "endpoint_url": "https://api.github.com/repos/nasa/NASA-3D-Resources",
        "license_name": "NASA Open Source / Public Domain (per-model attribution)",
        "attribution": "NASA / Jet Propulsion Laboratory / Goddard",
        "access_mode": "public_github_raw",
        "rate_limit_rpm": 30,
    },
]

_HTTP_CACHE: Dict[str, Dict[str, Any]] = {}
_CACHE_TTL_SECONDS = 120.0


def _build_session() -> requests.Session:
    session = requests.Session()
    retries = Retry(total=2, backoff_factor=0.3, status_forcelist=[429, 502, 503, 504])
    session.mount("https://", HTTPAdapter(max_retries=retries))
    session.headers.update({"User-Agent": "ASTRASCOPE-AI/6.0 (Scientific Research Platform)"})
    return session


def ensure_sources_seeded(db: Session) -> None:
    existing = {r.source_id for r in db.query(DataSourceStatusRecord).all()}
    added = False
    for src in SCIENTIFIC_SOURCES:
        if src["source_id"] not in existing:
            db.add(
                DataSourceStatusRecord(
                    source_id=src["source_id"],
                    domain=src["domain"],
                    provider=src["provider"],
                    endpoint_url=src["endpoint_url"],
                    license_name=src["license_name"],
                    attribution=src["attribution"],
                    status="unverified",
                    metadata_json=json.dumps({"access_mode": src["access_mode"], "rate_limit_rpm": src["rate_limit_rpm"]}),
                )
            )
            added = True
    if added:
        db.commit()


def list_sources(db: Session) -> List[Dict[str, Any]]:
    ensure_sources_seeded(db)
    rows = db.query(DataSourceStatusRecord).order_by(DataSourceStatusRecord.domain, DataSourceStatusRecord.source_id).all()
    return [
        {
            "source_id": r.source_id,
            "domain": r.domain,
            "provider": r.provider,
            "endpoint_url": r.endpoint_url,
            "license_name": r.license_name,
            "attribution": r.attribution,
            "status": r.status,
            "last_checked_at": r.last_checked_at.isoformat() if r.last_checked_at else None,
            "latency_ms": r.latency_ms,
            "last_error": r.last_error,
            "metadata": json.loads(r.metadata_json or "{}"),
        }
        for r in rows
    ]


def check_source_health(db: Session, source_id: str, timeout_s: float = 5.0) -> Dict[str, Any]:
    ensure_sources_seeded(db)
    rec = db.query(DataSourceStatusRecord).filter(DataSourceStatusRecord.source_id == source_id).first()
    if not rec:
        raise ValueError(f"Unknown source_id: {source_id}")

    now = time.time()
    cached = _HTTP_CACHE.get(source_id)
    if cached and (now - cached["ts"]) < _CACHE_TTL_SECONDS:
        return {**cached["payload"], "cached": True}

    session = _build_session()
    t0 = time.perf_counter()
    status = "unavailable"
    err_msg = ""
    http_code: Optional[int] = None

    try:
        if source_id == "mast_jwst":
            resp = session.post(
                rec.endpoint_url,
                json={"request": json.dumps({"service": "Mast.Catalogs.Tic.Cone", "params": {"ra": 10.68, "dec": 41.27, "radius": 0.01}, "format": "json"})},
                timeout=timeout_s,
            )
        else:
            resp = session.get(rec.endpoint_url, timeout=timeout_s)
        http_code = resp.status_code
        if 200 <= resp.status_code < 300:
            status = "online"
        elif resp.status_code in (401, 403):
            status = "auth_required"
            err_msg = f"HTTP {resp.status_code}: authentication/API key required"
        else:
            status = "degraded"
            err_msg = f"HTTP {resp.status_code}"
    except Exception as exc:
        status = "unreachable"
        err_msg = str(exc)[:300]

    latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    rec.status = status
    rec.last_checked_at = datetime.now(timezone.utc)
    rec.latency_ms = latency_ms
    rec.last_error = err_msg
    db.commit()

    payload = {
        "source_id": rec.source_id,
        "provider": rec.provider,
        "status": status,
        "http_status": http_code,
        "latency_ms": latency_ms,
        "last_checked_at": rec.last_checked_at.isoformat(),
        "last_error": err_msg,
        "cached": False,
    }
    _HTTP_CACHE[source_id] = {"ts": now, "payload": payload}
    return payload
