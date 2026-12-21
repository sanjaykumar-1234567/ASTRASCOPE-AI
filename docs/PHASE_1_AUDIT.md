# ASTRASCOPE AI — Phase 1 Audit

## 1. Verification Summary

- **Backend (`pytest`)**: 7/7 tests passed (`test_health_endpoint`, `test_metadata_endpoint`, `test_datasets_and_domain_filter`, `test_models_endpoint_no_fake_metrics`, `test_experiments_endpoint`, `test_visualizations_config_endpoint`, `test_websocket_telemetry_scaffold`).
- **Frontend (`vitest run`)**: 1/1 test file passed (dashboard shell & 4 PoC cards).
- **Frontend Production Build (`tsc -b && vite build`)**: Succeeded with 0 TypeScript errors; Vite bundled 5,403 modules and copied all 4 Cesium static directories (`ThirdParty`, `Workers`, `Assets`, `Widgets`) into `dist/cesiumStatic/`.
- **Live Headless Chrome Validation (Playwright + Google Chrome with WebGL)**:
  - Verified `API Online` badge connected to `http://127.0.0.1:8000`.
  - **Interactive 3D Earth (CesiumJS)**: Rendered WebGL canvas (`846x538`), imagery layer switch to `Procedural Coordinate Grid (Offline)` succeeded, reference site click (`Paranal Observatory (VLT)`) updated coordinates to `-24.6272°`.
  - **3D Celestial Explorer (Three.js / R3F / Drei)**: Rendered WebGL canvas (`846x538`), body selection (`Saturn`) updated metadata (`10,759 d`), `Pause Orbits` / `Resume Orbits` toggle succeeded.
  - **Atmospheric Visualization (Three.js / R3F)**: Rendered WebGL canvas (`846x538`), `Thermosphere` shell toggle and `Wind Speed Multiplier` slider (`2.5x`) succeeded.
  - **Satellite Orbit Visualization (CesiumJS)**: Rendered WebGL canvas (`846x478`), satellite selection (`Sentinel-2-Sample (SSO)`) updated parameters (`786 km`), `300x` speed and `Pause` / `Play` toggle succeeded.
  - **Domain Views**: Cosmic `Plotly.js` scatter chart rendered, Planetary `deck.gl` canvas rendered, Research & Registry tables rendered.
  - **Responsive Layout**: Mobile viewport (`390x844`) displayed mobile navigation toggle cleanly.
  - **Errors**: 0 uncaught page errors; 1 benign `404 (Not Found)` for `/favicon.ico`.

## 2. Scientific Integrity & Licensing Notes

- No fabricated model accuracies or training results are present; all registered models are marked `untrained_scaffold` and experiments are marked `planned`.
- Celestial Explorer explicitly flags compressed non-ephemeris scales.
- Atmospheric Visualization explicitly flags illustrative wind-particle simulation.
- Satellite Orbit Visualization explicitly flags synthetic sample trajectories (not live TLE tracking).
- No secret API keys are committed; `VITE_CESIUM_ION_TOKEN` is optional and empty by default.

## 3. Known Limitations & External Dependencies

- External map tile layers (`CartoDB Dark Matter`, `OpenStreetMap`, `NASA GIBS`) require internet access; offline environments automatically fall back to Cesium's procedural `GridImageryProvider`.
- Windows Application Control blocked compiled `.pyd` Cython extensions in SQLAlchemy 2.1.10; pinned `sqlalchemy>=2.0.35,<2.1.0` (`2.0.36` pure-Python wheel) in `backend/requirements.txt`.
- CPU-only PyTorch (`2.16.0+cpu`) is installed in `backend/.venv`.
- Missing `/favicon.ico` causes one 404 console resource warning in browsers.
