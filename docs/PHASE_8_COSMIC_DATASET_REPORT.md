# ASTRASCOPE AI — Phase 8 Cosmic Dataset Report

- **Galaxy10 DECaLS (`zenodo:10845026`, ~2.7 GB HDF5, CC BY 4.0)**: Remains unacquired on disk (`data/raw/cosmic/galaxy10_decals/Galaxy10_DECals.h5` absent). Automatic 2.7 GB download is intentionally not forced; manual acquisition & HDF5/SHA-256 validation workflow in `backend/app/intelligence/cosmic/acquisition.py` remains ready.
- **SDSS DR18 SkyServer**: Live on-demand catalog adapter verified (`run_sdss_catalog_embedding_and_anomalies`), computing real PCA embeddings and IsolationForest outlier scores without fabricating Galaxy10 training results.
