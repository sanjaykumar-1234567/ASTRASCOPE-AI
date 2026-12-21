"""Phase 8 Tracks D, E, G: Rolling-Origin, Multi-Seed, Perturbation Robustness & Labeled Anomaly Validation."""
import time
from typing import Any, Dict, List
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.linear_model import Ridge
from sklearn.metrics import (
    average_precision_score,
    f1_score,
    mean_absolute_error,
    mean_squared_error,
    precision_score,
    r2_score,
    recall_score,
)
from sklearn.preprocessing import StandardScaler
import xgboost as xgb

from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR, PROJECT_ROOT

_PHASE8_CACHE: Dict[str, Any] = {}


def run_rolling_origin_evaluation() -> Dict[str, Any]:
    """Evaluate Ridge and XGBoost across 3 strictly chronological expanding windows on UCI Air Quality."""
    if "rolling" in _PHASE8_CACHE:
        return _PHASE8_CACHE["rolling"]

    base = DATA_PROCESSED_DIR / "uci-air-quality-causal"
    if not (base / "train.csv").exists() or not (base / "val.csv").exists() or not (base / "test.csv").exists():
        return {"status": "unavailable"}

    df = pd.concat(
        [pd.read_csv(base / "train.csv"), pd.read_csv(base / "val.csv"), pd.read_csv(base / "test.csv")],
        ignore_index=True,
    )
    df["y_target"] = df["CO(GT)"].shift(-1)
    feat_cols = [
        c for c in df.columns
        if c not in {"timestamp", "CO(GT)", "y_target", "target_h1", "target_h3", "target_h6"}
        and not c.startswith("target_")
        and pd.api.types.is_numeric_dtype(df[c])
    ]
    df = df.dropna(subset=["y_target"] + feat_cols).reset_index(drop=True)

    n = len(df)
    cutoffs = [(0.50, 0.65), (0.65, 0.80), (0.80, 1.00)]
    windows: List[Dict[str, Any]] = []

    for idx, (tr_frac, te_frac) in enumerate(cutoffs, start=1):
        tr_end = int(n * tr_frac)
        te_end = int(n * te_frac)
        tr_df = df.iloc[:tr_end]
        te_df = df.iloc[tr_end:te_end]

        scaler = StandardScaler().fit(tr_df[feat_cols])
        X_tr = scaler.transform(tr_df[feat_cols])
        y_tr = tr_df["y_target"].to_numpy()
        X_te = scaler.transform(te_df[feat_cols])
        y_te = te_df["y_target"].to_numpy()

        ridge = Ridge(alpha=1.0).fit(X_tr, y_tr)
        r_pred = ridge.predict(X_te)

        xgbr = xgb.XGBRegressor(n_estimators=120, max_depth=4, learning_rate=0.06, random_state=42, n_jobs=2)
        xgbr.fit(X_tr, y_tr)
        x_pred = xgbr.predict(X_te)

        windows.append({
            "window": f"Split {idx} ({int(tr_frac*100)}%/{int(te_frac*100)}%)",
            "train_count": len(tr_df),
            "test_count": len(te_df),
            "ridge_mae": round(float(mean_absolute_error(y_te, r_pred)), 4),
            "ridge_r2": round(float(r2_score(y_te, r_pred)), 4),
            "xgb_mae": round(float(mean_absolute_error(y_te, x_pred)), 4),
            "xgb_rmse": round(float(np.sqrt(mean_squared_error(y_te, x_pred))), 4),
            "xgb_r2": round(float(r2_score(y_te, x_pred)), 4),
        })

    res = {
        "status": "completed",
        "provenance": "HISTORICAL DATA (UCI Air Quality Chronological Rolling-Origin)",
        "windows": windows,
    }
    _PHASE8_CACHE["rolling"] = res
    return res


