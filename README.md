# ASTRASCOPE AI

**Universal & Planetary Intelligence Platform** (`v6.0.0` · Phases 1–10 Complete)

ASTRASCOPE AI is a research-grade, reproducible scientific AI platform that unifies **Cosmic Intelligence**, **Planetary Intelligence**, and **Atmospheric Intelligence** across **32 lazy-loaded frontend modules**, **9 versioned FastAPI API namespaces (`/api/v1/*`–`/api/v9/*`)**, interactive 3D visualization engines (CesiumJS, Three.js / React Three Fiber, deck.gl, Plotly.js), and a SQLite-backed provenance and experiment registry.

---

## Table of Contents

1. [System Architecture](#system-architecture)
2. [Three Phase 10 Scientific Innovations](#three-phase-10-scientific-innovations)
3. [32 Dashboard Modules](#32-dashboard-modules)
4. [Datasets & Acquisition Status](#datasets--acquisition-status)
5. [Trained Models & Verified Benchmarks](#trained-models--verified-benchmarks)
6. [API Namespaces (`/api/v1`–`/api/v9`)](#api-namespaces-apiv1apiv9)
7. [Technology Stack](#technology-stack)
8. [Repository Structure](#repository-structure)
9. [Quick Start & Verification](#quick-start--verification)
10. [Backup, Security & Known Limitations](#backup-security--known-limitations)
11. [Documentation Index](#documentation-index)

---

## System Architecture

```mermaid
flowchart TD
    UI["React 18 + TypeScript SPA (32 Lazy-Loaded Modules, URL Hash Routing)"] --> API["FastAPI Gateway (/api/v1 through /api/v9 + /ws/telemetry)"]

    subgraph FrontendEngines ["Frontend Visualization & Dashboards"]
        UI --> Cesium["CesiumJS (Keyless OSM/GIBS Earth Twin, SGP4 3D Orbits)"]
        UI --> R3F["Three.js / R3F (DeepSpaceObservatory3D, SolarSystemView, ModelStudio)"]
        UI --> Deck["deck.gl (2D Antimeridian-Split SGP4 Ground Tracks)"]
        UI --> Charts["Plotly.js & Recharts (Spectra, Learning Curves, Provenance)"]
    end

    subgraph BackendServices ["Backend Scientific Intelligence & Operations"]
        API --> Reg["Source Registry & Live Acquisition (Open-Meteo, STAC, USGS, Zenodo)"]
        API --> ML["ML/DL Engines (PyTorch ViT/TCN/Transformer/CNN/Autoencoder, XGBoost)"]
        API --> XAI["Explainability & Uncertainty Propagation (RSS, Conformal, Grad-CAM, Perm)"]
        API --> Fusion["Cross-Domain Evidence Fusion (Pearson/Spearman/Lag/Permutation)"]
        API --> Agent["Research Agent (HYP-ATMO-01/02, HYP-COSMIC-01) & Publication Studio"]
    end

    BackendServices --> DB[("SQLite (astrascope.db)")]
    BackendServices --> FS["Storage: data/, models/, experiments/runs/"]
```

---

## Three Phase 10 Scientific Innovations

1. **Cross-Domain Spatiotemporal Evidence Fusion** (`backend/app/intelligence/cross_domain/phase10_fusion.py`):
   - Evaluates Pearson `r`, Spearman `ρ`, lagged cross-correlation (`0..6h`), 200× seeded permutation p-values, and Bonferroni multiple-testing correction on held-out `uci-air-quality-causal/test.csv`.
   - Explicitly separates non-terrestrial celestial coordinates (Galaxy10 SDSS) from terrestrial spatial joins and labels every Knowledge Graph edge as a non-causal `statistical_association`.
2. **Scientific Uncertainty Propagation Engine** (`backend/app/intelligence/explainability/phase10_uncertainty.py`):
   - Separately tracks observation/missingness noise `σ`, calibrated split-conformal 90% half-width (`q90 = ±1.4381`), and cross-model ensemble disagreement (`std` across `XGBoost Causal`, leak-free `AtmosphericTCN`, and leak-free `AtmosphericTransformer`).
   - Propagates uncertainty via root-sum-square (RSS) into downstream spike threshold risk (`>= 85%` empirical coverage).
3. **Autonomous Scientific Hypothesis Testing** (`backend/app/services/phase10_hypothesis.py`):
   - Upgrades the `Scientific AI Research Agent` to formulate $H_0$/$H_1$, execute statistical tests (`HYP-ATMO-01` Spearman + 150× bootstrap 95% CI, `HYP-ATMO-02` one-sided Mann-Whitney U, `HYP-COSMIC-01` class-imbalance recall check), and persist evidence-linked reports without fabricating external citations.

---

## 32 Dashboard Modules

| Category | Modules |
|---|---|
| **Command & Core** | `Command Center`, `3D Visualization Lab (PoC)`, `Dataset Observatory (P2)`, `Scientific AI Lab (P2)` |
| **Cosmic & Space** | `Cosmic Intelligence` (`DeepSpaceObservatory3D` with 5 environments), `Cosmic DL Lab (P7)`, `Solar System Explorer (P5)` (JPL J2000.0, Saturn rings, Earth-Moon, Ceres, Pluto) |
| **Planetary & Missions** | `Planetary Intelligence` (CesiumJS Earth + EuroSAT Grad-CAM click inference), `Satellite Mission Lab (P4)` (dual 2D antimeridian-split deck.gl + 3D Cesium SGP4), `Disaster Intelligence (P4)`, `Geospatial DL Lab (P7)` |
| **Atmospheric & Forecasting** | `Atmospheric Intelligence`, `Forecast Reliability Lab (P3)`, `Atmospheric Research Lab (P7)`, `Atmospheric 3D Lab (P5)` (Open-Meteo + UCI anomaly diagnostics) |
| **3D Scientific Model Studio (P5)** | `3D Model Studio`, `Scientific Asset Library` (`.glb/.gltf/.obj/.stl` validator), `Procedural Generator` (seed-reproducible + GLB export), `Planetary Model Explorer`, `Spacecraft Explorer` |
| **XAI, Cross-Domain & Ops** | `Explainable AI Lab (P4)`, `Anomaly Intelligence (P7)`, `Cross-Domain Intel (P4)`, `Simulation Studio (P4)`, `Live Telemetry (P3)`, `Benchmark Center (P3)` |
| **Governance, Provenance & Agents** | `Data Provenance Observatory (P6)`, `Model Workbench (P7)`, `Research Publication Studio (P8)` (`CSV`/`JSON`/`Markdown`/`PDF`), `Scientific AI Research Agent (P9)`, `Operational Intelligence Center (P9)`, `Research & Registry` |

---

## Datasets & Acquisition Status

| Dataset | Domain | Status | Details & License |
|---|---|---|---|
| **EuroSAT Sentinel-2 RGB** (`eurosat-rgb`) | Planetary | Acquired & Processed | Stratified `train` / `val` / `test` in `data/processed/eurosat-rgb/splits.csv` (MIT). Non-georeferenced 64×64 patches. |
| **UCI Air Quality (Causal)** (`uci-air-quality-causal`) | Atmospheric | Acquired & Processed | Chronological no-shuffle `train.csv` / `val.csv` / `test.csv` (`CC BY 4.0`). Single-station Rome sensor history. |
| **Galaxy10 SDSS** (`galaxy10-sdss`) | Cosmic | Acquired, Verified & Processed | `21,785` images (`69×69×3`, 10 classes), `210,234,548` bytes, SHA-256 verified (`969a6b1c...`), splits `15,249 / 3,268 / 3,268` (`CC BY 4.0`). |
| **Galaxy10 DECaLS** (`galaxy10-decals`) | Cosmic | `download_interrupted` (`0.31%`) | Resumable `.part` at `data/raw/cosmic/galaxy10_decals/Galaxy10_DECals.h5.part` (`8.39 MB / 2.74 GB`, Zenodo `10845026`). |
| **Pixel Segmentation Masks** | Planetary | Awaiting Manual Acquisition | `Sen1Floods11` / `LoveDA` / `SpaceNet` masks not present in `data/raw/planetary/segmentation/masks/`; U-Net training gated (`ready: false`). |
| **Live Public Providers** | Multi | Operational / On-Demand | `open_meteo` (48h forecast), `copernicus_stac` (3 Sentinel-2 L2A scenes), `usgs_epqs` (3DEP elevation), `celestrak` (15m cached TLE). `sdss_dr18` timed out on port 443 in current network; `openaq_v3` requires `X-API-Key`. |

---

## Trained Models & Verified Benchmarks

Historical Phase 2–8 checkpoints and experiment manifests in `models/` and `experiments/runs/` are preserved untouched:

| Domain | Model Architecture | Dataset / Split | Verified Metrics | Checkpoint File |
|---|---|---|---|---|
| **Atmospheric** | `AtmosphericTransformer (2L-4H)` | `uci-air-quality-causal` (`1.1-causal-no-target-leak`, `t+1h`, `N=1,393`) | MAE `0.5696` (`s42`) / `0.6513` (`s123`), R² `0.6298` / `0.5662`, 90% Cov `91.82%` / `91.89%` | `models/atmospheric/atmospheric_transformer_causal_v2_h1_{42,123}.pt` |
| **Atmospheric** | `AtmosphericTCN (Causal-1D)` | `uci-air-quality-causal` (`1.1-causal-no-target-leak`, `t+1h`, `N=1,393`) | MAE `0.8215` (`s42`) / `0.8359` (`s123`), R² `0.3842` / `0.3736`, 90% Cov `92.68%` / `91.89%` | `models/atmospheric/atmospheric_tcn_causal_v2_h1_{42,123}.pt` |
| **Atmospheric** | `XGBoost Causal t+1h` | `uci-air-quality-causal` (`t+1h`, `N=1,399`) | Perturbation `+1.45%` MAE @ `σ=0.05`; Spike `PR-AUC=0.6241` | `models/atmospheric/atmospheric_xgb_causal_h1_42.json` |
| **Planetary** | `PlanetaryPatchTransformer (ViT-3L-4H)` | `eurosat-rgb` (`eval_sample_hash: 96e2d5590fc78582`, `N=300`) | 2 ep (`800` train): `37.00%` acc; 6 ep (`1,600` train): `66.00%` acc, `0.6558` Macro F1 | `models/planetary/planetary-landcover-vit_{42,ep6_42}.pt` |
| **Planetary** | `SimpleVisionCNN` / `ResNet-18` | `eurosat-rgb` (`splits.csv`) | Live Grad-CAM patch inference operational (`200 OK`) | `models/planetary/planetary-landcover-{cnn,resnet18}_42.pt` |
| **Cosmic** | `CosmicViTBaseline` (Unweighted vs Weighted) | `galaxy10-sdss` (`eval_sample_hash: f05de71db48969f5`, `N=400`, 3 CPU ep) | Unweighted: `35.75%` acc / `0.1181` F1; Weighted: `14.75%` acc / `0.0639` F1 | `models/cosmic/cosmic_vit_sdss{_weighted,}_42.pt` |
| **Cosmic** | `CosmicConvAutoencoder (32-dim)` | `galaxy10-sdss` (`N=400`) | Clean MSE `0.01028` → Noisy (`σ=0.10`) MSE `0.01709` (`+66.20%`) | `models/cosmic/cosmic_convae_sdss_42.pt` |

---

## API Namespaces (`/api/v1`–`/api/v9`)

- **`/api/v1/*` & `/ws/telemetry`**: Health, metadata (`v6.0.0`), datasets, models (with reconciled Galaxy10 SDSS checkpoints), experiments, visualization configs, WebSocket telemetry.
- **`/api/v2/*`**: Dataset validation/processing, background training jobs, EuroSAT Grad-CAM prediction (`/predict/planetary`).
- **`/api/v3/*`**: Galaxy10 DECaLS/SDSS status & resumable download (`/cosmic/galaxy10/download`), GeoTIFF inspection, segmentation readiness, causal benchmarks.
- **`/api/v4/*`**: Command Center summary, Cosmic discovery, SGP4 satellite missions (antimeridian-split + geodetic footprints), Cross-Domain Knowledge Graph + Phase 10 Evidence Fusion, Simulation Studio.
- **`/api/v5/*`**: 3D Asset Library upload/validation/download, Scene & Procedural Generator persistence.
- **`/api/v6/*`**: Central Source Registry & health checks, Data Provenance Observatory, GeoJSON ingestion, Open-Meteo ingestion, NASA 3D external import, Digital Twin bindings.
- **`/api/v7/*`**: Model Research Workbench, promotion lifecycle, Geospatial/Cosmic/Atmospheric DL summaries, cross-domain anomaly benchmark, XAI + Uncertainty Propagation.
- **`/api/v8/*`**: Multi-seed atmospheric validation, rolling-origin, Gaussian perturbation robustness, labeled spike sweep, Publication Studio manifest & `CSV`/`JSON`/`Markdown` export.
- **`/api/v9/*`**: Dataset gap audit, Operational Intelligence Center, automated inference orchestration, candidate event review, Research Agent hypothesis investigations.

---

## Technology Stack

- **Frontend**: React `^18.3.1`, TypeScript `^5.6.3`, Vite `^5.4.11`, Tailwind CSS `^3.4.15`, CesiumJS `^1.123.0` (keyless OSM / NASA GIBS), Three.js `^0.170.0` + `@react-three/fiber` + `@react-three/drei`, deck.gl `^9.0.35`, Plotly.js `^2.35.2`, Recharts `^2.13.3`, Vitest `^2.1.6`.
- **Backend**: Python `3.12.10`, FastAPI, Uvicorn, SQLAlchemy `2.x` + SQLite, Pydantic `v2`, PyTorch `2.16.0+cpu`, torchvision, scikit-learn, XGBoost, SciPy, NumPy, Pandas, `h5py`, `sgp4`, `tifffile`, `pytest` & `httpx`.

---

## Repository Structure

```text
ASTRASCOPE/
├── backend/
│   ├── app/
│   │   ├── api/            # v1–v9 FastAPI routers + WebSocket telemetry
│   │   ├── core/           # pydantic-settings configuration
│   │   ├── database/       # SQLAlchemy session & idempotent seeding/reconciliation
│   │   ├── experiments/    # Reproducible experiment tracker & SHA-256 verification
│   │   ├── intelligence/   # cosmic, planetary, atmospheric, anomalies, cross_domain, explainability, satellite, simulation
│   │   ├── models/         # SQLAlchemy ORM entities
│   │   ├── schemas/        # Pydantic v2 schemas
│   │   └── services/       # Asset validator, source registry, ingestion, workbench, operations, hypothesis testing
│   ├── tests/              # 44 pytest tests across Phases 1–10 + Galaxy10 recovery
│   └── astrascope.db       # SQLite database
├── frontend/
│   ├── src/
│   │   ├── components/     # ModuleErrorBoundary & shared UI
│   │   ├── layouts/        # DashboardLayout (32-module sidebar)
│   │   ├── modules/        # 32 lazy-loaded scientific modules
│   │   ├── services/       # Typed astrascopeApi V1–V9 client + Vitest suite
│   │   ├── types/          # TypeScript domain & navigation contracts
│   │   └── visualization/  # CesiumJS, Three.js/R3F, and coastline/sample data
│   └── vite.config.ts      # Pre-bundling & lazy vendor chunk splitting
├── data/                   # raw/, processed/, geospatial/, live_acquisitions/, assets_3d/, samples/
├── models/                 # cosmic/, planetary/, atmospheric/ checkpoints (.pt, .json)
├── experiments/runs/       # Immutable JSON experiment manifests
└── docs/                   # 82 architecture, audit, API, security, and phase reports
```

---

## Quick Start & Verification

### 1. Start Backend (FastAPI + SQLite)
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- Interactive Swagger UI: `http://127.0.0.1:8000/docs`
- Health check: `GET http://127.0.0.1:8000/api/v1/health`

### 2. Start Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```
- Open `http://127.0.0.1:5173`.
- Optional environment variables: `VITE_API_BASE_URL` (default `http://127.0.0.1:8000/api/v1`), `VITE_CESIUM_ION_TOKEN` (optional; globe works keyless via OSM/GIBS), `ASTRASCOPE_CORS_ORIGINS`.

### 3. Run All Tests & Production Build
```powershell
# Backend pytest suite (44 passed)
cd backend
.\.venv\Scripts\python.exe -m pytest -q

# Frontend Vitest suite (7 passed) & production build (52.45 kB initial JS)
cd frontend
npm run test -- --run
npm run build
```

---

## Backup, Security & Known Limitations

- **SQLite Online Backup**:
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe -c "import sqlite3; src=sqlite3.connect('astrascope.db'); dst=sqlite3.connect('astrascope_backup.db'); src.backup(dst); dst.close(); src.close()"
  ```
- **Security**: Path-traversal guards, `.exe`/oversized upload rejection, parameterized ORM queries, and keyless frontend imagery are verified in `backend/tests/test_phase10_security_and_audit.py`. Single-tenant local/research deployment is assumed (place behind an authenticated reverse proxy for multi-user hosting).
- **Known Limitations**: `Galaxy10_DECals.h5` (~2.7 GB) and pixel-level segmentation masks require manual completion if full DECaLS/U-Net training is desired; PyTorch runs on CPU (`torch 2.16.0+cpu`); `skyserver.sdss.org` may time out on restricted networks; `OpenAQ v3` requires an API key.

---

## Documentation Index

- **Core Architecture**: [Architecture & Diagrams](docs/ARCHITECTURE.md) · [Technology Stack](docs/TECHNOLOGY_STACK.md) · [Visualization Integration](docs/VISUALIZATION_INTEGRATION.md)
- **Phase 1–5 Reports**: [Phase 1 Audit](docs/PHASE_1_AUDIT.md) · [Phase 2 Audit](docs/PHASE_2_AUDIT.md) · [Phase 3 Finalization](docs/PHASE_3_FINALIZATION_REPORT.md) · [Phase 4 Completion](docs/PHASE_4_COMPLETION_REPORT.md) · [Phase 5 Test Report](docs/PHASE_5_TEST_REPORT.md)
- **Phase 6–9 Reports**: [Phase 6 Completion](docs/PHASE_6_COMPLETION_REPORT.md) · [Phase 7 Completion](docs/PHASE_7_COMPLETION_REPORT.md) · [Phase 8 Completion](docs/PHASE_8_COMPLETION_REPORT.md) · [Phase 9 Completion](docs/PHASE_9_COMPLETION_REPORT.md)
- **Galaxy10 & Phase 10 Final Suite**: [Galaxy10 Recovery](docs/GALAXY10_RECOVERY_REPORT.md) · [Cross-Domain Fusion](docs/PHASE_10_CROSS_DOMAIN_FUSION_REPORT.md) · [Uncertainty Propagation](docs/PHASE_10_UNCERTAINTY_PROPAGATION_REPORT.md) · [Hypothesis Testing](docs/PHASE_10_HYPOTHESIS_TESTING_REPORT.md) · [Galaxy10 Validation](docs/PHASE_10_GALAXY10_SCIENTIFIC_VALIDATION_REPORT.md) · [Security Audit](docs/PHASE_10_SECURITY_AUDIT.md) · [Deployment Guide](docs/PHASE_10_DEPLOYMENT_GUIDE.md) · [Backup & Recovery](docs/PHASE_10_BACKUP_RECOVERY_GUIDE.md) · [Final Completion Report (18/18 PASS)](docs/PHASE_10_FINAL_COMPLETION_REPORT.md)
