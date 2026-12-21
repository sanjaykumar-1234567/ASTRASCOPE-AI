# ASTRASCOPE AI — Galaxy10 Dataset Recovery & Cosmic Intelligence Completion Report

## 1. Acquisition Results
- **Primary Dataset (`Galaxy10 DECaLS`, Zenodo `10845026`)**:
  - `GET https://zenodo.org/records/10845026/files/Galaxy10_DECals.h5?download=1` returned HTTP `200` (`2,735,267,419` bytes).
  - Resumable `.part` file exists at `data/raw/cosmic/galaxy10_decals/Galaxy10_DECals.h5.part` (`8,388,608` bytes = `0.31%`), accurately reported as `status: "download_interrupted"`.
- **Official Alternative (`Galaxy10 SDSS`, Zenodo `10844811`)**:
  - **Acquired & Verified**: `data/raw/cosmic/galaxy10_sdss/Galaxy10.h5` (`210,234,548` bytes).
  - **SHA-256 Verified**: `969a6b1cefcc36e09fffa86febd2f699a4aa19b837ba0427f01b0bc6ded458af` (exact match).
  - **HDF5 Validation**: `21,785` images (`69 × 69 × 3`), 10 classes (`Disturbed: 3,461`, `Merging: 6,997`, `Round Smooth: 6,292`, `In-between Smooth: 349`, `Cigar Smooth: 1,534`, `Barred Spiral: 17`, `Unbarred Tight: 589`, `Unbarred Loose: 1,121`, `Edge-on w/o Bulge: 906`, `Edge-on w/ Bulge: 519`).
  - **Stratified Splits**: `data/processed/galaxy10-sdss/splits.npz` (`train: 15,249`, `val: 3,268`, `test: 3,268`).

## 2. Cosmic Models Trained on Real Galaxy10 SDSS
1. **`CosmicViTBaseline (ViT-3L-4H)`** (`cosmic-cosmic-vit-sdss-20261221T130523Z`, `1,600` train / `400` test, `3` CPU epochs):
   - Accuracy: `35.75%`, Macro F1: `0.1181` (reflects 3-epoch CPU cap + severe class imbalance such as 17 Barred Spiral samples).
   - Checkpoint: `models/cosmic/cosmic_vit_sdss_42.pt` (SHA-256: `68f26a4fcea5abdd43ca8e2d368e33369fd47af7920578eee86b4a8657e52595`).
2. **`CosmicConvAutoencoder (32-dim)`** (`cosmic-cosmic-convae-sdss-20261221T130958Z`, `800` train / `400` test, `3` CPU epochs):
   - Mean Reconstruction MSE: `0.01032`, 95th-Percentile Anomaly Threshold: `0.02328`.
   - Checkpoint: `models/cosmic/cosmic_convae_sdss_42.pt` (SHA-256: `644e8fb369fccff865eaff5604c0d99dadb4bfc7a2faaeb8fd179d023ecf8a69`).

## 3. Dashboard & API Updates (Zero New Modules Added)
- Added resumable download + background trigger `POST /api/v3/cosmic/galaxy10/download?variant=decals|sdss`.
- Updated `CosmicView.tsx` and `CosmicDeepLearningView.tsx` to display both `Galaxy10 DECaLS` (`download_interrupted`, `0.31%`) and `Galaxy10 SDSS` (`processed`, `21,785` images, real 10-class distribution chart) independently.
