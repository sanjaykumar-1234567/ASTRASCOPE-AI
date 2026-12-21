# ASTRASCOPE AI — Phase 10 Scientific Uncertainty Propagation Report

- **Implementation**: `backend/app/intelligence/explainability/phase10_uncertainty.py`, integrated into `build_phase7_xai_report()` (`GET /api/v7/explainability/research`) and `ExplainableAIView.tsx`.
- **Propagated Components**:
  1. Observation & missingness noise floor (`observation_measurement_sigma`).
  2. Calibrated split-conformal 90% half-width (`conformal_predictive_q90 = 1.4381`).
  3. Cross-model ensemble disagreement (`std` across `XGBoost Causal`, leak-free `AtmosphericTCN`, and leak-free `AtmosphericTransformer` on `200` aligned held-out samples).
  4. Root-sum-square (RSS) propagated interval `[ensemble_mean - U, ensemble_mean + U]` achieving `>= 85%` empirical coverage and downstream spike threshold uncertainty (`upper_bound_candidates` vs `lower_bound_high_confidence_spikes`).
