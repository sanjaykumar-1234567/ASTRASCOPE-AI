# ASTRASCOPE AI — Phase 8 Reproducibility Report

- Every experiment run persists an immutable JSON manifest under `experiments/runs/` and a SQLite `ExperimentRun` row with `dataset_slug`, `dataset_version`, `eval_sample_hash`, `random_seed`, `hyperparameters`, `checkpoint_path`, `checkpoint_sha256`, and `environment` versions.
- All checkpoints are verified live on disk using `compute_file_sha256()`.
- Historical runs (including Phase 7 `1.0-causal`) are never overwritten; corrected experiments receive new version tags (`1.1-causal-no-target-leak`) and distinct checkpoint files.
