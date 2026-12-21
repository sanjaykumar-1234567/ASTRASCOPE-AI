# ASTRASCOPE AI — Phase 9 Live Data Integration Report

## Live Provider Acquisitions Executed & Verified
1. **`open_meteo`** (`https://api.open-meteo.com/v1/forecast`, CC BY 4.0): `completed` — `48` hourly items acquired (`LIVE OBSERVATION / MODEL FORECAST`).
2. **`copernicus_stac`** (`https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items?limit=3`): `completed` — `3` Sentinel-2 L2A STAC scene records acquired (`LIVE OBSERVATION (STAC Metadata)`).
3. **`usgs_epqs`** (`https://epqs.nationalmap.gov/v1/json`, USGS Public Domain): `completed` — `1` elevation point acquired (`LIVE OBSERVATION (USGS 3DEP)`).
4. **`sdss_dr18`**: `failed` (`unavailable_fallback_cache`, `0` items) — honestly recorded failure when unreachable.
5. **`nasa_gibs`**: `idle` (`unverified`, ready on schedule).

## Dataset Acquisition & Gap Audit
- **Completed & Verified on Disk**: `EuroSAT Sentinel-2 RGB` (`data/processed/eurosat-rgb/splits.csv`), `UCI Air Quality (Causal Splits)` (`data/processed/uci-air-quality-causal/`).
- **Manual Acquisition Required**:
  - `Galaxy10 DECaLS`: `https://zenodo.org/records/10845026` -> `data/raw/cosmic/galaxy10_decals/Galaxy10_DECals.h5` (~2.7 GB).
  - `Pixel-Level Segmentation Masks` (Sen1Floods11 / LoveDA / SpaceNet): `data/raw/planetary/segmentation/{images,masks}/` (~1.5–14 GB).
