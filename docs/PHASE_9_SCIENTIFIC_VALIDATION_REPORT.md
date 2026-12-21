# ASTRASCOPE AI — Phase 9 Scientific Validation Report

- Live acquisitions (`open_meteo`, `copernicus_stac`, `usgs_epqs`) are explicitly distinguished from failed (`sdss_dr18` when unreachable) and historical datasets (`uci-air-quality-causal`, `eurosat-rgb`).
- Untrained cosmic models cannot be executed (`POST /api/v9/inference/run` with `domain="cosmic"` returns HTTP `400`).
- Candidate events are explicitly labeled `candidate` for human review, never automatically promoted to confirmed discoveries.
