"""Phase 10 Innovation 1: Cross-Domain Spatiotemporal Evidence Fusion Engine."""
from typing import Any, Dict, List
import numpy as np
import pandas as pd
from scipy import stats

from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR


def _permutation_pvalue(x: np.ndarray, y: np.ndarray, obs_r: float, n_perm: int = 200, seed: int = 42) -> float:
    rng = np.random.default_rng(seed)
    count = 0
    for _ in range(n_perm):
        perm_y = rng.permutation(y)
        r_perm = float(np.corrcoef(x, perm_y)[0, 1])
        if abs(r_perm) >= abs(obs_r):
            count += 1
    return round((count + 1) / (n_perm + 1), 4)


def run_spatiotemporal_evidence_fusion(max_lag_hours: int = 6) -> Dict[str, Any]:
    """Compute statistically evaluated cross-variable & cross-domain evidence fusion with null-model permutation tests."""
    test_csv = DATA_PROCESSED_DIR / "uci-air-quality-causal" / "test.csv"
    if not test_csv.exists():
        return {"status": "unavailable", "detail": "uci-air-quality-causal/test.csv missing", "relationships": []}

    df = pd.read_csv(test_csv).dropna(subset=["CO(GT)", "NO2(GT)", "NOx(GT)", "T", "RH"]).reset_index(drop=True)
    n = len(df)
    if n < 30:
        return {"status": "insufficient_samples", "sample_count": n, "relationships": []}

    pairs = [
        ("CO(GT)", "NO2(GT)", "atmospheric", "atmospheric", "Same-station hourly co-variation (Rome, 41.9028°N, 12.4964°E)"),
        ("CO(GT)", "T", "atmospheric", "meteorological", "Temperature vs CO(GT) boundary-layer association"),
        ("CO(GT)", "RH", "atmospheric", "meteorological", "Relative humidity vs CO(GT) dispersion association"),
        ("NOx(GT)", "NO2(GT)", "atmospheric", "atmospheric", "Nitrogen oxides photochemical coupling"),
    ]

    relationships: List[Dict[str, Any]] = []
    raw_pvals: List[float] = []

    for col_a, col_b, dom_a, dom_b, desc in pairs:
        x = df[col_a].to_numpy(dtype=np.float64)
        y = df[col_b].to_numpy(dtype=np.float64)
        pearson_r, pearson_p = stats.pearsonr(x, y)
        spearman_rho, spearman_p = stats.spearmanr(x, y)
        perm_p = _permutation_pvalue(x, y, float(pearson_r), n_perm=200, seed=42)

        # Lagged cross-correlation (lag 0..max_lag_hours)
        best_lag = 0
        best_lag_r = float(pearson_r)
        for lag in range(1, max_lag_hours + 1):
            if n - lag >= 20:
                r_lag = float(np.corrcoef(x[lag:], y[:-lag])[0, 1])
                if abs(r_lag) > abs(best_lag_r):
                    best_lag_r = r_lag
                    best_lag = lag

        raw_pvals.append(perm_p)
        relationships.append({
            "relationship_id": f"fusion-{col_a}-{col_b}".replace("(", "").replace(")", ""),
            "source_domains": [dom_a, dom_b],
            "variables": [col_a, col_b],
            "description": desc,
            "time_window": f"{df['timestamp'].iloc[0]} to {df['timestamp'].iloc[-1]}",
            "spatial_context": "Point station (41.9028°N, 12.4964°E, EPSG:4326)",
            "analytical_method": "Pearson + Spearman + Lagged Cross-Correlation + Permutation Null (200x)",
            "pearson_r": round(float(pearson_r), 4),
            "spearman_rho": round(float(spearman_rho), 4),
            "best_lag_hours": best_lag,
            "best_lag_r": round(best_lag_r, 4),
            "p_value_permutation": perm_p,
            "p_value_parametric": float(f"{pearson_p:.2e}"),
            "effect_size_r2": round(float(pearson_r ** 2), 4),
            "sample_count": n,
            "relationship_type": "statistical_association",
            "evidence_quality": "high" if perm_p < 0.01 and abs(pearson_r) >= 0.3 else "moderate",
            "dataset_version": "uci-air-quality-causal:1.0-causal",
            "causal_disclaimer": "Statistical association only — correlation does not establish causation.",
        })

    # Bonferroni multiple-testing correction
    m = len(relationships)
    for idx, rel in enumerate(relationships):
        adj_p = min(1.0, round(raw_pvals[idx] * m, 4))
        rel["adjusted_p_value_bonferroni"] = adj_p
        rel["significant_at_alpha_0_05"] = bool(adj_p < 0.05)

    return {
        "status": "completed",
        "provenance": "HISTORICAL DATA (UCI Air Quality Held-Out Test Split)",
        "non_spatial_note": (
            "Cosmic Galaxy10 SDSS observations use celestial coordinates (non-terrestrial) and are not fused "
            "spatially with Rome atmospheric records to avoid invalid spatial joins."
        ),
        "multiple_testing_correction": f"Bonferroni across {m} hypotheses",
        "relationships": relationships,
    }
