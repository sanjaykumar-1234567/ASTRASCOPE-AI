# ASTRASCOPE AI — Phase 7 Model Registry Report

- **Entities**: `ResearchTrainingJob` and `ModelPromotionRecord` added to `backend/app/models/entities.py`.
- **Capabilities (`backend/app/services/phase7_workbench.py`)**:
  - Hardware profile detection (`CPU`, `torch 2.16.0+cpu`, core count).
  - Live SHA-256 verification of every checkpoint path on disk against its logged experiment hash.
  - Concurrency-locked (`_TRAIN_LOCK`) background training queue with duplicate-job prevention.
  - Model lifecycle promotion (`candidate` -> `staging` -> `production` -> `archived`).
  - Controlled comparison guard (`compare_domain_models`) that raises an explicit warning when `eval_sample_hash` or `dataset_version` differ.
