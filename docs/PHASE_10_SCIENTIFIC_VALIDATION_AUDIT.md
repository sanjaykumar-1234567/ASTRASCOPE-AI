# ASTRASCOPE AI — Phase 10 Scientific Validation Audit

| Domain | Model / Experiment | Dataset & Version | Eval Hash / Samples | Key Metrics | Integrity Status |
|---|---|---|---|---|---|
| Atmospheric | `AtmosphericTransformer (2L-4H)` | `uci-air-quality-causal` (`1.1-causal-no-target-leak`) | `1,393` held-out | MAE `0.6105 ± 0.0408`, R² `0.5980`, 90% Cov `91.86%` | Leak-free, multi-seed verified |
| Atmospheric | `AtmosphericTCN (Causal-1D)` | `uci-air-quality-causal` (`1.1-causal-no-target-leak`) | `1,393` held-out | MAE `0.8287 ± 0.0072`, R² `0.3789`, 90% Cov `92.29%` | Leak-free, multi-seed verified |
| Atmospheric | `XGBoost Causal t+1h` | `uci-air-quality-causal` (`1.0-causal`) | `1,399` held-out | Perturbation `+1.45%` @ `σ=0.05`; PR-AUC `0.6241` spike | Checkpoint verified |
| Planetary | `PlanetaryPatchTransformer` | `eurosat-rgb` (`1.0-splits`) | `96e2d5590fc78582` (`300`) | 2 ep: `37.00%` -> 6 ep: `66.00%` (`0.6558` F1) | Controlled split verified |
| Planetary | `SimpleVisionCNN` / `ResNet-18` | `eurosat-rgb` (`1.0-splits`) | `1,000` held-out | Live Grad-CAM inference verified (`200 OK`) | Non-georeferenced patches |
| Cosmic | `CosmicViTBaseline` / `CNN` / `ResNet-18` | `galaxy10-decals` | `0` (unacquired) | Not trained (`Galaxy10_DECals.h5` absent) | Honestly gated (`400` on inference) |
