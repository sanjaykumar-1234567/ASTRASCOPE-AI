# ASTRASCOPE AI — Phase 7 API Documentation

Base prefix: `/api/v7` (`backend/app/api/phase7_routes.py`)

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v7/workbench/overview` | Hardware profile, all experiments with live SHA-256 verification, promotion stage, and training jobs. |
| `POST` | `/api/v7/workbench/train` | Queue concurrency-safe background training (`planetary_vit`, `atmospheric_tcn`, `atmospheric_transformer`). |
| `GET` | `/api/v7/workbench/jobs/{job_uid}` | Poll background training job status and results. |
| `POST` | `/api/v7/workbench/promote` | Promote/demote a run (`candidate`, `staging`, `production`, `archived`). |
| `GET` | `/api/v7/workbench/compare` | Compare models in a domain with controlled-split verification warning. |
| `GET` | `/api/v7/geospatial/summary` | EuroSAT classification comparison, segmentation readiness, and Phase 7 architectures. |
| `GET` | `/api/v7/cosmic/summary` | Galaxy10 status, Cosmic DL architectures, and optional on-demand SDSS DR18 PCA + IsolationForest. |
| `GET` | `/api/v7/atmospheric/summary` | Multi-horizon causal atmospheric model comparison (`1h`, `3h`, `6h`). |
| `GET` | `/api/v7/anomalies/benchmark` | Cross-domain anomaly benchmark (IsolationForest, LOF, OneClassSVM, PyTorch DenseAutoencoder). |
| `GET` | `/api/v7/explainability/research` | Unified XAI report (Permutation Importance, Feature Ablation, Conformal Calibration, Grad-CAM, PCA). |
