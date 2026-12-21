# ASTRASCOPE AI — Phase 4 Scientific Validation Report

- **Cosmic**: `compute_pca_and_anomalies` verified on synthetic outlier matrix (unit test) and real 60-sample EuroSAT test patch embeddings (`ExplainableAIView`). Galaxy10 remains untrained on real data until `Galaxy10_DECals.h5` is supplied.
- **Planetary**: `compute_spectral_indices_from_bands` (`NDVI`, `NDWI`, `NBR`, `NDBI`) unit-tested on known spectral arrays; disaster intelligence honestly reports `awaiting_georeferenced_data` when no GeoTIFFs are present, and U-Net segmentation does not claim validated performance without pixel masks.
- **Atmospheric**: `detect_air_quality_anomalies` runs on the real `UCI Air Quality` held-out test window (`1,399` / `1,400` rows) and detects real CO(GT) Z-score spikes & stagnation risk hours.
- **Satellite (SGP4)**: `propagate_sgp4_missions` propagates real 3D TEME -> ECEF -> geodetic coordinates (`100 < alt_km < 2000` for LEO stations) and geometric footprints at 10° elevation.
- **Cross-Domain & Simulation**: Knowledge graph edges explicitly carry `causal_claim: false`; Simulation Studio outputs are explicitly tagged `SIMPLIFIED SCENARIO`.
