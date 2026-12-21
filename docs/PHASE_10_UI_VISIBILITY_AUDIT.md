# ASTRASCOPE AI — Phase 10 UI Visibility & Feature Discoverability Audit

**Audit Mode**: Read-Only Live Inspection (`1440×900` Chrome headless, live FastAPI `:8025` + Vite `:5201`)  
**Console Errors**: `0` · **Page Errors**: `0` · **Failed HTTP Requests**: `0`

---

## 1. Executive Diagnosis: Why Users Only See "3D Model + 1 Graph"

1. **Above-the-Fold Dominance of 3D Viewports (`500px–540px` height)**: In `Cosmic Intelligence`, `Planetary Intelligence`, and `Atmospheric Intelligence`, the Phase 1–6 3D canvas occupies `y=170px..710px`, leaving room for only a single chart header at the bottom of the initial `900px` viewport. All ML/DL tables, model registries, Grad-CAM panels, and dataset readiness cards sit **below the fold (`y > 900px`)**.
2. **Phase-Fragmented Sidebar Architecture (32 Modules)**: Later ML/DL capabilities (`Geospatial DL Lab P7`, `Cosmic DL Lab P7`, `Atmospheric Research Lab P7`, `Anomaly Intelligence P7`, `Model Workbench P7`, `Forecast Reliability Lab P3`, `Disaster Intelligence P4`) were placed in separate sidebar entries rather than surfaced or linked from the three primary domain pages (`Cosmic Intelligence`, `Planetary Intelligence`, `Atmospheric Intelligence`).
3. **Heavy Lazy Chunk Stall on `Planetary Intelligence`**: Clicking `Planetary Intelligence` (`PlanetaryView.tsx`) eagerly pulls `vendor-cesium` (`4.25 MB`) + `vendor-deckgl` (`941 KB`), remaining on `"Loading Planetary Intelligence..."` (`33` chars in `<main>`) past a 2-second wait on cold load.
4. **Phase 10 Innovations Buried Below Fold / Behind Interaction**:
   - **Innovation 1 (`Spatiotemporal Evidence Fusion`)** is mounted at `y=1218px` in `Cross-Domain Intel P4` (below 3 panels).
   - **Innovation 2 (`Propagated Multi-Model Uncertainty`)** is mounted at `y=1794px` in `Explainable AI Lab P4` (bottom of a `1933px` page).
   - **Innovation 3 (`Hypothesis Testing`)** in `Scientific AI Research Agent P9` requires clicking `Run Investigation` before `HYP-ATMO-01/02` and `HYP-COSMIC-01` appear.

---

## 2. Module-by-Module Live Audit Summary

