# ASTRASCOPE AI — Phase 4 Architecture

Phase 4 expands ASTRASCOPE AI into a multi-domain Universal & Planetary Intelligence Platform while preserving all Phase 1–3 APIs, database records, checkpoints, and lazy-loaded frontend architecture.

## Backend Modules (`backend/app/intelligence/`)
- **Cosmic (`cosmic/discovery.py`)**: SDSS DR18 & MAST JWST public connectors + pure-NumPy SVD/PCA embedding & unsupervised anomaly detection (`compute_pca_and_anomalies`).
- **Planetary (`planetary/indices.py`)**: Multispectral spectral indices (`NDVI`, `NDWI`, `NBR`, `NDBI`) and 6 disaster intelligence capabilities (`deforestation`, `urban-expansion`, `flood-extent`, `wildfire-burn-scar`, `vegetation-health`, `water-body-change`).
- **Atmospheric (`atmospheric/anomalies.py`)**: Rolling Z-score pollution anomaly & stagnation detection on real `UCI Air Quality` data + OpenAQ v3 & Open-Meteo ERA5 ingestion adapters.
- **Satellite (`satellite/mission.py`)**: Real SGP4 (`sgp4-2.27`) orbital propagation, TEME-to-geodetic conversion, ground tracks, and geometric observation footprints from public CelesTrak/NORAD TLEs.
- **Cross-Domain (`cross_domain/graph.py`)**: Provenance-aware Scientific Event Schema & correlation Knowledge Graph with degree centrality analytics.
- **Simulation (`simulation/studio.py`)**: Parameter-driven 20×20 simplified scenario models (`wildfire_spread`, `flood_extent`, `pollution_dispersion`, `vegetation_change`).
- **Explainability (`explainability/service.py`)**: Aggregates Grad-CAM overlays, feature importances, conformal 90% uncertainty intervals, and EuroSAT PCA embeddings.

## Frontend Laboratories (`frontend/src/modules/`)
Added 5 lazy-loaded Phase 4 laboratories (`SatelliteMissionLabView`, `DisasterIntelligenceLabView`, `SimulationStudioView`, `CrossDomainView`, `ExplainableAIView`), each wrapped in `ModuleErrorBoundary` and `<Suspense>`, bringing the total independent navigation views to 14 (preserving all Phase 1–3 views without duplication).
