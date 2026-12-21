# ASTRASCOPE AI — Phase 9 Event Detection Report

- `ScientificEventRecord` stores `event_uid`, `domain`, `event_type`, `detection_timestamp`, `observation_period`, coordinates (`latitude`, `longitude` where applicable), `source_dataset`, `detection_method`, `model_version`, `anomaly_score`, `confidence`, `severity`, `evidence_json`, and `review_status`.
- Operational atmospheric inference triggered a candidate `pollution_spike_or_forecast_deviation` event (`uci-air-quality-causal`, Rome coordinates `41.9028, 12.4964`).
- Human review workflow (`acknowledged`, `confirmed`, `false_positive`, `unreviewed`) verified via `POST /api/v9/events/{event_uid}/review` and `OperationalCenterView.tsx`.
