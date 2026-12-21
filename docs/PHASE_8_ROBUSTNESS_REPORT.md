# ASTRASCOPE AI — Phase 8 Robustness Report

Evaluated saved `XGBoost Causal t+1h` (`atmospheric_xgb_causal_h1_42.json`) on `1,399` held-out samples:
- **Gaussian Noise Perturbation**:
  - `σ = 0.00`: MAE `0.3817` (`+0.00%`)
  - `σ = 0.05`: MAE `0.3873` (`+1.45%`)
  - `σ = 0.10`: MAE `0.4014` (`+5.16%`)
  - `σ = 0.20`: MAE `0.4441` (`+16.35%`)
- **Residual Autocorrelation (Lag 1–6)**:
  - Lag 1: `0.1179`, Lag 2: `0.0298`, Lag 3: `0.0239`, Lag 4: `0.0619`, Lag 5: `0.0882`, Lag 6: `0.0575`.
