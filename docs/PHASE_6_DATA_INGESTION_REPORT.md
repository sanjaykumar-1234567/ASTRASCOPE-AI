# ASTRASCOPE AI — Phase 6 Data Ingestion Report

## 1. Provenance-Tracked Pipelines Implemented
- **Existing Verified Datasets Seeded**: `EuroSAT_RGB` and `UCI_AirQuality` manifests are automatically indexed into `dataset_provenance_records` with file sizes, quality scores, and CRS notes (`EuroSAT_RGB` explicitly marked `N/A (Non-georeferenced)`).
- **Geospatial GeoJSON Ingestion (`POST /api/v6/geospatial/ingest`)**: Validates GeoJSON schema and WGS84 coordinate bounds (`lon ∈ [-180, 180]`, `lat ∈ [-90, 90]`), computes SHA-256 checksum, stores under `data/processed/geospatial/`, and registers provenance.
- **Open-Meteo Atmospheric Ingestion (`POST /api/v6/atmospheric/ingest-openmeteo`)**: Queries hourly temperature, relative humidity, surface pressure, cloud cover, wind speed/direction, and precipitation from Open-Meteo ECMWF/IFS, storing timestamped JSON snapshots with SHA-256 and `REAL_MODEL_FORECAST` provenance.
- **SGP4 TLE Propagation (`GET /api/v4/satellite/missions`)**: Validates all propagated geodetic points, splits ground tracks at `±180°`, and computes spherical geodetic footprint polygons.

## 2. Manual Acquisition Still Required
- **Galaxy10 DECaLS** (`Galaxy10_DECals.h5` from Zenodo `10845026`): Not downloaded automatically due to ~2.7 GB size; Cosmic training remains honestly marked awaiting real data until supplied.
- **OpenAQ v3**: Requires an OpenAQ API key for live v3 queries; marked `auth_required` when unauthenticated.
