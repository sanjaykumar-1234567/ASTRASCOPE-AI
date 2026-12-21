import time
from pathlib import Path
from typing import Any, Dict, List, Tuple
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset
import xgboost as xgb

from app.experiments.tracker import compute_eval_sample_hash, compute_file_sha256
from app.intelligence.atmospheric.engine import AtmosphericLSTM, MODELS_ATMOSPHERIC_DIR
from app.intelligence.common.metrics import eval_regression_metrics, standardize_splits
from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR, DATA_RAW_DIR, OFFICIAL_DATASETS

UCI_RAW_CSV = DATA_RAW_DIR / "atmospheric" / "uci_air_quality" / "AirQualityUCI.csv"
RELIABILITY_DIR = DATA_PROCESSED_DIR / "uci-air-quality-causal"


def build_strictly_causal_dataset(target_col: str = "CO(GT)") -> Dict[str, Any]:
    """Build strictly causal multi-horizon splits (t+1h, t+3h, t+6h) with zero future leakage."""
    if not UCI_RAW_CSV.exists():
        return {"available": False, "manual_instructions": OFFICIAL_DATASETS["uci-air-quality"].manual_instructions}

    df = pd.read_csv(UCI_RAW_CSV, sep=";", decimal=",")
    df = df.dropna(axis=1, how="all").dropna(axis=0, how="all")
    df["timestamp"] = pd.to_datetime(
        df["Date"].astype(str) + " " + df["Time"].astype(str).str.replace(".", ":", regex=False),
        format="%d/%m/%Y %H:%M:%S",
        errors="coerce",
    )
    df = df.dropna(subset=["timestamp"]).drop_duplicates(subset=["timestamp"]).sort_values("timestamp").reset_index(drop=True)

    sensor_cols = [c for c in df.columns if c not in {"Date", "Time", "timestamp"}]
    for col in sensor_cols:
        df[col] = pd.to_numeric(df[col], errors="coerce").replace(-200.0, np.nan)

    kept_cols = [c for c in sensor_cols if df[c].isna().mean() <= 0.80]
    df = df[["timestamp"] + kept_cols].copy()
    # Causal forward-fill only (past -> present)
    df[kept_cols] = df[kept_cols].ffill()
    df = df.dropna(subset=[target_col] + kept_cols).reset_index(drop=True)

    # Features at forecast origin t (strictly <= t)
    df["hour_sin"] = np.sin(2 * np.pi * df["timestamp"].dt.hour / 24.0)
    df["hour_cos"] = np.cos(2 * np.pi * df["timestamp"].dt.hour / 24.0)
    df["dow_sin"] = np.sin(2 * np.pi * df["timestamp"].dt.day_of_week / 7.0)
    df["dow_cos"] = np.cos(2 * np.pi * df["timestamp"].dt.day_of_week / 7.0)

    for lag in [1, 3, 6, 12, 24]:
        df[f"{target_col}_lag_{lag}h"] = df[target_col].shift(lag)
    # Rolling stats ending at t (inclusive of t, using only past <= t)
    df[f"{target_col}_roll_mean_6h"] = df[target_col].rolling(6).mean()
    df[f"{target_col}_roll_std_6h"] = df[target_col].rolling(6).std()

    # Strictly future targets for horizons 1h, 3h, 6h
    df["target_h1"] = df[target_col].shift(-1)
    df["target_h3"] = df[target_col].shift(-3)
    df["target_h6"] = df[target_col].shift(-6)
    df = df.dropna().reset_index(drop=True)

    n = len(df)
    train_end = int(n * 0.70)
    val_end = int(n * 0.85)

    RELIABILITY_DIR.mkdir(parents=True, exist_ok=True)
    df.iloc[:train_end].to_csv(RELIABILITY_DIR / "train.csv", index=False)
    df.iloc[train_end:val_end].to_csv(RELIABILITY_DIR / "val.csv", index=False)
    df.iloc[val_end:].to_csv(RELIABILITY_DIR / "test.csv", index=False)

    feature_cols = [
        c for c in df.columns
        if c not in {"timestamp", "target_h1", "target_h3", "target_h6"}
    ]
    return {
        "available": True,
        "records": n,
        "splits": {"train": train_end, "val": val_end - train_end, "test": n - val_end},
        "features": feature_cols,
        "target_column": target_col,
        "dataset_checksum": compute_file_sha256(UCI_RAW_CSV),
    }


