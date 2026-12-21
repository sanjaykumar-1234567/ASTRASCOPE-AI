# ASTRASCOPE AI — Phase 3 Dataset Inventory

| Dataset | Domain | Source & License | Status | Records | Quality Score | Storage Path |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| **UCI Air Quality** | Atmospheric | UCI ML Repository (ID 360) · CC BY 4.0 | Acquired & Processed (Phase 2 + Causal v3) | 9,328 (causal: 9,227) | 90.39 / 100 | `data/raw/atmospheric/uci_air_quality/` |
| **EuroSAT Sentinel-2 RGB** | Planetary | Zenodo / DFKI Helber et al. · MIT (Copernicus Sentinel-2) | Acquired & Processed | 27,000 (10 classes) | 100.0 / 100 | `data/raw/planetary/eurosat/` |
| **Galaxy10 DECaLS** | Cosmic | Zenodo Record 10845026 · MIT (DESI Legacy Surveys + Galaxy Zoo) | Manual Acquisition Required (2.73 GB) | — | — | Expected: `data/raw/cosmic/galaxy10_decals/Galaxy10_DECals.h5` |
| **Geospatial GeoTIFFs** | Planetary | User / Copernicus Sentinel-2 GeoTIFF | Pipeline Ready (0 user GeoTIFFs placed) | 0 | — | Expected: `data/raw/planetary/geospatial/*.tif` |
| **Segmentation Masks** | Planetary | Pixel-labeled Land-Cover Dataset | Pipeline Ready (0 mask datasets placed) | 0 | — | Expected: `data/raw/planetary/segmentation/{images,masks}` |
