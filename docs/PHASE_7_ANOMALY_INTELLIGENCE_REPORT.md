# ASTRASCOPE AI — Phase 7 Anomaly Intelligence Report

`backend/app/intelligence/anomalies/phase7_anomaly_engine.py` evaluates four anomaly detectors on the held-out UCI Air Quality test split (`CO(GT)`, `C6H6(GT)`, `NOx(GT)`, `NO2(GT)`, `T`, `RH`) and `IsolationForest` on held-out EuroSAT RGB test patch features:
- **Classical ML**: `IsolationForest`, `LocalOutlierFactor` (`novelty=True`), `OneClassSVM` (`rbf`).
- **Deep Learning**: PyTorch `DenseAutoencoder` trained on normalized `train.csv` and scored by MSE reconstruction error on `test.csv` (95th-percentile threshold).
- **Dashboard**: `AnomalyIntelligenceView.tsx` provides contamination sensitivity controls (`3%`, `5%`, `10%`), consensus counts across all 4 models, ranked anomaly candidates, and explicit disclaimers that anomalies are statistical candidates rather than confirmed faults.
