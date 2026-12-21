# ASTRASCOPE AI — Phase 7 Atmospheric AI Report

All existing Phase 2–3 XGBoost, LSTM, Ridge, and Persistence experiments and checkpoints are preserved.

## Newly Trained Phase 7 Models (`uci-air-quality-causal`, `t+1h`, `eval_count=1393`, `seed=42`)
1. **`AtmosphericTCN (Causal-1D)`** (`atmospheric-atmospheric-tcn-causal-h1-20261221T104211Z`):
   - MAE: `0.3318`, RMSE: `0.4400`, R²: `0.8890`, 90% Conformal Coverage: `90.52%` (`±0.7466`), Duration: `1.90s`.
   - Checkpoint: `models/atmospheric/atmospheric_tcn_causal_h1_42.pt` (SHA-256: `8b24e1b10d1b66c902e0bb2086cd6fe73d01f4823f9bbde38d331c8877f00736`).
2. **`AtmosphericTransformer (2L-4H)`** (`atmospheric-atmospheric-transformer-causal-h1-20261221T104218Z`):
   - MAE: `0.2599`, RMSE: `0.3650`, R²: `0.9236`, 90% Conformal Coverage: `94.19%` (`±0.7468`), Duration: `6.16s`.
   - Checkpoint: `models/atmospheric/atmospheric_transformer_causal_h1_42.pt` (SHA-256: `17f1db286646a96a56e538b68fef0a247ce19938b800b5be7125d3a582fff738`).
