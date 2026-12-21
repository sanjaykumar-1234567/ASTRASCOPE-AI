# ASTRASCOPE AI — Phase 3 API Documentation (`/api/v3` & `/ws/telemetry`)

All Phase 1 (`/api/v1/*`) and Phase 2 (`/api/v2/*`) endpoints are preserved unchanged.

## Phase 3 Endpoints (`/api/v3`)

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v3/cosmic/galaxy10/status` | Inspects `Galaxy10_DECals.h5` presence, file size, SHA-256, and HDF5 validity. |
| `GET` | `/api/v3/planetary/geospatial/rasters` | Lists ingested GeoTIFF rasters with CRS, bounds, bands, NoData, and preview URI. |
| `POST` | `/api/v3/planetary/geospatial/inspect?filepath=...` | Inspects a GeoTIFF file's CRS, bounds, resolution, and NoData statistics. |
| `GET` | `/api/v3/planetary/segmentation/status` | Verifies pixel-level ground-truth mask availability before U-Net training. |
| `POST` | `/api/v3/planetary/change-detection` | Runs bi-temporal change detection on two aligned GeoTIFFs (validates CRS, dimensions, overlap). |
| `GET` | `/api/v3/atmospheric/reliability/benchmark?horizon=1\|3\|6` | Runs/returns strictly causal benchmark (Persistence, Ridge, XGBoost, LSTM) with 90% conformal PI. |
| `GET` | `/api/v3/benchmarks/compare?domain=...` | Returns unified benchmark table with `is_controlled_benchmark` & `comparability_warnings`. |
| `GET` | `/api/v3/benchmarks/verify-checkpoint/{run_key}` | Verifies checkpoint file existence and SHA-256 integrity against recorded experiment metadata. |
| `GET` | `/api/v3/telemetry/history` | Returns connected WebSocket count and recent deduplicated telemetry events. |
| `POST` | `/api/v3/telemetry/replay` | Streams stored historical UCI Air Quality rows over `/ws/telemetry` with `provenance: "historical_replay"`. |

## WebSocket (`/ws/telemetry`)

- Emits structured JSON events with `event_id`, `timestamp`, `domain`, `event_type`, `source`, `provenance` (`real | historical_replay | model_generated | synthetic_demo`), and `payload`.
- Supports `"ping"` (backward-compatible echo) and JSON commands `{"action": "start_replay", "limit": 12}` or `{"action": "history"}`.