def _conformal_interval_metrics(
    y_val: np.ndarray, pred_val: np.ndarray, y_test: np.ndarray, pred_test: np.ndarray, alpha: float = 0.10
) -> Dict[str, Any]:
    """Split-conformal 90% prediction interval calibrated strictly on validation residuals."""
    val_abs_err = np.abs(y_val - pred_val)
    q = float(np.quantile(val_abs_err, 1.0 - alpha))
    lower = pred_test - q
    upper = pred_test + q
    coverage = float(np.mean((y_test >= lower) & (y_test <= upper)))
    return {
        "interval_half_width": round(q, 4),
        "target_coverage": round(1.0 - alpha, 2),
        "empirical_test_coverage": round(coverage, 4),
        "lower": lower,
        "upper": upper,
    }


def run_causal_horizon_benchmark(
    horizon: int = 1,
    seed: int = 42,
    lstm_epochs: int = 10,
) -> Dict[str, Any]:
    """Run controlled multi-model benchmark (Persistence, Ridge, XGBoost, LSTM) for a strict future horizon."""
    if horizon not in {1, 3, 6}:
        raise ValueError("horizon must be 1, 3, or 6")

    prep = build_strictly_causal_dataset()
    if not prep.get("available"):
        return {"status": "blocked", "reason": prep}

    train_df = pd.read_csv(RELIABILITY_DIR / "train.csv")
    val_df = pd.read_csv(RELIABILITY_DIR / "val.csv")
    test_df = pd.read_csv(RELIABILITY_DIR / "test.csv")

    feature_cols: List[str] = prep["features"]
    target_key = f"target_h{horizon}"

    # Align sequence offset so Persistence, Ridge, XGBoost, and LSTM evaluate on the EXACT same test timestamps!
    seq_len = 12
    X_train_raw, y_train = train_df[feature_cols].values, train_df[target_key].values
    X_val_raw, y_val = val_df[feature_cols].values, val_df[target_key].values
    X_test_raw, y_test = test_df[feature_cols].values, test_df[target_key].values

    # Common evaluation slice starts at index seq_len in test_df
    eval_timestamps = test_df["timestamp"].iloc[seq_len:].tolist()
    eval_hash = compute_eval_sample_hash(eval_timestamps)
    y_test_eval = y_test[seq_len:]
    y_val_eval = y_val[seq_len:]
    persistence_val = val_df["CO(GT)"].values[seq_len:]
    persistence_test = test_df["CO(GT)"].values[seq_len:]

    X_tr_sc, X_va_sc, X_te_sc, sc_mean, sc_scale = standardize_splits(X_train_raw, X_val_raw, X_test_raw)

    results: List[Dict[str, Any]] = []

    # 1. Persistence Baseline: y_hat(t+h) = y(t)
    t0 = time.perf_counter()
    pers_m = eval_regression_metrics(y_test_eval, persistence_test)
    pers_pi = _conformal_interval_metrics(y_val_eval, persistence_val, y_test_eval, persistence_test)
    results.append({
        "model_slug": f"atmospheric-persistence-h{horizon}",
        "architecture": f"Persistence Baseline (t+{horizon}h)",
        "duration_seconds": round(time.perf_counter() - t0, 4),
        "metrics": {**pers_m, "interval_half_width": pers_pi["interval_half_width"], "empirical_test_coverage": pers_pi["empirical_test_coverage"]},
        "checkpoint_path": "",
        "pred_test": persistence_test,
        "pi": pers_pi,
    })

    # 2. Ridge Linear Baseline (closed-form on train split only)
    t0 = time.perf_counter()
    alpha_ridge = 10.0
    X_tr_b = np.column_stack([np.ones(len(X_tr_sc)), X_tr_sc])
    X_va_b = np.column_stack([np.ones(len(X_va_sc)), X_va_sc])
    X_te_b = np.column_stack([np.ones(len(X_te_sc)), X_te_sc])
    reg_mat = alpha_ridge * np.eye(X_tr_b.shape[1])
    reg_mat[0, 0] = 0.0
    w_ridge = np.linalg.solve(X_tr_b.T @ X_tr_b + reg_mat, X_tr_b.T @ y_train)
    ridge_val = (X_va_b @ w_ridge)[seq_len:]
    ridge_test = (X_te_b @ w_ridge)[seq_len:]
    ridge_m = eval_regression_metrics(y_test_eval, ridge_test)
    ridge_pi = _conformal_interval_metrics(y_val_eval, ridge_val, y_test_eval, ridge_test)
    results.append({
        "model_slug": f"atmospheric-ridge-h{horizon}",
        "architecture": f"Ridge Autoregressive (t+{horizon}h)",
        "duration_seconds": round(time.perf_counter() - t0, 4),
        "metrics": {**ridge_m, "interval_half_width": ridge_pi["interval_half_width"], "empirical_test_coverage": ridge_pi["empirical_test_coverage"]},
        "checkpoint_path": "",
        "pred_test": ridge_test,
        "pi": ridge_pi,
    })

    # 3. XGBoost Regressor
    t0 = time.perf_counter()
    dtrain = xgb.DMatrix(X_train_raw, label=y_train, feature_names=feature_cols)
    dval = xgb.DMatrix(X_val_raw, label=y_val, feature_names=feature_cols)
    dtest = xgb.DMatrix(X_test_raw, feature_names=feature_cols)
    booster = xgb.train(
        {"objective": "reg:squarederror", "max_depth": 5, "eta": 0.05, "subsample": 0.85, "colsample_bytree": 0.85, "seed": seed, "nthread": 2},
        dtrain,
        num_boost_round=180,
        evals=[(dval, "val")],
        verbose_eval=False,
    )
    xgb_val = booster.predict(dval)[seq_len:]
    xgb_test = booster.predict(dtest)[seq_len:]
    xgb_dur = time.perf_counter() - t0
    xgb_m = eval_regression_metrics(y_test_eval, xgb_test)
    xgb_pi = _conformal_interval_metrics(y_val_eval, xgb_val, y_test_eval, xgb_test)
    MODELS_ATMOSPHERIC_DIR.mkdir(parents=True, exist_ok=True)
    xgb_ckpt = MODELS_ATMOSPHERIC_DIR / f"atmospheric_xgb_causal_h{horizon}_{seed}.json"
    booster.save_model(xgb_ckpt)
    raw_scores = booster.get_score(importance_type="gain")
    tot = sum(raw_scores.values()) or 1.0
    xgb_imp = dict(sorted(((k, round(float(v) / tot, 4)) for k, v in raw_scores.items()), key=lambda kv: kv[1], reverse=True)[:10])
    results.append({
        "model_slug": f"atmospheric-xgb-causal-h{horizon}",
        "architecture": f"XGBoost Causal (t+{horizon}h)",
        "duration_seconds": round(xgb_dur, 4),
        "metrics": {**xgb_m, "interval_half_width": xgb_pi["interval_half_width"], "empirical_test_coverage": xgb_pi["empirical_test_coverage"]},
        "checkpoint_path": str(xgb_ckpt),
        "pred_test": xgb_test,
        "pi": xgb_pi,
        "feature_importance": xgb_imp,
    })

    # 4. PyTorch 2-Layer LSTM
    torch.manual_seed(seed)
    np.random.seed(seed)
    def _seq(X, y):
        xs, ys = [], []
        for i in range(seq_len, len(X)):
            xs.append(X[i - seq_len : i])
            ys.append(y[i])
        return np.array(xs, dtype=np.float32), np.array(ys, dtype=np.float32)

    X_tr_seq, y_tr_seq = _seq(X_tr_sc, y_train)
    X_va_seq, y_va_seq = _seq(X_va_sc, y_val)
    X_te_seq, y_te_seq = _seq(X_te_sc, y_test)
    loader = DataLoader(TensorDataset(torch.from_numpy(X_tr_seq), torch.from_numpy(y_tr_seq)), batch_size=64, shuffle=False)
    lstm_model = AtmosphericLSTM(input_size=len(feature_cols), hidden_size=48)
    opt = torch.optim.Adam(lstm_model.parameters(), lr=1e-3)
    loss_fn = nn.MSELoss()
    tr_losses, va_losses = [], []

    t0 = time.perf_counter()
    for _ in range(lstm_epochs):
        lstm_model.train()
        ep_l = 0.0
        for xb, yb in loader:
            opt.zero_grad()
            l = loss_fn(lstm_model(xb), yb)
            l.backward()
            opt.step()
            ep_l += float(l.item()) * len(xb)
        tr_losses.append(round(ep_l / max(1, len(X_tr_seq)), 4))
        lstm_model.eval()
        with torch.no_grad():
            va_losses.append(round(float(loss_fn(lstm_model(torch.from_numpy(X_va_seq)), torch.from_numpy(y_va_seq)).item()), 4))
    lstm_dur = time.perf_counter() - t0

    lstm_model.eval()
    with torch.no_grad():
        lstm_val = lstm_model(torch.from_numpy(X_va_seq)).numpy()
        lstm_test = lstm_model(torch.from_numpy(X_te_seq)).numpy()
    lstm_m = eval_regression_metrics(y_test_eval, lstm_test)
    lstm_pi = _conformal_interval_metrics(y_val_eval, lstm_val, y_test_eval, lstm_test)
    lstm_ckpt = MODELS_ATMOSPHERIC_DIR / f"atmospheric_lstm_causal_h{horizon}_{seed}.pt"
    torch.save({
        "state_dict": lstm_model.state_dict(),
        "feature_cols": feature_cols,
        "seq_len": seq_len,
        "scaler_mean": sc_mean.tolist(),
        "scaler_scale": sc_scale.tolist(),
        "horizon": horizon,
    }, lstm_ckpt)
    results.append({
        "model_slug": f"atmospheric-lstm-causal-h{horizon}",
        "architecture": f"LSTM Causal (t+{horizon}h)",
        "duration_seconds": round(lstm_dur, 4),
        "metrics": {**lstm_m, "interval_half_width": lstm_pi["interval_half_width"], "empirical_test_coverage": lstm_pi["empirical_test_coverage"]},
        "checkpoint_path": str(lstm_ckpt),
        "pred_test": lstm_test,
        "pi": lstm_pi,
        "loss_curve": {"train_mse": tr_losses, "val_mse": va_losses},
    })

    # Build sampled actual-vs-predicted with 90% PI for XGBoost
    step = max(1, len(y_test_eval) // 120)
    series_sample = [
        {
            "timestamp": str(eval_timestamps[i]),
            "actual": round(float(y_test_eval[i]), 3),
            "persistence": round(float(persistence_test[i]), 3),
            "ridge": round(float(ridge_test[i]), 3),
            "xgboost": round(float(xgb_test[i]), 3),
            "lstm": round(float(lstm_test[i]), 3),
            "xgb_lower_90": round(float(xgb_pi["lower"][i]), 3),
            "xgb_upper_90": round(float(xgb_pi["upper"][i]), 3),
            "xgb_residual": round(float(y_test_eval[i] - xgb_test[i]), 3),
        }
        for i in range(0, len(y_test_eval), step)
    ]

    return {
        "status": "completed",
        "horizon": f"{horizon}h",
        "eval_sample_hash": eval_hash,
        "eval_count": len(y_test_eval),
        "dataset_checksum": prep["dataset_checksum"],
        "features": feature_cols,
        "normalization_params": {"scaler_fitted_on": "train_split_only", "num_features": len(feature_cols)},
        "models": results,
        "series_sample": series_sample,
    }
