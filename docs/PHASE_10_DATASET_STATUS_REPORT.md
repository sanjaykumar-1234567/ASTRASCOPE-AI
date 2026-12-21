# ASTRASCOPE AI — Phase 10 Dataset Status Report

- **Acquired & Verified on Disk**:
  1. `EuroSAT Sentinel-2 RGB` (`data/processed/eurosat-rgb/splits.csv`, MIT) — active for classification & Grad-CAM.
  2. `UCI Air Quality (Causal Splits)` (`data/processed/uci-air-quality-causal/`, CC BY 4.0) — active for multi-horizon forecasting & anomaly validation.
  3. Live provider snapshots (`open_meteo`, `copernicus_stac`, `usgs_epqs`) — persisted in `data/processed/atmospheric_live/` and `data/processed/live_acquisitions/` with SHA-256.
- **Diagnostics on Unreachable / Credentialed Providers**:
  - `sdss_dr18` (`skyserver.sdss.org`): Diagnosed `ConnectTimeoutError` (port 443) from current network environment; adapter & response parsing fixed (`records` key).
  - `openaq_v3`: Requires `X-API-Key` header; unconfigured environments report `auth_required`.
- **Manual Acquisition Required**:
  - `Galaxy10 DECaLS` (`https://zenodo.org/records/10845026` -> `data/raw/cosmic/galaxy10_decals/Galaxy10_DECals.h5`, ~2.7 GB).
  - `Sen1Floods11 / LoveDA / SpaceNet` pixel masks (`data/raw/planetary/segmentation/{images,masks}/`, ~1.5–14 GB).