def run_perturbation_robustness_and_autocorr() -> Dict[str, Any]:
    """Measure Gaussian noise perturbation robustness & residual lag-1..6 autocorrelation on saved XGBoost."""
    if "robustness" in _PHASE8_CACHE:
        return _PHASE8_CACHE["robustness"]

    ckpt = PROJECT_ROOT / "models" / "atmospheric" / "atmospheric_xgb_causal_h1_42.json"
    test_csv = DATA_PROCESSED_DIR / "uci-air-quality-causal" / "test.csv"
    if not ckpt.exists() or not test_csv.exists():
        return {"status": "unavailable"}

    booster = xgb.XGBRegressor()
    booster.load_model(str(ckpt))
    df = pd.read_csv(test_csv)
    df["y_target"] = df["CO(GT)"].shift(-1)
    feat_cols = list(booster.feature_names_in_) if hasattr(booster, "feature_names_in_") else [
        c for c in df.columns if c not in {"timestamp", "CO(GT)", "y_target"} and pd.api.types.is_numeric_dtype(df[c])
    ]
    df = df.dropna(subset=["y_target"] + feat_cols).reset_index(drop=True)
    X_te = df[feat_cols].copy()
    y_te = df["y_target"].to_numpy()

    base_pred = booster.predict(X_te)
    base_mae = float(mean_absolute_error(y_te, base_pred))
    residuals = pd.Series(y_te - base_pred)

    autocorr = [
        {"lag": lag, "autocorrelation": round(float(residuals.autocorr(lag=lag)), 4)}
        for lag in range(1, 7)
    ]

    rng = np.random.default_rng(42)
    stds = X_te.std().replace(0, 1.0)
    perturbations = []
    for sigma in [0.0, 0.05, 0.10, 0.20]:
        if sigma == 0.0:
            p_mae = base_mae
        else:
            noise = rng.normal(0.0, sigma, size=X_te.shape) * stds.to_numpy()
            X_noisy = pd.DataFrame(X_te.to_numpy() + noise, columns=feat_cols)
            p_mae = float(mean_absolute_error(y_te, booster.predict(X_noisy)))
        perturbations.append({
            "noise_sigma": sigma,
            "mae": round(p_mae, 4),
            "degradation_pct": round(((p_mae - base_mae) / max(1e-6, base_mae)) * 100.0, 2),
        })

    res = {
        "status": "completed",
        "model": "XGBoost Causal t+1h",
        "eval_samples": len(y_te),
        "baseline_mae": round(base_mae, 4),
        "residual_autocorrelation": autocorr,
        "gaussian_perturbation": perturbations,
    }
    _PHASE8_CACHE["robustness"] = res
    return res


def run_labeled_spike_anomaly_validation() -> Dict[str, Any]:
    """Validate IsolationForest threshold sensitivity against extreme CO(GT) >= 95th-pct spikes."""
    if "anom_val" in _PHASE8_CACHE:
        return _PHASE8_CACHE["anom_val"]

    base = DATA_PROCESSED_DIR / "uci-air-quality-causal"
    if not (base / "train.csv").exists() or not (base / "test.csv").exists():
        return {"status": "unavailable"}

    tr = pd.read_csv(base / "train.csv")
    te = pd.read_csv(base / "test.csv")
    num_cols = [c for c in ["CO(GT)", "C6H6(GT)", "NOx(GT)", "NO2(GT)", "T", "RH"] if c in tr.columns]
    X_tr = tr[num_cols].dropna().to_numpy(dtype=np.float32)
    te_clean = te[num_cols].dropna().reset_index(drop=True)
    X_te = te_clean.to_numpy(dtype=np.float32)

    spike_thresh = float(np.quantile(X_tr[:, 0], 0.95))
    y_true_spike = (X_te[:, 0] >= spike_thresh).astype(int)

    scaler = StandardScaler().fit(X_tr)
    X_tr_s = scaler.transform(X_tr)
    X_te_s = scaler.transform(X_te)

    sweep = []
    for cont in [0.02, 0.05, 0.10]:
        t0 = time.perf_counter()
        iso = IsolationForest(contamination=cont, random_state=42).fit(X_tr_s)
        scores = -iso.score_samples(X_te_s)
        y_pred = (iso.predict(X_te_s) == -1).astype(int)
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        fp = int(np.sum((y_pred == 1) & (y_true_spike == 0)))
        tn = int(np.sum((y_pred == 0) & (y_true_spike == 0)))
        sweep.append({
            "contamination": cont,
            "precision": round(float(precision_score(y_true_spike, y_pred, zero_division=0)), 4),
            "recall": round(float(recall_score(y_true_spike, y_pred, zero_division=0)), 4),
            "f1": round(float(f1_score(y_true_spike, y_pred, zero_division=0)), 4),
            "pr_auc": round(float(average_precision_score(y_true_spike, scores)), 4),
            "fpr": round(fp / max(1, fp + tn), 4),
            "latency_ms": latency_ms,
        })

    res = {
        "status": "completed",
        "ground_truth_definition": f"CO(GT) >= 95th percentile of train.csv ({round(spike_thresh, 3)} mg/m³)",
        "test_samples": len(y_true_spike),
        "positive_spikes": int(y_true_spike.sum()),
        "threshold_sweep": sweep,
    }
    _PHASE8_CACHE["anom_val"] = res
    return res
