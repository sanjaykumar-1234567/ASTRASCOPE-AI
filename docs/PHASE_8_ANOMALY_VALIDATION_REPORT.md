# ASTRASCOPE AI — Phase 8 Anomaly Validation Report

Evaluated `IsolationForest` threshold sensitivity on `uci-air-quality-causal/test.csv` (`1,400` samples, `44` positive spikes defined as `CO(GT) >= 5.4 mg/m³`, the 95th percentile of `train.csv`):

| Contamination | Precision | Recall | F1 | PR-AUC | FPR | Latency |
|---|---|---|---|---|---|---|
| `0.02` | `0.3256` | `0.6364` | `0.4308` | `0.6241` | `0.0428` | `224.73 ms` |
| `0.05` | `0.1394` | `0.9091` | `0.2417` | `0.6241` | `0.1822` | `176.87 ms` |
| `0.10` | `0.0808` | `0.9545` | `0.1489` | `0.6241` | `0.3525` | `179.62 ms` |

Higher contamination increases spike recall (`0.6364 -> 0.9545`) at the cost of higher false-positive rate (`0.0428 -> 0.3525`).
