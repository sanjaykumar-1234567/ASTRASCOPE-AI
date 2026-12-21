# ASTRASCOPE AI — Phase 7 Scientific Validation Report

1. **Temporal Leakage Prevention**: All Phase 7 atmospheric models (`AtmosphericTCN`, `AtmosphericTransformer`) use `uci-air-quality-causal` chronological splits, fit `StandardScaler` strictly on `train.csv`, and calibrate split-conformal 90% intervals strictly on `val.csv`.
2. **Controlled Comparison Integrity**: `PlanetaryPatchTransformer` (`eval_sample_hash: 96e2d5590fc78582`, 300 test samples) vs Phase 2 EuroSAT runs (1,000 test samples) triggers an explicit `UNCONTROLLED COMPARISON WARNING` in `GeospatialDeepLearningView.tsx` and `/api/v7/workbench/compare`.
3. **No Fabricated Datasets**: Galaxy10 DECaLS (`no_hdf5`) and pixel segmentation masks (`no_pixel_masks_available`) remain honestly gated.
4. **Anomaly Disclaimer**: All anomaly outputs are explicitly presented as statistical/reconstruction candidates requiring domain review.
