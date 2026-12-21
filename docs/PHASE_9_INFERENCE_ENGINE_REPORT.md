# ASTRASCOPE AI — Phase 9 Inference Engine Report

`run_automated_inference()` validates dataset/checkpoint presence, verifies checkpoint SHA-256 on disk, runs inference, and persists `ModelInferenceRecord`:
1. **Atmospheric (`XGBoost Causal t+1h`)**: Verified `atmospheric_xgb_causal_h1_42.json` on 24 held-out test records (`uci-air-quality-causal/test.csv`), persisting prediction + conformal uncertainty and automatically triggering candidate `ScientificEventRecord` alerts when thresholds are exceeded.
2. **Planetary (`SimpleVisionCNN`)**: Verified `planetary-landcover-cnn_42.pt` (`8a26af38ba72...`) on 8 held-out `eurosat-rgb` test patches (`196.64 ms`), noting explicitly that softmax confidence is uncalibrated on non-georeferenced patches.
3. **Cosmic Gating**: `POST /api/v9/inference/run` with `domain="cosmic"` returns HTTP `400` until `Galaxy10_DECals.h5` is acquired and trained.
