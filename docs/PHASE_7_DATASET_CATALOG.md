# ASTRASCOPE AI — Phase 7 Dataset Catalog

| Dataset | Domain | Status on Disk | Splits / Samples | Notes |
|---|---|---|---|---|
| **EuroSAT Sentinel-2 RGB** (`eurosat-rgb`) | Planetary | Processed (`data/processed/eurosat-rgb/splits.csv`) | Stratified `train` / `val` / `test` | Non-georeferenced 64×64 patches; Phase 7 ViT trained on 800 train / 300 test subset. |
| **UCI Air Quality Causal** (`uci-air-quality-causal`) | Atmospheric | Processed (`train.csv`, `val.csv`, `test.csv`) | Chronological no-shuffle (`1,393` eval sequences at `t+1h`) | Single-station historical sensor data (Rome, Italy). |
| **Galaxy10 DECaLS** (`galaxy10-decals`) | Cosmic | Awaiting manual download (`data/raw/cosmic/galaxy10_decals/Galaxy10_DECals.h5`) | 0 (unacquired) | ~2.7 GB HDF5 from Zenodo `10845026`; no Galaxy10 training fabricated. |
| **Pixel-Labeled Segmentation Masks** | Planetary | Awaiting acquisition (`data/raw/planetary/segmentation/masks`) | 0 | EuroSAT classification labels are never substituted as pixel masks. |
| **SDSS DR18 SkyServer** | Cosmic | Live on-demand REST/SQL | 20 catalog objects per scan | Real RA, Dec, redshift catalog measurements. |