| Module (Sidebar Label) | `scrollHeight` | Above-Fold (`<900px`) | Below-Fold (`>=900px`) | Screenshot |
|---|---|---|---|---|
| `Cosmic Intelligence` (`CosmicView.tsx`) | `1391px` | `DeepSpaceObservatory3D`, Plotly Stellar HR scatter, SDSS/MAST connector box | `Galaxy10 DECaLS & SDSS` status, Cosmic models (`y=902px+`) | `audit_cosmic_top.png` |
| `Planetary Intelligence` (`PlanetaryView.tsx`) | `900px` (at 2s) | Still in `<Suspense>` loading state at 2.0s (`vendor-cesium` + `deck.gl` chunk load) | Cesium Earth, deck.gl overlay, EuroSAT Grad-CAM click inference, GeoTIFF/Seg | `audit_planetary_top.png` |
| `Atmospheric Intelligence` (`AtmosphericView.tsx`) | `1270px` | `AtmosphericGlobe3D`, `XGBoost Causal (t+6h)` line chart (`y=780px`) | `Atmospheric Model Scaffolds`, `Sample Datasets` (`y=1115px`) | `audit_atmospheric_top.png` |
| `Cross-Domain Intel P4` (`CrossDomainView.tsx`) | `1451px` | Knowledge Graph Nodes (`11`), Edges (`19`), Event Feed (`11`) | **Innovation 1: Spatiotemporal Evidence Fusion** (`y=1218px`) | `audit_cross-domain_full.png` |
| `Explainable AI Lab P4` (`ExplainableAIView.tsx`) | `1933px` | PCA Embedding (`y=212px`), Grad-CAM (`2`), Conformal Intervals (`21`) | Permutation Importance & Ablation (`y=1302px`), **Innovation 2: Uncertainty Propagation** (`y=1794px`) | `audit_explainable-ai_full.png` |
| `Scientific AI Research Agent P9` (`ResearchAgentView.tsx`) | `2737px` | Query form + (after clicking `Run Investigation`) findings & **Innovation 3** hypotheses | `Saved Investigation History (18)` (`y=1886px`) | `audit_research-agent_top.png` |
| `Scientific AI Lab P2` (`AILabView.tsx`) | `1327px` | Experiment History (`5`), Model Comparison (`Planetary`), Feature Importance | Per-Class Evaluation & Confusion Matrix (`y=944px`) | `audit_ai-lab_top.png` |
| `Dataset Observatory P2` (`DatasetObservatoryView.tsx`) | `1249px` | Domain cards (`Cosmic`, `Planetary`, `Atmospheric`), `EuroSAT` distribution | `Real EuroSAT Image Sample Explorer` (`y=774px+`) | `audit_dataset-observatory_top.png` |
| `Forecast Reliability Lab P3` (`ForecastReliabilityView.tsx`) | `900px` | Horizon selector (`t+1h/3h/6h`), Error BarChart, Actual vs Forecast + 90% PI | Fits cleanly in 1 viewport (`requires_scroll: false`) | `audit_forecast-reliability_top.png` |
| `Benchmark Center P3` (`BenchmarkCenterView.tsx`) | `1740px` | Summary + Controlled Comparison cards | Full experiment lineage & SHA-256 tables (`y=900px+`) | `audit_benchmark-center_top.png` |

---

## 3. Feature Visibility Matrix

