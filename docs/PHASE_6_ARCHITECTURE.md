# ASTRASCOPE AI — Phase 6 Architecture

**Version**: `6.0.0`  
**Platform**: ASTRASCOPE AI — Universal & Planetary Intelligence Platform

## 1. Architectural Overview
Phase 6 extends the Phase 1–5 FastAPI + SQLAlchemy + React/TypeScript platform without breaking existing APIs, datasets, checkpoints, or lazy-loading optimizations:

- **Backend (`/api/v6/*`)**:
  - `backend/app/services/source_registry.py`: Central Scientific Data Source Registry covering 10 documented providers across Earth observation, planetary science, astronomy, atmospheric intelligence, and 3D assets.
  - `backend/app/services/phase6_ingestion.py`: Provenance seeding, GeoJSON WGS84 ingestion, Open-Meteo ECMWF/IFS ingestion, NASA 3D Resources GLB import, and DB-derived analytics.
  - `backend/app/models/entities.py`: Added `DataSourceStatusRecord`, `DatasetProvenanceRecord`, `DigitalTwinConfig`, and `IngestionJobRecord` to the existing SQLite `Base`.
  - `backend/app/api/phase6_routes.py`: Mounted at `/api/v6` in `backend/app/main.py`.
- **Frontend (22 Navigation Modules + 2 PoC/Registry Views)**:
  - **Corrected Visualizations**: `SatelliteMissionLabView.tsx` (dual 2D/3D SGP4 observatories), `SolarSystemView.tsx` (dedicated heliocentric J2000.0 scene), `CosmicView.tsx` + `DeepSpaceObservatory3D.tsx` (dedicated 5-environment deep-space observatory).
  - **New 22nd Module**: `DataProvenanceView.tsx` (`Data Provenance Observatory`) with source health checks, GeoJSON/Open-Meteo/NASA-3D ingestion, Recharts analytics, and Digital Twin binding management.
  - **Global Branding**: Updated sidebar subtitle (`Universal & Planetary Intelligence`), backend version (`6.0.0`), and `/api/v1/metadata` phase string.
