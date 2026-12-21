# ASTRASCOPE AI — Phase 7 Architecture

Phase 7 extends the Phase 1–6 platform with six interconnected ML/DL research tracks:
1. **Geospatial Deep Learning (`backend/app/intelligence/planetary/phase7_geospatial_dl.py`)**: `PlanetaryPatchTransformer` (ViT-3L-4H) + `PlanetaryUNet` + `ResNetSegmentationEncoder`, paired with `GeospatialDeepLearningView.tsx`.
2. **Cosmic Deep Learning (`backend/app/intelligence/cosmic/phase7_cosmic_dl.py`)**: `CosmicViTBaseline` + `CosmicConvAutoencoder` + live SDSS DR18 `PCA` + `IsolationForest`, paired with `CosmicDeepLearningView.tsx` (preserving `DeepSpaceObservatory3D.tsx`).
3. **Atmospheric AI Research (`backend/app/intelligence/atmospheric/phase7_atmo_dl.py`)**: `AtmosphericTCN` + `AtmosphericTransformer` trained on strictly causal `uci-air-quality-causal` splits with split-conformal 90% prediction intervals, paired with `AtmosphericResearchView.tsx`.
4. **Scientific Anomaly Intelligence (`backend/app/intelligence/anomalies/phase7_anomaly_engine.py`)**: Cross-domain `IsolationForest`, `LocalOutlierFactor`, `OneClassSVM`, and PyTorch `DenseAutoencoder`, paired with `AnomalyIntelligenceView.tsx`.
5. **Unified Explainable AI (`backend/app/intelligence/explainability/phase7_xai.py`)**: Permutation Feature Importance, Mean-Imputation Feature Ablation, Split-Conformal Calibration, Grad-CAM, and PCA embeddings, integrated into `ExplainableAIView.tsx`.
6. **Model Research Workbench (`backend/app/services/phase7_workbench.py`)**: SQLAlchemy `ResearchTrainingJob` & `ModelPromotionRecord`, concurrency-locked background training, SHA-256 verification, and controlled comparison warnings, paired with `ModelWorkbenchView.tsx`.
