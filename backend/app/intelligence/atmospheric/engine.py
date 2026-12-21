import json
import time
from pathlib import Path
from typing import Any, Dict, List, Optional
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset
import xgboost as xgb

from app.intelligence.common.metrics import eval_regression_metrics, standardize_splits

from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR, PROJECT_ROOT
from app.intelligence.datasets.pipelines import get_manifest, process_uci_air_quality

MODELS_ATMOSPHERIC_DIR = PROJECT_ROOT / "models" / "atmospheric"


class AtmosphericLSTM(nn.Module):
    """2-layer LSTM regressor for environmental time-series forecasting."""

    def __init__(self, input_size: int, hidden_size: int = 48, num_layers: int = 2, dropout: float = 0.15):
        super().__init__()
        self.lstm = nn.LSTM(
            input_size=input_size,
            hidden_size=hidden_size,
            num_layers=num_layers,
            batch_first=True,
            dropout=dropout if num_layers > 1 else 0.0,
        )
        self.head = nn.Sequential(
            nn.Linear(hidden_size, 24),
            nn.ReLU(),
            nn.Linear(24, 1),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        out, _ = self.lstm(x)
        return self.head(out[:, -1, :]).squeeze(-1)


def _ensure_processed_atmospheric() -> Dict[str, Any]:
    manifest = get_manifest("uci-air-quality")
    proc_dir = DATA_PROCESSED_DIR / "uci-air-quality"
    if manifest is None or not (proc_dir / "train.csv").exists():
        manifest = process_uci_air_quality()
    return manifest


def _eval_regression(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
    return eval_regression_metrics(y_true, y_pred)


def train_atmospheric_xgboost(
    n_estimators: int = 180,
    max_depth: int = 5,
    learning_rate: float = 0.05,
    seed: int = 42,
) -> Dict[str, Any]:
    manifest = _ensure_processed_atmospheric()
    if manifest.get("status") == "blocked_not_downloaded":
        return {"status": "blocked", "reason": manifest}

    proc_dir = DATA_PROCESSED_DIR / "uci-air-quality"
    train_df = pd.read_csv(proc_dir / "train.csv")
    val_df = pd.read_csv(proc_dir / "val.csv")
    test_df = pd.read_csv(proc_dir / "test.csv")

    feature_cols: List[str] = manifest["features"]
    X_train, y_train_1h = train_df[feature_cols].values, train_df["target_t_plus_1h"].values
    X_val, y_val_1h = val_df[feature_cols].values, val_df["target_t_plus_1h"].values
    X_test, y_test_1h = test_df[feature_cols].values, test_df["target_t_plus_1h"].values
    y_train_6h, y_test_6h = train_df["target_t_plus_6h"].values, test_df["target_t_plus_6h"].values

    t0 = time.perf_counter()
    dtrain_1h = xgb.DMatrix(X_train, label=y_train_1h, feature_names=feature_cols)
    dval_1h = xgb.DMatrix(X_val, label=y_val_1h, feature_names=feature_cols)
    dtest = xgb.DMatrix(X_test, feature_names=feature_cols)
    dtrain_6h = xgb.DMatrix(X_train, label=y_train_6h, feature_names=feature_cols)

    xgb_params = {
        "objective": "reg:squarederror",
        "max_depth": max_depth,
        "eta": learning_rate,
        "subsample": 0.85,
        "colsample_bytree": 0.85,
        "seed": seed,
        "nthread": 2,
    }
    model_1h = xgb.train(
        xgb_params,
        dtrain_1h,
        num_boost_round=n_estimators,
        evals=[(dval_1h, "val")],
        verbose_eval=False,
    )
    model_6h = xgb.train(
        xgb_params,
        dtrain_6h,
        num_boost_round=n_estimators,
        verbose_eval=False,
    )
    duration = time.perf_counter() - t0

    pred_val_1h = model_1h.predict(dval_1h)
    pred_test_1h = model_1h.predict(dtest)
    pred_test_6h = model_6h.predict(dtest)

    val_metrics = _eval_regression(y_val_1h, pred_val_1h)
    test_metrics_1h = _eval_regression(y_test_1h, pred_test_1h)
    test_metrics_6h = _eval_regression(y_test_6h, pred_test_6h)

    raw_scores = model_1h.get_score(importance_type="gain")
    total_gain = sum(raw_scores.values()) or 1.0
    importances = dict(
        sorted(
            ((k, round(float(v) / total_gain, 4)) for k, v in raw_scores.items()),
            key=lambda kv: kv[1],
            reverse=True,
        )[:12]
    )

    MODELS_ATMOSPHERIC_DIR.mkdir(parents=True, exist_ok=True)
    ckpt_path = MODELS_ATMOSPHERIC_DIR / f"atmospheric_xgb_{seed}.json"
    model_1h.save_model(ckpt_path)

    # Sample up to 120 test points for actual-vs-predicted & residual charts
    step = max(1, len(y_test_1h) // 120)
    series_sample = [
        {
            "timestamp": str(test_df["timestamp"].iloc[i]),
            "actual": round(float(y_test_1h[i]), 3),
            "predicted": round(float(pred_test_1h[i]), 3),
            "residual": round(float(y_test_1h[i] - pred_test_1h[i]), 3),
        }
        for i in range(0, len(y_test_1h), step)
    ]

    return {
        "status": "completed",
        "domain": "atmospheric",
        "model_slug": "atmospheric-aqi-xgb",
        "architecture": "XGBRegressor",
        "dataset_slug": "uci-air-quality",
        "dataset_version": manifest["version"],
        "hyperparameters": {
            "n_estimators": n_estimators,
            "max_depth": max_depth,
            "learning_rate": learning_rate,
            "target": manifest["target_column"],
        },
        "duration_seconds": duration,
        "metrics": {
            **test_metrics_1h,
            "val_mae": val_metrics["mae"],
            "val_rmse": val_metrics["rmse"],
            "val_r2": val_metrics["r2"],
            "horizon_comparison": {
                "1h": test_metrics_1h,
                "6h": test_metrics_6h,
            },
        },
        "checkpoint_path": str(ckpt_path),
        "reproducibility": {"seed": seed, "split_strategy": manifest["split_strategy"]},
        "artifacts": {
            "feature_importance": importances,
            "actual_vs_predicted": series_sample,
        },
        "notes": "Trained on chronological UCI Air Quality splits. Local station pollutant forecasting, not global climate prediction.",
    }


def _build_sequences(X: np.ndarray, y: np.ndarray, seq_len: int = 12):
    xs, ys = [], []
    for i in range(seq_len, len(X)):
        xs.append(X[i - seq_len : i])
        ys.append(y[i])
    return np.array(xs, dtype=np.float32), np.array(ys, dtype=np.float32)


def train_atmospheric_lstm(
    epochs: int = 12,
    seq_len: int = 12,
    hidden_size: int = 48,
    lr: float = 1e-3,
    batch_size: int = 64,
    seed: int = 42,
) -> Dict[str, Any]:
    manifest = _ensure_processed_atmospheric()
    if manifest.get("status") == "blocked_not_downloaded":
        return {"status": "blocked", "reason": manifest}

    torch.manual_seed(seed)
    np.random.seed(seed)

    proc_dir = DATA_PROCESSED_DIR / "uci-air-quality"
    train_df = pd.read_csv(proc_dir / "train.csv")
    val_df = pd.read_csv(proc_dir / "val.csv")
    test_df = pd.read_csv(proc_dir / "test.csv")

    feature_cols: List[str] = manifest["features"]
    X_train_sc, X_val_sc, X_test_sc, scaler_mean, scaler_scale = standardize_splits(
        train_df[feature_cols].values,
        val_df[feature_cols].values,
        test_df[feature_cols].values,
    )

    X_tr_seq, y_tr_seq = _build_sequences(X_train_sc, train_df["target_t_plus_1h"].values, seq_len)
    X_va_seq, y_va_seq = _build_sequences(X_val_sc, val_df["target_t_plus_1h"].values, seq_len)
    X_te_seq, y_te_seq = _build_sequences(X_test_sc, test_df["target_t_plus_1h"].values, seq_len)

    train_loader = DataLoader(TensorDataset(torch.from_numpy(X_tr_seq), torch.from_numpy(y_tr_seq)), batch_size=batch_size, shuffle=False)
    model = AtmosphericLSTM(input_size=len(feature_cols), hidden_size=hidden_size)
    optimizer = torch.optim.Adam(model.parameters(), lr=lr)
    criterion = nn.MSELoss()

    train_losses: List[float] = []
    val_losses: List[float] = []

    t0 = time.perf_counter()
    for _ in range(epochs):
        model.train()
        ep_loss = 0.0
        for xb, yb in train_loader:
            optimizer.zero_grad()
            pred = model(xb)
            loss = criterion(pred, yb)
            loss.backward()
            optimizer.step()
            ep_loss += float(loss.item()) * len(xb)
        train_losses.append(round(ep_loss / max(1, len(X_tr_seq)), 4))

        model.eval()
        with torch.no_grad():
            v_pred = model(torch.from_numpy(X_va_seq))
            v_loss = float(criterion(v_pred, torch.from_numpy(y_va_seq)).item())
            val_losses.append(round(v_loss, 4))
    duration = time.perf_counter() - t0

    model.eval()
    with torch.no_grad():
        pred_test = model(torch.from_numpy(X_te_seq)).numpy()
        pred_val = model(torch.from_numpy(X_va_seq)).numpy()

    val_metrics = _eval_regression(y_va_seq, pred_val)
    test_metrics = _eval_regression(y_te_seq, pred_test)

    MODELS_ATMOSPHERIC_DIR.mkdir(parents=True, exist_ok=True)
    ckpt_path = MODELS_ATMOSPHERIC_DIR / f"atmospheric_lstm_{seed}.pt"
    torch.save(
        {
            "state_dict": model.state_dict(),
            "feature_cols": feature_cols,
            "seq_len": seq_len,
            "hidden_size": hidden_size,
            "scaler_mean": scaler_mean.tolist(),
            "scaler_scale": scaler_scale.tolist(),
        },
        ckpt_path,
    )

    step = max(1, len(y_te_seq) // 120)
    series_sample = [
        {
            "timestamp": str(test_df["timestamp"].iloc[i + seq_len]),
            "actual": round(float(y_te_seq[i]), 3),
            "predicted": round(float(pred_test[i]), 3),
            "residual": round(float(y_te_seq[i] - pred_test[i]), 3),
        }
        for i in range(0, len(y_te_seq), step)
    ]

    return {
        "status": "completed",
        "domain": "atmospheric",
        "model_slug": "atmospheric-aqi-lstm",
        "architecture": "PyTorch 2-Layer LSTM",
        "dataset_slug": "uci-air-quality",
        "dataset_version": manifest["version"],
        "hyperparameters": {
            "epochs": epochs,
            "seq_len": seq_len,
            "hidden_size": hidden_size,
            "lr": lr,
            "batch_size": batch_size,
        },
        "duration_seconds": duration,
        "metrics": {
            **test_metrics,
            "val_mae": val_metrics["mae"],
            "val_rmse": val_metrics["rmse"],
            "val_r2": val_metrics["r2"],
        },
        "checkpoint_path": str(ckpt_path),
        "reproducibility": {"seed": seed, "split_strategy": manifest["split_strategy"]},
        "artifacts": {
            "loss_curve": {"train_mse": train_losses, "val_mse": val_losses},
            "actual_vs_predicted": series_sample,
        },
        "notes": "2-layer LSTM trained from scratch on chronological UCI Air Quality splits.",
    }
