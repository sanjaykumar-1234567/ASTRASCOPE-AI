# ASTRASCOPE AI — Phase 10 Galaxy10 Scientific Validation Report

- **Registry Reconciliation**: `backend/app/database/seed.py` registers `cosmic-vit-sdss` (`trained_baseline`) and `cosmic-convae-sdss` (`trained_unsupervised`) separately while keeping `cosmic-morphology-cnn` as `untrained_scaffold` (for DECaLS).
- **Controlled Class-Weighted `CosmicViTBaseline` Comparison** (`eval_sample_hash: f05de71db48969f5`, 400 test samples, 3 CPU epochs):
  - Unweighted (`cosmic-cosmic-vit-sdss-20261221T130523Z`): Accuracy `35.75%`, Macro F1 `0.1181`.
  - Class-weighted (`cosmic-cosmic-vit-sdss-weighted-20261221T132713Z`, SHA-256 `eddfd306...c5ccf59`): Accuracy `14.75%`, Macro F1 `0.0639` (inverse-frequency weighting up to 10x destabilized gradients over 3 CPU epochs).
- **`CosmicConvAutoencoder` Corruption Sensitivity**:
  - Clean test images mean MSE: `0.01028`.
  - Corrupted (`Gaussian σ=0.10`) mean MSE: `0.01709` (`+66.20%` MSE increase).
