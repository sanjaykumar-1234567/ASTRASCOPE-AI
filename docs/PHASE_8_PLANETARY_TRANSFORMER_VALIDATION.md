# ASTRASCOPE AI — Phase 8 Planetary Transformer Validation

Controlled progression of `PlanetaryPatchTransformer (ViT-3L-4H)` on the **identical 300-sample held-out EuroSAT RGB test split** (`eval_sample_hash: 96e2d5590fc78582`, `seed=42`, CPU):

| Run Key | Epochs | Train Samples | Test Samples | Accuracy | Macro F1 | Duration | Checkpoint SHA-256 |
|---|---|---|---|---|---|---|---|
| `planetary-planetary-landcover-vit-20261221T104227Z` | 2 | 800 | 300 | `37.00%` | `0.2771` | `8.99s` | `20f195f6...27805d8` |
| `planetary-planetary-landcover-vit-20261221T112408Z` | 6 | 1600 | 300 | `66.00%` | `0.6558` | `48.2s` | `013abf34...78626f` |

Both runs are preserved independently without overwriting. Increasing training from 800 samples / 2 epochs to 1,600 samples / 6 epochs improved held-out accuracy from `37.00%` to `66.00%` (`+29.00%` pp) on the exact same `eval_sample_hash`.