| Capability | Backend / Endpoint | Frontend Source | Mounted? | Visible w/o Scroll? | Visible After Scroll? | Requires Interaction? | Data Loaded? | Status |
|---|---|---|---|---|---|---|---|---|
| **Innovation 1: Cross-Domain Evidence Fusion** | `phase10_fusion.py` (`GET /api/v4/cross-domain/graph`) | `CrossDomainView.tsx` | Yes | No (`y=1218`) | Yes | No | Yes (4 pairs, Bonferroni `p`) | **Visible (Below Fold)** |
| **Innovation 2: Uncertainty Propagation** | `phase10_uncertainty.py` (`GET /api/v7/explainability/research`) | `ExplainableAIView.tsx` | Yes | No (`y=1794`) | Yes | No | Yes (`98.5%` cov, `±1.4816`) | **Visible (Far Below Fold)** |
| **Innovation 3: Hypothesis Testing** | `phase10_hypothesis.py` (`POST /api/v9/agent/investigate`) | `ResearchAgentView.tsx` | Yes | Partial | Yes | Yes (`Run Investigation`) | Yes (`HYP-ATMO-01/02`, `HYP-COSMIC-01`) | **Functional (Click Required)** |
| **Galaxy10 SDSS & DECaLS Status** | `acquisition.py` (`GET /api/v3/cosmic/galaxy10/status`) | `CosmicView.tsx`, `CosmicDeepLearningView.tsx` | Yes | No (`y=902` in Cosmic) | Yes | No | Yes (`21,785` SDSS, `0.31%` DECaLS) | **Visible (Below Fold / Separate Lab)** |
| **Trained CosmicViT & ConvAE Checkpoints** | `phase7_cosmic_dl.py` (`GET /api/v1/models`, `GET /api/v7/cosmic/summary`) | `CosmicView.tsx`, `CosmicDeepLearningView.tsx` | Yes | No (`y=902+`) | Yes | No | Yes (`trained_baseline`, `trained_unsupervised`) | **Visible (Below Fold / Separate Lab)** |
| **SDSS DR18 & MAST/JWST Discovery** | `discovery.py` (`GET /api/v4/cosmic/discovery`) | `CosmicView.tsx` | Yes | Yes (`y=778`) | Yes | Yes (`Query SDSS & MAST`) | Partial (`skyserver.sdss.org` timeout) | **Functional (On-Demand)** |
| **EuroSAT Inference & Grad-CAM** | `engine.py` (`POST /api/v2/predict/planetary`) | `PlanetaryView.tsx` | Yes | No (slow Suspense + below fold) | Yes | Optional (auto-runs #1) | Yes (`200 OK`) | **Delayed Load + Below Fold** |
| **ResNet, CNN & ViT EuroSAT Results** | `phase7_geospatial_dl.py` (`GET /api/v7/geospatial/summary`) | `GeospatialDeepLearningView.tsx`, `AILabView.tsx` | Yes (separate tab) | No (not in `PlanetaryView`) | Yes | Sidebar switch | Yes | **Split Across Modules** |
| **Vegetation / Water / Burn Indices & Disaster Intel** | `indices.py` (`GET /api/v4/planetary/disaster-intelligence`) | `DisasterIntelligenceLabView.tsx` | Yes (separate tab) | No (not in `PlanetaryView`) | Yes | Sidebar switch | Yes | **Split Across Modules** |
| **GeoTIFF & Segmentation Readiness** | `segmentation.py` (`GET /api/v3/planetary/segmentation/status`) | `PlanetaryView.tsx`, `GeospatialDeepLearningView.tsx` | Yes | No (`y>900` in Planetary) | Yes | No | Yes (`no_pixel_masks_available`) | **Visible (Below Fold)** |
| **XGBoost, LSTM, TCN, Transformer Forecasts** | `phase7_atmo_dl.py` (`GET /api/v7/atmospheric/summary`) | `AtmosphericResearchView.tsx`, `ForecastReliabilityView.tsx` | Yes (separate tabs) | Only XGBoost `t+6h` in `AtmosphericView` | Yes | Sidebar switch | Yes | **Split Across Modules** |
| **Atmospheric Anomaly Detection** | `phase7_anomaly_engine.py` (`GET /api/v7/anomalies/benchmark`) | `AnomalyIntelligenceView.tsx` | Yes (separate tab) | No (not in `AtmosphericView`) | Yes | Sidebar switch | Yes | **Split Across Modules** |
| **Live Telemetry & Provider Acquisition** | `phase9_operations.py` (`GET /api/v9/operations/overview`) | `TelemetryView.tsx`, `OperationalCenterView.tsx` | Yes (separate tabs) | No | Yes | Sidebar switch | Yes | **Split Across Modules** |

---

## 4. Prioritized List of Actual Visibility & Integration Defects

1. **[HIGH] `PlanetaryView.tsx` Cold-Load Suspense Stall (`>2s` Blank Loader)**: `PlanetaryView` eagerly imports `EarthGlobe3D` (Cesium `4.25 MB`) + `DeckGL` (`941 KB`) synchronously at module top level, blocking the entire page behind `"Loading Planetary Intelligence..."`.
2. **[HIGH] Phase 10 Innovations Buried at Bottom of Long Pages (`y=1218px`, `y=1794px`)**: `CrossDomainView` places `Spatiotemporal Evidence Fusion` last; `ExplainableAIView` places `Propagated Multi-Model Uncertainty` at `y=1794px`; `ResearchAgentView` hides hypothesis tests until `Run Investigation` is clicked.
3. **[HIGH] Primary Domain Views (`CosmicView`, `PlanetaryView`, `AtmosphericView`) Hide ML/DL Summaries Below 540px 3D Canvases & Lack Quick Cross-Links**: Users opening the 3 flagship domain pages see a 540px 3D canvas + 1 chart and have no quick-jump links or compact summary cards connecting to `Cosmic DL Lab`, `Geospatial DL Lab`, `Disaster Intelligence`, `Atmospheric Research Lab`, `Forecast Reliability Lab`, or `Anomaly Intelligence`.
4. **[MEDIUM] `CosmicView.tsx` Doesn't Show Trained Galaxy10 SDSS Accuracy/Metrics Directly**: `CosmicView` lists `CosmicViTBaseline` & `CosmicConvAutoencoder` in the model card list below the fold, without surfacing their key metrics (`35.75%` acc, `0.01032` MSE) or a one-click link to `Cosmic DL Lab`.
