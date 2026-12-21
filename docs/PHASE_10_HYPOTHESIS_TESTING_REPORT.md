# ASTRASCOPE AI — Phase 10 Autonomous Scientific Hypothesis Testing Report

- **Implementation**: `backend/app/services/phase10_hypothesis.py`, integrated into `run_research_agent_investigation()` (`POST /api/v9/agent/investigate`) and `ResearchAgentView.tsx`.
- **Executed Reproducible Hypotheses**:
  1. **`HYP-ATMO-01`**: Spearman rank correlation + 150x bootstrap 95% CI between `NO2(GT)` and `CO(GT)` on held-out `uci-air-quality-causal/test.csv`.
  2. **`HYP-ATMO-02`**: One-sided Mann-Whitney U test comparing `NOx(GT)` during top-decile `CO(GT)` spike hours vs baseline hours (with rank-biserial effect size).
  3. **`HYP-COSMIC-01`**: Spearman correlation between class sample support and per-class recall across the 10 Galaxy10 SDSS morphology classes in `CosmicViTBaseline`.
- **Epistemic Grounding**: Every hypothesis states $H_0$, $H_1$, statistical method, test statistic, p-value, sample count, supporting/contradictory evidence, and limitations without fabricating citations.
