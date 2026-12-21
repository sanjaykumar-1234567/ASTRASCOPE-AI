# ASTRASCOPE AI — Phase 9 API Documentation

Base prefix: `/api/v9` (`backend/app/api/phase9_routes.py`)

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v9/datasets/audit` | Complete dataset readiness & manual acquisition gap report. |
| `GET` | `/api/v9/operations/overview` | Provider schedules, inference counts/history, events, and storage total. |
| `POST` | `/api/v9/schedules/{source_id}/run` | Execute live acquisition for `source_id` and persist provenance. |
| `POST` | `/api/v9/inference/run` | Execute verified-checkpoint inference (`atmospheric`, `planetary`, or gated `cosmic`). |
| `POST` | `/api/v9/events/{event_uid}/review` | Update human review status (`acknowledged`, `confirmed`, `false_positive`, `unreviewed`). |
| `POST` | `/api/v9/agent/investigate` | Run tool-grounded Research Agent investigation with evidence refs. |
| `GET` | `/api/v9/agent/investigations` | List saved Research Agent investigations. |
