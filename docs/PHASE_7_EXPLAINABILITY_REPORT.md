# ASTRASCOPE AI — Phase 7 Explainability Report

`ExplainableAIView.tsx` was upgraded to consume `GET /api/v7/explainability/research` (`backend/app/intelligence/explainability/phase7_xai.py`), integrating:
1. **Permutation Feature Importance**: Computed with 5 repeats on the held-out `uci-air-quality-causal/test.csv` split using the saved `atmospheric_xgb_causal_h1_42.json` checkpoint.
2. **Mean-Imputation Feature Ablation**: Measures exact MAE increase (`delta_mae`) when ablating each top feature individually.
3. **Split-Conformal Uncertainty & Calibration**: Compares empirical test coverage against the 90% nominal target across Ridge, XGBoost, LSTM, TCN, and Transformer runs.
4. **Grad-CAM & PCA 3D Embeddings**: Preserved from Phase 2–4 for EuroSAT CNN / ResNet-18.
