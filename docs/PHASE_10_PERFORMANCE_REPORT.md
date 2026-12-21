# ASTRASCOPE AI — Phase 10 Performance Report

- **Frontend Production Bundle (`vite build`)**:
  - Initial entry `index-lPR4jgv4.js`: `52.45 kB` (`13.67 kB` gzip) across 32 lazy-loaded modules (`5,439` modules transformed).
  - Heavy vendor chunks (`vendor-cesium`: `4,250.77 kB` / `1,146.66 kB` gzip; `vendor-plotly`: `4,681.13 kB` / `1,418.75 kB` gzip; `vendor-deckgl`: `941.41 kB`; `vendor-three`: `869.89 kB`) load strictly on demand.
- **Optimization Measures**:
  - Vite `optimizeDeps.include` prevents mid-session dev-server dependency reloads.
  - 15-minute TTL cache on CelesTrak TLE fetches (`mission.py`) and in-memory caching on anomaly benchmarks (`phase7_anomaly_engine.py`) & rolling-origin/robustness evaluations (`phase8_validation.py`).
