# ASTRASCOPE AI — Phase 3 Initial Audit

**Audit Date:** 2026-12-21  
**Scope:** Full repository audit prior to Phase 3 implementation.

---

## 1. Existing Capabilities (Phase 1 & Phase 2)

- **Backend (`backend/app/`)**:
  - FastAPI application (`main.py`) with `/api/v1/*` (health, metadata, datasets, models, experiments, visualization configs, `/ws/telemetry` scaffold) and `/api/v2/*` (dataset inventory, validation, processing, background training jobs, experiment history/comparison, planetary & cosmic inference).
  - SQLite ORM (`models/entities.py`) and JSON experiment store (`experiments/runs/*.json`).
  - Reusable vision utilities (`intelligence/common/vision.py`): `SimpleVisionCNN`, `build_resnet18_transfer`, `generate_gradcam_base64`.
  - Pure-NumPy metrics & splitting (`intelligence/common/metrics.py`) avoiding Windows Smart App Control `.pyd` blocks.
- **Frontend (`frontend/src/`)**:
  - Deep-space dashboard shell (`DashboardLayout.tsx`) with 4 Phase 1 3D visualizations (`EarthGlobe3D`, `CelestialExplorer3D`, `AtmosphericGlobe3D`, `SatelliteOrbit3D`) and Phase 2 modules (`DatasetObservatoryView`, `AILabView`, `PlanetaryView` inference, `AtmosphericView` forecast chart).
- **Tests**: 12 backend `pytest` tests passing; 1 frontend `vitest` test passing; Vite production build passing.

---

## 2. Dataset Availability

| Dataset | Status | Location | Records | Quality Score |
| :--- | :--- | :--- | :---: | :---: |
| **UCI Air Quality** | Available & Processed | `data/raw/atmospheric/uci_air_quality/AirQualityUCI.csv` | 9,328 | 90.39 / 100 |
| **EuroSAT Sentinel-2 RGB** | Available & Processed | `data/raw/planetary/eurosat/eurosat/2750/` | 27,000 | 100.0 / 100 |
| **Galaxy10 DECaLS** | Not Downloaded (Zenodo stalled at 0 B) | Expected: `data/raw/cosmic/galaxy10_decals/Galaxy10_DECals.h5` | — | — |
| **Geospatial Sentinel-2 GeoTIFF** | Not Yet Ingested | Planned: `data/raw/planetary/geospatial/` | — | — |

---

## 3. Model & Experiment Inventory (Preserved Untouched)

1. `atmospheric-atmospheric-aqi-xgb-20261220T175339Z` — XGBoost (`models/atmospheric/atmospheric_xgb_42.json`): 1h MAE `0.3084`, RMSE `0.4591`, R² `0.8788`; 6h MAE `0.7889`, RMSE `1.0341`, R² `0.3852`.
2. `atmospheric-atmospheric-aqi-lstm-20261220T175346Z` — 2-Layer LSTM (`models/atmospheric/atmospheric_lstm_42.pt`): 1h MAE `0.4226`, RMSE `0.6040`, R² `0.7911`.
3. `planetary-planetary-landcover-xgb-20261220T175350Z` — XGBoost Spectral/Texture (`models/planetary/planetary-landcover-xgb_42.json`): Acc `0.8210`, Macro F1 `0.8145`.
4. `planetary-planetary-landcover-cnn-20261220T175458Z` — PlanetaryCNN (`models/planetary/planetary-landcover-cnn_42.pt`): Acc `0.7010`, Macro F1 `0.6908`.
5. `planetary-planetary-landcover-resnet18-20261220T175742Z` — ResNet-18 Transfer (`models/planetary/planetary-landcover-resnet18_42.pt`): Acc `0.8840`, Macro F1 `0.8783`.

---

## 4. Scientific Limitations & Gaps Identified

1. **Atmospheric Horizon Alignment Finding (Critical)**:
   - In Phase 2 `process_uci_air_quality()`, `target_t_plus_1h` was set to `df[target_col]` (time `t`, concurrent with co-located sensor features at time `t`) rather than `df[target_col].shift(-1)` (true `t+1h` future target), and `target_t_plus_6h` was `shift(-5)` (`t+5h`) rather than `shift(-6)`.
   - Thus, Phase 2 "1h" metrics represent **concurrent nowcasting** rather than true 1-hour-ahead forecasting. Phase 2 records will be preserved untouched, and Phase 3 will introduce a corrected, strictly causal multi-horizon pipeline (`t+1h`, `t+3h`, `t+6h`) with new run IDs and a Persistence baseline.
2. **EuroSAT Benchmark Comparability**:
   - ResNet-18 trained on `3,000` samples while XGBoost and CNN trained on `4,000` samples, and exact test sample IDs/hashes were not logged in the Phase 2 JSONs. Phase 3 will record exact split hashes, dataset checksums, and checkpoint SHA-256 hashes, and flag uncontrolled comparisons.
3. **Geospatial & Segmentation**:
   - EuroSAT RGB patches are 64×64 without geographic CRS/bounds or pixel-level segmentation masks. Phase 3 must add GeoTIFF ingestion with real CRS/bounds and keep segmentation honest (no fabricated pixel masks).
4. **Real-Time Telemetry**:
   - `/ws/telemetry` is currently an echo scaffold. Phase 3 will implement typed scientific telemetry events, historical replay, and live training/prediction event streaming.

---

## 5. Compatibility Risks & Proposed Implementation Sequence

- **Windows Smart App Control**: Unsigned `.pyd` extensions in `scikit-learn` (and `rasterio`/GDAL if installed) can be blocked. Use pure-Python `tifffile` + NumPy/PyTorch/XGBoost core.
- **Sequence**:
  1. Initial audit (`PHASE_3_AUDIT.md`) & atmospheric pipeline audit.
  2. Atmospheric Forecast Reliability Lab (corrected causal horizons + Persistence + Ridge + XGBoost + LSTM + prediction intervals).
  3. Galaxy10 DECaLS robust acquisition check & Cosmic Discovery Lab enhancements.
  4. Geospatial GeoTIFF ingestion, CesiumJS georeferenced overlays, U-Net segmentation infrastructure, and bi-temporal change-detection alignment pipeline.
  5. Real-time WebSocket telemetry & historical replay.
  6. Unified Scientific Benchmark & Reproducibility Center.
  7. Frontend integration, full test suite, production build, and Phase 3 documentation.
