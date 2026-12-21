# ASTRASCOPE AI — Phase 2 Audit & Research Report

## 1. Dataset Acquisition & Validation Status

| Dataset | Domain | Official Source & License | Acquisition Status | Records | Quality Score |
| :--- | :--- | :--- | :--- | :---: | :---: |
| **UCI Air Quality** | Atmospheric | UCI ML Repository (ID 360) · CC BY 4.0 | Downloaded & Processed (`data/processed/uci-air-quality/`) | 9,328 | 90.39 / 100 |
| **EuroSAT (Sentinel-2 RGB)** | Planetary | Zenodo / DFKI Helber et al. · MIT (Copernicus Sentinel-2) | Downloaded & Processed (`data/processed/eurosat-rgb/`) | 27,000 | 100.0 / 100 |
| **Galaxy10 DECaLS** | Cosmic | Zenodo Record 10845026 · MIT (DESI Legacy Surveys + Galaxy Zoo) | Manual Acquisition Required (Zenodo 2.73 GB stream throttled at 0 B) | — | — |

### Manual Acquisition Procedure for Galaxy10 DECaLS
1. Download `Galaxy10_DECals.h5` (`2,735,267,419` bytes) from `https://zenodo.org/records/10845026/files/Galaxy10_DECals.h5`.
2. Place the file at `data/raw/cosmic/galaxy10_decals/Galaxy10_DECals.h5`.
3. Run `POST /api/v2/datasets/galaxy10-decals/process` (or `process_galaxy10_decals()`) to validate and generate stratified splits.

## 2. Completed Experiments & Independently Evaluated Metrics

All experiments below were trained and evaluated on held-out splits (`chronological_70_15_15_no_shuffle` for UCI Air Quality; `stratified_70_15_15` for EuroSAT RGB). Test data was never used during training.

### Atmospheric Intelligence (`uci-air-quality`, target `CO(GT)`)
- **XGBoost Regressor** (`atmospheric-atmospheric-aqi-xgb-20261220T175339Z`, `0.906s`):
  - **1h Horizon Test**: MAE `0.3084`, RMSE `0.4591`, R² `0.8788`
  - **6h Horizon Test**: MAE `0.7889`, RMSE `1.0341`, R² `0.3852`
  - Checkpoint: `models/atmospheric/atmospheric_xgb_42.json`
- **PyTorch 2-Layer LSTM** (`atmospheric-atmospheric-aqi-lstm-20261220T175346Z`, `6.683s`, trained from scratch, 12 epochs):
  - **1h Horizon Test**: MAE `0.4226`, RMSE `0.604`, R² `0.7911`
  - Checkpoint: `models/atmospheric/atmospheric_lstm_42.pt`

### Planetary Intelligence (`eurosat-rgb`, 10 land-use classes)
- **XGBoost on Spectral/Texture Features** (`planetary-planetary-landcover-xgb-20261220T175350Z`, `4.6s`, 4,000 train / 1,000 test):
  - Accuracy `0.821` (`82.10%`), Macro Precision `0.8145`, Macro Recall `0.8165`, Macro F1 `0.8145`
  - Checkpoint: `models/planetary/planetary-landcover-xgb_42.json`
- **PlanetaryCNN Baseline** (`planetary-planetary-landcover-cnn-20261220T175458Z`, `66.201s`, trained from scratch, 4 epochs, 4,000 train / 1,000 test):
  - Accuracy `0.701` (`70.10%`), Macro Precision `0.743`, Macro Recall `0.6924`, Macro F1 `0.6908`
  - Checkpoint: `models/planetary/planetary-landcover-cnn_42.pt`
- **ResNet-18 Transfer Learning** (`planetary-planetary-landcover-resnet18-20261220T175742Z`, `138.245s`, ImageNet pretrained backbone frozen, 3 epochs, 3,000 train / 1,000 test):
  - Accuracy `0.884` (`88.40%`), Macro Precision `0.8845`, Macro Recall `0.876`, Macro F1 `0.8783`
  - Checkpoint: `models/planetary/planetary-landcover-resnet18_42.pt`

### Cosmic Intelligence (`galaxy10-decals`)
- **Training Status**: Not executed on real data because `Galaxy10_DECals.h5` is awaiting manual acquisition. Pipeline, HDF5 loader, CNN/ResNet-18 models, class-weighted loss, and Grad-CAM are implemented and smoke-tested on a temporary fixture in `pytest`.

## 3. Reproducibility Instructions

```powershell
# Re-run all Phase 2 training & evaluation experiments
& "backend/.venv/Scripts/python.exe" "scripts/run_phase2_experiments.py"
```

## 4. Verification Summary

- **Backend `pytest -v`**: 12/12 passed (`test_api.py` + `test_phase2.py`).
- **Frontend `vitest run`**: 1/1 passed.
- **Frontend `tsc -b && vite build`**: Succeeded (0 TypeScript errors).
- **Live Headless Chrome Validation**: Verified `Dataset Observatory`, `Scientific AI Lab`, `Planetary` EuroSAT inference + Grad-CAM, and `Atmospheric` historical forecast chart with 0 uncaught page errors.

## 5. Remaining Limitations & Recommended Phase 3 Plan

- **Limitations**:
  - `Galaxy10_DECals.h5` (2.73 GB) could not stream from Zenodo in this environment and requires manual placement.
  - EuroSAT RGB patches lack per-patch lat/lon coordinates; georeferenced GeoTIFF ingestion is needed before plotting patch predictions onto CesiumJS.
  - UCI Air Quality is a single-station historical sensor dataset, not a global climate forecasting system.
  - Windows Smart App Control blocked `sklearn.metrics._middle_term_computer.pyd`; metrics and stratified splitting are implemented in pure NumPy (`app/intelligence/common/metrics.py`).
- **Recommended Phase 3 Plan**:
  1. Complete `Galaxy10_DECals.h5` ingestion and run Cosmic CNN + ResNet-18 experiments.
  2. Add georeferenced Sentinel-2 GeoTIFF / EuroSAT-MS (13-band) support and CesiumJS imagery overlays.
  3. Implement semantic segmentation (U-Net) and bi-temporal change detection for Planetary Intelligence.
  4. Stream live/replayed telemetry and model inference over `/ws/telemetry` WebSockets.
