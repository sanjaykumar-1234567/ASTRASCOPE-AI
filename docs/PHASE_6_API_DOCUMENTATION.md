# ASTRASCOPE AI — Phase 6 API Documentation

Base prefix: `/api/v6` (`backend/app/api/phase6_routes.py`)

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v6/sources` | List all 10 registered scientific data sources with license, attribution, and last check status. |
| `POST` | `/api/v6/sources/{source_id}/check` | Run a live HTTP health check (with timeout, retry, and 120s cache) and persist latency/status. |
| `GET` | `/api/v6/provenance` | List `DatasetProvenanceRecord` items (optional `domain` filter) and DB-derived analytics. |
| `POST` | `/api/v6/geospatial/ingest` | Upload and validate GeoJSON (`EPSG:4326`), compute SHA-256, and register provenance. |
| `GET` | `/api/v6/geospatial/geojson/{record_uid}` | Retrieve stored GeoJSON payload for map/globe rendering. |
| `POST` | `/api/v6/atmospheric/ingest-openmeteo` | Fetch and store hourly Open-Meteo ECMWF/IFS profile for `(latitude, longitude)` with SHA-256. |
| `GET` | `/api/v6/external-assets/catalog` | List verified official NASA 3D Resources GLB catalog entries. |
| `POST` | `/api/v6/external-assets/import` | Download, validate (`.glb`), hash (SHA-256), and register an official NASA 3D asset. |
| `GET` | `/api/v6/digital-twin/configs` | List Unified Scientific Digital Twin dataset-to-scene binding configurations. |
| `POST` | `/api/v6/digital-twin/configs` | Persist a new Digital Twin binding configuration. |
| `GET` | `/api/v6/jobs` | List Phase 6 background ingestion job records. |

All Phase 1–5 endpoints (`/api/v1/*` through `/api/v5/*`) remain preserved and compatible.
