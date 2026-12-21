# ASTRASCOPE AI — Phase 7 Geospatial AI Report

- **New Architectures**: `PlanetaryPatchTransformer` (ViT-3L-4H, `embed_dim=96`, `patch_size=8`), `ResNetSegmentationEncoder`.
- **Trained Run (`planetary-planetary-landcover-vit-20261221T104227Z`)**:
  - Dataset: `eurosat-rgb` (`1.0-splits`, 800 train / 300 held-out test, `seed=42`, `eval_sample_hash=96e2d5590fc78582`).
  - Metrics: Accuracy `0.3700` (37.00%), Macro F1 `0.2771`, Macro Precision `0.4046`, Macro Recall `0.3606`, Duration `8.99s` (CPU, 2 epochs).
  - Checkpoint: `models/planetary/planetary-landcover-vit_42.pt` (SHA-256: `20f195f6438b84c82abfc24b158d660040538b65ba9dc0c5cab1b801627805d8`).
- **Segmentation Guard**: `check_segmentation_readiness()` returns `ready: false` (`no_pixel_masks_available`), preventing invalid training without ground-truth pixel masks.
