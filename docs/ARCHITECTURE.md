# ASTRASCOPE AI — Architecture (Phases 1–10)

## 1. System Architecture Diagram

```mermaid
flowchart TD
    UI["React 18 + TypeScript SPA (32 Lazy-Loaded Modules, Hash Routing)"] --> API["FastAPI Gateway (/api/v1 through /api/v9 + /ws/telemetry)"]

    subgraph FrontendEngines ["Frontend Visualization & Dashboards"]
        UI --> Cesium["CesiumJS (Keyless OSM/GIBS Earth Twin, SGP4 3D Orbits)"]
        UI --> R3F["Three.js / R3F (DeepSpaceObservatory3D, SolarSystemView, ModelStudio)"]
        UI --> Deck["deck.gl (2D Antimeridian-Split SGP4 Ground Tracks)"]
        UI --> Charts["Plotly.js & Recharts (Spectra, Learning Curves, Provenance)"]
    end

    subgraph BackendServices ["Backend Scientific Intelligence & Operations"]
        API --> Reg["Source Registry & Live Acquisition (Open-Meteo, STAC, USGS, Zenodo)"]
        API --> ML["ML/DL Engines (PyTorch ViT/TCN/Transformer/CNN/Autoencoder, XGBoost)"]
        API --> XAI["Explainability & Uncertainty Propagation (RSS, Conformal, Grad-CAM, SHAP/Perm)"]
        API --> Fusion["Cross-Domain Evidence Fusion (Pearson/Spearman/Lag/Permutation)"]
        API --> Agent["Research Agent (HYP-ATMO-01/02, HYP-COSMIC-01) & Publication Studio"]
    end

    BackendServices --> DB[("SQLite (astrascope.db)")]
    BackendServices --> FS["Storage: data/, models/, experiments/runs/"]
```

## 2. Backend Layering (`backend/app/`)

- **`core/config.py`**: `pydantic-settings` environment configuration (`ASTRASCOPE_*`, `app_version="6.0.0"`).
- **`database/session.py` & `seed.py`**: SQLAlchemy 2.0 ORM session lifecycle, Phase 1 reference seeding, and idempotent Galaxy10 SDSS checkpoint reconciliation (`cosmic-vit-sdss`, `cosmic-convae-sdss`).
- **`models/entities.py`**: Persistent tables across Phases 1–10 (`datasets`, `models`, `experiment_runs`, `scientific_assets`, `scene_configurations`, `procedural_model_configs`, `data_source_status_records`, `dataset_provenance_records`, `digital_twin_configs`, `research_training_jobs`, `model_promotion_records`, `scheduled_acquisition_jobs`, `model_inference_records`, `scientific_event_records`, `research_investigation_records`).
- **`api/`**:
  - `/api/v1/*`: Platform health, metadata, datasets, models, experiments, visualization configs, `/ws/telemetry`.
  - `/api/v2/*`: Dataset validation/processing, background training jobs, EuroSAT Grad-CAM inference (`/predict/planetary`).
  - `/api/v3/*`: Galaxy10 DECaLS/SDSS status & resumable download (`/cosmic/galaxy10/download`), geospatial GeoTIFFs, segmentation readiness, causal atmospheric benchmarks.
  - `/api/v4/*`: Command center summary, Cosmic SDSS/MAST discovery, SGP4 satellite missions (with antimeridian splitting), Cross-Domain Knowledge Graph + Phase 10 Evidence Fusion, Simulation Studio, XAI summary.
  - `/api/v5/*`: 3D Asset Library upload/validation/download, Scene & Procedural Generator persistence.
  - `/api/v6/*`: Central Source Registry & health checks, Provenance Observatory, GeoJSON ingestion, Open-Meteo ingestion, NASA 3D external import, Digital Twin bindings.
  - `/api/v7/*`: Model Research Workbench, concurrency-locked training queue, promotion lifecycle, Geospatial/Cosmic/Atmospheric DL summaries, cross-domain anomaly benchmark, XAI + Uncertainty Propagation.
  - `/api/v8/*`: Multi-seed atmospheric validation, rolling-origin, Gaussian perturbation robustness, labeled spike threshold sweep, controlled ViT progression, Publication Studio manifest & `CSV`/`JSON`/`Markdown` export.
  - `/api/v9/*`: Dataset gap audit, Operational Intelligence Center, automated inference orchestration, candidate event review, Research Agent hypothesis investigations.

## 3. Frontend Architecture (`frontend/src/`)

- **`App.tsx` & `layouts/DashboardLayout.tsx`**: URL hash-synced navigation (`#/section-id`) across **32 independent modules**, all wrapped in `React.lazy`, `<Suspense>`, and `ModuleErrorBoundary`.
- **`vite.config.ts`**: `optimizeDeps.include` pre-bundling and isolated lazy vendor chunks (`vendor-cesium`, `vendor-plotly`, `vendor-three`, `vendor-deckgl`, `vendor-recharts`), keeping the initial entry bundle at `52.45 kB` (`13.68 kB` gzip).
- **`services/api.ts`**: Typed REST client spanning `astrascopeApi` V1–V9 endpoints.
