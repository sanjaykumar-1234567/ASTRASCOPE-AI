# ASTRASCOPE AI — Phase 10 Cross-Domain Spatiotemporal Evidence Fusion Report

- **Implementation**: `backend/app/intelligence/cross_domain/phase10_fusion.py`, integrated into `build_cross_domain_knowledge_graph()` (`GET /api/v4/cross-domain/graph`) and `CrossDomainView.tsx`.
- **Methodology**: Evaluates Pearson `r`, Spearman `ρ`, lagged cross-correlation (lags `0..6h`), 200x seeded permutation p-values, and Bonferroni multiple-testing correction on held-out `uci-air-quality-causal/test.csv` (`CO(GT)`, `NO2(GT)`, `NOx(GT)`, `T`, `RH`).
- **Non-Spatial Separation**: Cosmic Galaxy10 SDSS observations use celestial coordinates and are explicitly excluded from terrestrial spatial joins.
- **Causal Disclaimer**: All edges are labeled `statistical_association` with `"Correlation does not establish causation"`.
