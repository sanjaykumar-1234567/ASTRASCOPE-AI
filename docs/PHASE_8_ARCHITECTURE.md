# ASTRASCOPE AI — Phase 8 Architecture

Phase 8 upgrades ASTRASCOPE AI into a reproducible scientific research and benchmarking platform:
- **UX & Navigation Reliability Fixes**: Added URL hash routing (`#/section-id`) in `frontend/src/App.tsx` (preventing unwanted redirects to Command Center on reload/HMR), `optimizeDeps.include` pre-bundling in `frontend/vite.config.ts`, and TTL caching in `backend/app/intelligence/satellite/mission.py` (15 min TLE cache) and `backend/app/intelligence/anomalies/phase7_anomaly_engine.py`.
- **Validation Engine (`backend/app/intelligence/atmospheric/phase8_validation.py`)**: Rolling-origin evaluation, Gaussian perturbation robustness, residual lag-1..6 autocorrelation, and labeled CO(GT) spike threshold sensitivity.
- **API Layer (`backend/app/api/phase8_routes.py`, `/api/v8/*`)**: Multi-seed atmospheric validation, labeled anomaly sweep, controlled ViT progression, and publication manifest/export endpoints (`json`, `csv`, `markdown`).
- **30th Module (`frontend/src/modules/research-publication/ResearchPublicationView.tsx`)**: Scientific Research Publication Studio with metric tables, training curves, SHA-256 verification, and report exports.
