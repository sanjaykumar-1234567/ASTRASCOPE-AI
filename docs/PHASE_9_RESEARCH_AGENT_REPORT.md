# ASTRASCOPE AI — Phase 9 Research Agent Report

- **Module**: `frontend/src/modules/research-agent/ResearchAgentView.tsx` (`#/research-agent`).
- **Architecture**: Controlled deterministic tool-grounded agent (`run_research_agent_investigation`) requiring no paid external LLM keys.
- **Traceability**: Every finding is tagged with its epistemic category (`Verified Observation`, `Derived Result`, `Model Prediction`, `Hypothesis`) and cites its exact `record_uid`, `run_key`, `inference_uid`, or `event_uid`, persisted in `research_investigation_records`.
