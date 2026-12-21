# ASTRASCOPE AI — Phase 3 Performance Report

## Production Bundle Comparison (`npm run build`)

### Before Optimization (Monolithic Bundle)
- `dist/assets/index-D97qbBgp.js`: **11,310.88 kB** (`3,214.94 kB` gzip)
- Every heavy library (CesiumJS, Three.js, React Three Fiber, Drei, Plotly.js, Recharts, deck.gl) loaded upfront on initial page load.

### After Optimization (Route-Level `React.lazy` + Vendor `manualChunks`)
- **Initial Entry Chunk (`index-*.js`)**: **35.32 kB** (`9.84 kB` gzip) — **99.69% reduction** in initial JS payload.
- **Lazy Route Chunks**: `3.27 kB – 12.45 kB` each (`VisualizationLab`, `CosmicView`, `PlanetaryView`, `AtmosphericView`, `DatasetObservatoryView`, `AILabView`, `ForecastReliabilityView`, `BenchmarkCenterView`, `TelemetryView`, `ResearchView`).
- **Separated Vendor Chunks (loaded on demand)**:
  - `vendor-recharts`: `562.03 kB` (`158.18 kB` gzip)
  - `vendor-deckgl`: `767.41 kB` (`215.97 kB` gzip)
  - `vendor-three`: `866.61 kB` (`234.46 kB` gzip)
  - `vendor-cesium`: `4,250.75 kB` (`1,146.65 kB` gzip) — *inherently large 3D GIS engine, now loaded only on Earth/Satellite/Planetary views*
  - `vendor-plotly`: `4,681.13 kB` (`1,418.75 kB` gzip) — *inherently large scientific plotting engine, now loaded only on Cosmic view*

## Backend API Performance
- `GET /api/v3/atmospheric/reliability/benchmark` serves persisted `experiments/runs/` results in `<50 ms` by default (`refresh=false`), avoiding redundant CPU LSTM training on page load.
