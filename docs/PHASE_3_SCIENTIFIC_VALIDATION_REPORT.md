# ASTRASCOPE AI — Phase 3 Scientific Validation Report

## 1. Atmospheric Forecasting Pipeline Audit

### Finding on Phase 2 Pipeline (`process_uci_air_quality`)
- **Discovery**: In Phase 2, `target_t_plus_1h` was assigned `df[target_col]` at timestamp `t` (concurrent with co-located sensor features at `t`), and `target_t_plus_6h` was `shift(-5)` (`t+5h`). Thus Phase 2's `1h` metrics (`R² = 0.8788` XGBoost, `0.7911` LSTM) reflected **concurrent nowcasting**, not true 1-hour-ahead forecasting.
- **Resolution**: Preserved all Phase 2 checkpoints and JSON records untouched. Implemented `backend/app/intelligence/atmospheric/reliability.py` with strictly causal targets (`shift(-1)` for `t+1h`, `shift(-3)` for `t+3h`, `shift(-6)` for `t+6h`), training-only `StandardScaler` fit, and identical held-out chronological test evaluation (`eval_sample_hash: d2a9c4ff26e5ffbd`, `1,384` test timestamps).

### Verified Causal Multi-Horizon Benchmark Results (`UCI Air Quality`, target `CO(GT)`)

| Horizon | Model | MAE | RMSE | R² | 90% PI Half-Width | Empirical Test Coverage |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| **t+1h** | Persistence Baseline | 0.4979 | 0.7735 | 0.6574 | 1.3000 | 90.27% |
| **t+1h** | Ridge Autoregressive | 0.4471 | 0.6490 | 0.7588 | 1.1322 | 91.07% |
| **t+1h** | **XGBoost Causal** | **0.3809** | **0.5642** | **0.8177** | 1.0489 | 92.72% |
| **t+1h** | LSTM Causal (10 epochs) | 0.8070 | 1.0321 | 0.3900 | 1.9177 | 93.52% |
| **t+3h** | Persistence Baseline | 1.0518 | 1.5038 | -0.2952 | 2.5000 | 89.63% |
| **t+3h** | Ridge Autoregressive | 0.8555 | 1.1109 | 0.2932 | 1.7843 | 90.56% |
| **t+3h** | **XGBoost Causal** | **0.6375** | **0.8962** | **0.5399** | 1.5657 | 90.92% |
| **t+3h** | LSTM Causal (10 epochs) | 0.8971 | 1.1573 | 0.2328 | 2.0065 | 91.86% |
| **t+6h** | Persistence Baseline | 1.3516 | 1.7749 | -0.8066 | 3.1000 | 91.14% |
| **t+6h** | Ridge Autoregressive | 0.9560 | 1.1667 | 0.2194 | 2.0268 | 93.52% |
| **t+6h** | **XGBoost Causal** | **0.7892** | **1.0468** | **0.3716** | 1.8719 | 92.22% |
| **t+6h** | LSTM Causal (10 epochs) | 1.0081 | 1.3179 | 0.0040 | 2.1153 | 88.47% |

**Scientific Conclusion**: Forecast skill degrades sharply from `t+1h` (`R² = 0.8177`) to `t+6h` (`R² = 0.3716`) because single-station sensor lags cannot observe synoptic meteorological forcing (wind advection, boundary-layer mixing). A 6-hour single-station forecast is therefore explicitly flagged as limited-skill rather than highly reliable.

## 2. EuroSAT Controlled Benchmark Audit

- Phase 2 EuroSAT runs (`XGBoost`, `PlanetaryCNN` trained on 4,000 samples; `ResNet-18` trained on 3,000 samples) did not log `eval_sample_hash`. The Unified Benchmark Center (`/api/v3/benchmarks/compare`) explicitly flags these as **uncontrolled comparisons** (`is_controlled_benchmark: false`).
