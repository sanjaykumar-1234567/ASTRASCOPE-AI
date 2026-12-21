# ASTRASCOPE AI — Phase 4 API Documentation (`/api/v4`)

All `/api/v1/*`, `/api/v2/*`, `/api/v3/*`, and `/ws/telemetry` endpoints are preserved unchanged.

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v4/command-center/summary` | Real aggregated platform summary (experiments, datasets, anomalies, SGP4 satellites) |
| `GET` | `/api/v4/cosmic/discovery?include_external=false` | Galaxy10 status + optional live SDSS DR18 & MAST JWST public archive queries |
| `GET` | `/api/v4/planetary/disaster-intelligence` | Spectral index readiness & 6 disaster intelligence capabilities |
| `GET` | `/api/v4/atmospheric/anomalies?z_threshold=2.5&include_external=false` | Real UCI Air Quality anomaly detection + optional OpenAQ/ERA5 adapters |
| `GET` | `/api/v4/satellite/missions?duration_minutes=90&step_minutes=5` | SGP4 orbital propagation, ground tracks, and footprint radii |
| `GET` | `/api/v4/cross-domain/graph` | Provenance-aware scientific event feed & correlation knowledge graph |
| `POST` | `/api/v4/simulation/run` | Runs `wildfire_spread`, `flood_extent`, `pollution_dispersion`, or `vegetation_change` |
| `GET` | `/api/v4/explainability/summary` | Aggregates Grad-CAM, feature importances, conformal uncertainty, and PCA embeddings |
