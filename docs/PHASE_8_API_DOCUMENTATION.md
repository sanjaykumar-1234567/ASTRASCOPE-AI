# ASTRASCOPE AI — Phase 8 API Documentation

Base prefix: `/api/v8` (`backend/app/api/phase8_routes.py`)

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v8/validation/atmospheric` | Multi-seed `1.1-causal-no-target-leak` summary, rolling-origin, robustness, and leakage audit note. |
| `GET` | `/api/v8/validation/anomalies` | Labeled CO(GT) spike threshold sensitivity sweep (`0.02`, `0.05`, `0.10`). |
| `GET` | `/api/v8/validation/planetary-vit` | Controlled 2-epoch vs 6-epoch `PlanetaryPatchTransformer` progression on identical `eval_sample_hash`. |
| `GET` | `/api/v8/publication/experiment/{run_key}` | Full immutable experiment manifest + live SHA-256 verification. |
| `GET` | `/api/v8/publication/export/{run_key}?fmt=json\|csv\|markdown` | Downloadable JSON manifest, CSV metric table, or Markdown research report. |

All `/api/v1/*` through `/api/v7/*` contracts remain preserved.
