# ASTRASCOPE AI — Phase 8 Atmospheric Benchmark Report

## 1. Leakage Audit & Historical Preservation
Phase 8 audited `uci-air-quality-causal/train.csv` and discovered that Phase 7 `v1.0-causal` DL runs accidentally included `target_h1/h3/h6` columns in `feat_cols`. Historical Phase 7 records are preserved untouched for auditability, and new leak-free **`1.1-causal-no-target-leak`** runs were executed with `target_*` columns excluded.

## 2. Multi-Seed Leak-Free Results (`t+1h`, `eval_count=1393`, Seeds `42` & `123`)
- **`AtmosphericTCN (Causal-1D)`** (`1.1-causal-no-target-leak`):
  - Seed 42: MAE `0.8215`, RMSE `1.0363`, R² `0.3842`, 90% Coverage `92.68%` (`d0c73ba9...`)
  - Seed 123: MAE `0.8359`, RMSE `1.0452`, R² `0.3736`, 90% Coverage `91.89%` (`dbee612c...`)
  - Mean ± Std: MAE `0.8287 ± 0.0072`, R² `0.3789`
- **`AtmosphericTransformer (2L-4H)`** (`1.1-causal-no-target-leak`):
  - Seed 42: MAE `0.5696`, RMSE `0.8035`, R² `0.6298`, 90% Coverage `91.82%` (`fef5838c...`)
  - Seed 123: MAE `0.6513`, RMSE `0.8698`, R² `0.5662`, 90% Coverage `91.89%` (`08efe797...`)
  - Mean ± Std: MAE `0.6105 ± 0.0408`, R² `0.5980`

## 3. Chronological Rolling-Origin Validation (Leak-Free)
- Split 1 (`50%/65%`, 4,663 train / 1,398 test): Ridge MAE `0.6970` (`R² 0.7359`), XGBoost MAE `0.8108` (`R² 0.5745`)
- Split 2 (`65%/80%`, 6,061 train / 1,399 test): Ridge MAE `0.6352` (`R² 0.7414`), XGBoost MAE `0.6234` (`R² 0.7361`)
- Split 3 (`80%/100%`, 7,460 train / 1,866 test): Ridge MAE `0.5774` (`R² 0.6412`), XGBoost MAE `0.5175` (`R² 0.7099`)
