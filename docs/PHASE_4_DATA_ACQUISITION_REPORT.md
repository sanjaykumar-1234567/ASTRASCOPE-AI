# ASTRASCOPE AI — Phase 4 Data Acquisition Report

| Source / Dataset | Domain | License | Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **UCI Air Quality (ID 360)** | Atmospheric | CC BY 4.0 | Acquired & Processed | 9,328 records (causal: 9,227); used for forecasting & anomaly detection |
| **EuroSAT Sentinel-2 RGB** | Planetary | MIT (Copernicus) | Acquired & Processed | 27,000 patches; used for classification, Grad-CAM, and PCA embeddings |
| **Public NORAD TLEs (CelesTrak / Cached Snapshot)** | Satellite | Public NORAD GP | Operational | Propagated via `sgp4-2.27` with explicit `provenance` & epoch |
| **Open-Meteo ERA5 / OpenAQ v3 / SDSS DR18 / MAST JWST** | Cross-Domain | Public / API-Keyed | Adapters Ready | Live on-demand connectors (`include_external=true`) |
| **Galaxy10 DECaLS** | Cosmic | MIT / DESI + Galaxy Zoo | Awaiting Manual Placement | 2.73 GB HDF5 (`data/raw/cosmic/galaxy10_decals/Galaxy10_DECals.h5`) |
| **Multi-band GeoTIFFs & Pixel Masks** | Planetary | User / Copernicus | Awaiting Real Inputs | `data/raw/planetary/geospatial/` & `segmentation/{images,masks}` |
