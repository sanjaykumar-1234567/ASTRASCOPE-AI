"""Phase 7 Track E: Unified Explainable AI Research (Permutation Importance, Ablation, Calibration)."""
from typing import Any, Dict, List
import numpy as np
import pandas as pd
from sklearn.inspection import permutation_importance
from sklearn.metrics import mean_absolute_error
import xgboost as xgb

from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR, PROJECT_ROOT
from app.intelligence.explainability.service import build_explainability_summary


def compute_atmospheric_permutation_and_ablation() -> Dict[str, Any]:
    """Compute real permutation importance & feature ablation on held-out UCI test split using saved XGBoost model."""
    ckpt = PROJECT_ROOT / "models" / "atmospheric" / "atmospheric_xgb_causal_h1_42.json"
    test_csv = DATA_PROCESSED_DIR / "uci-air-quality-causal" / "test.csv"
    if not ckpt.exists() or not test_csv.exists():
        return {"status": "unavailable", "detail": "Saved XGBoost causal checkpoint or test split missing."}

    booster = xgb.XGBRegressor()
    booster.load_model(str(ckpt))
    df = pd.read_csv(test_csv)
    df["y_target"] = df["CO(GT)"].shift(-1)
    feat_cols = list(booster.feature_names_in_) if hasattr(booster, "feature_names_in_") else [
        c for c in df.columns if c not in {"timestamp", "CO(GT)", "y_target"} and pd.api.types.is_numeric_dtype(df[c])
    ]
    df = df.dropna(subset=["y_target"] + feat_cols).reset_index(drop=True)
    X_te = df[feat_cols]
    y_te = df["y_target"].to_numpy()

    base_pred = booster.predict(X_te)
    base_mae = float(mean_absolute_error(y_te, base_pred))

    perm = permutation_importance(
        booster, X_te, y_te, n_repeats=5, random_state=42, scoring="neg_mean_absolute_error"
    )
    order = np.argsort(perm.importances_mean)[::-1][:10]
    perm_items = [
        {
            "feature": feat_cols[int(i)],
            "importance_mae_increase": round(float(perm.importances_mean[i]), 4),
            "std": round(float(perm.importances_std[i]), 4),
        }
        for i in order
    ]

    # Feature ablation on top 5 features (mean-imputation ablation)
    ablation_items = []
    for i in order[:5]:
        fname = feat_cols[int(i)]
        X_abl = X_te.copy()
        X_abl[fname] = float(X_te[fname].mean())
        abl_mae = float(mean_absolute_error(y_te, booster.predict(X_abl)))
        ablation_items.append({
            "ablated_feature": fname,
            "baseline_mae": round(base_mae, 4),
            "ablated_mae": round(abl_mae, 4),
            "delta_mae": round(abl_mae - base_mae, 4),
        })

    return {
        "status": "completed",
        "model": "XGBoost Causal t+1h (atmospheric_xgb_causal_h1_42.json)",
        "eval_samples": len(y_te),
        "baseline_mae": round(base_mae, 4),
        "permutation_importance": perm_items,
        "feature_ablation": ablation_items,
    }


def build_phase7_xai_report() -> Dict[str, Any]:
    base = build_explainability_summary()
    perm_ablation = compute_atmospheric_permutation_and_ablation()

    # Build calibration reliability summary from real conformal coverage runs
    uncertainty = base.get("conformal_uncertainty", [])
    calibration_bins = [
        {
            "model": u["architecture"],
            "horizon": u.get("horizon") or "1h",
            "target_coverage": 0.90,
            "empirical_coverage": u["empirical_test_coverage"],
            "calibration_gap": round(abs(0.90 - float(u["empirical_test_coverage"])), 4),
        }
        for u in uncertainty
    ]

    from app.intelligence.explainability.phase10_uncertainty import propagate_atmospheric_uncertainty

    return {
        **base,
        "atmospheric_xai": perm_ablation,
        "calibration_summary": calibration_bins,
        "uncertainty_propagation": propagate_atmospheric_uncertainty(),
        "methods_documented": [
            "Grad-CAM (Planetary CNN / ResNet-18)",
            "Permutation Feature Importance (XGBoost Causal t+1h)",
            "Mean-Imputation Feature Ablation (XGBoost Causal t+1h)",
            "Split-Conformal 90% Prediction Intervals (Empirical Coverage Calibration)",
            "PCA 3D Embedding (EuroSAT RGB Held-Out Test Patches)",
        ],
    }
