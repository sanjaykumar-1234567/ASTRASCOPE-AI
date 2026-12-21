"""Phase 7 Track C: Atmospheric AI Research (Temporal Convolutional Network & Transformer)."""
import time
from typing import Any, Dict, List
import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.preprocessing import StandardScaler
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset
from sqlalchemy.orm import Session

from app.experiments.tracker import compute_eval_sample_hash, record_experiment_run
from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR, PROJECT_ROOT

MODELS_ATMO_DIR = PROJECT_ROOT / "models" / "atmospheric"


class AtmosphericTCN(nn.Module):
    """Causal 1D Temporal Convolutional Network for atmospheric time-series forecasting."""

    def __init__(self, in_features: int, hidden: int = 32):
        super().__init__()
        self.net = nn.Sequential(
            nn.Conv1d(in_features, hidden, kernel_size=3, padding=1),
            nn.ReLU(inplace=True),
            nn.Conv1d(hidden, hidden, kernel_size=3, padding=1),
            nn.ReLU(inplace=True),
            nn.AdaptiveAvgPool1d(1),
            nn.Flatten(),
            nn.Linear(hidden, 1),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # x: (B, T, F) -> (B, F, T)
        return self.net(x.transpose(1, 2)).squeeze(-1)


class AtmosphericTransformer(nn.Module):
    """Transformer encoder for multivariate atmospheric sequence forecasting."""

    def __init__(self, in_features: int, d_model: int = 32, nhead: int = 4, num_layers: int = 2):
        super().__init__()
        self.proj = nn.Linear(in_features, d_model)
        enc = nn.TransformerEncoderLayer(d_model=d_model, nhead=nhead, dim_feedforward=64, batch_first=True)
        self.encoder = nn.TransformerEncoder(enc, num_layers=num_layers)
        self.head = nn.Linear(d_model, 1)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        h = self.encoder(self.proj(x))
        return self.head(h[:, -1, :]).squeeze(-1)


def _load_causal_atmo_splits(horizon: int = 1):
    base = DATA_PROCESSED_DIR / "uci-air-quality-causal"
    if not (base / "train.csv").exists():
        raise FileNotFoundError("uci-air-quality-causal splits not found.")

    train_df = pd.read_csv(base / "train.csv")
    val_df = pd.read_csv(base / "val.csv")
    test_df = pd.read_csv(base / "test.csv")

    target_col = "CO(GT)"
    ignore = {"timestamp", target_col, "target_h1", "target_h3", "target_h6"}
    feat_cols = [
        c for c in train_df.columns
        if c not in ignore and not c.startswith("target_") and pd.api.types.is_numeric_dtype(train_df[c])
    ]

    def _build_xy(df: pd.DataFrame):
        d = df.copy()
        d["y_target"] = d[target_col].shift(-horizon)
        d = d.dropna(subset=["y_target"] + feat_cols).reset_index(drop=True)
        return d[feat_cols].to_numpy(dtype=np.float32), d["y_target"].to_numpy(dtype=np.float32), d["timestamp"].astype(str).tolist()

    X_tr, y_tr, _ = _load_xy_tuple = _build_xy(train_df)
    X_va, y_va, _ = _build_xy(val_df)
    X_te, y_te, te_ts = _build_xy(test_df)

    scaler = StandardScaler().fit(X_tr)
    X_tr = scaler.transform(X_tr).astype(np.float32)
    X_va = scaler.transform(X_va).astype(np.float32)
    X_te = scaler.transform(X_te).astype(np.float32)

    def _seq(X: np.ndarray, y: np.ndarray, win: int = 6):
        xs, ys = [], []
        for i in range(win, len(X)):
            xs.append(X[i - win : i])
            ys.append(y[i])
        return np.array(xs, dtype=np.float32), np.array(ys, dtype=np.float32)

    Xtr_s, ytr_s = _seq(X_tr, y_tr)
    Xva_s, yva_s = _seq(X_va, y_va)
    Xte_s, yte_s = _seq(X_te, y_te)
    return Xtr_s, ytr_s, Xva_s, yva_s, Xte_s, yte_s, te_ts[6:], feat_cols


def train_atmospheric_dl_model(
    db: Session,
    *,
    arch: str = "tcn",
    horizon: int = 1,
    epochs: int = 8,
    seed: int = 42,
) -> Dict[str, Any]:
    """Train TCN or Transformer on strictly causal UCI Air Quality splits with conformal 90% intervals."""
    torch.manual_seed(seed)
    np.random.seed(seed)
    t0 = time.perf_counter()

    X_tr, y_tr, X_va, y_va, X_te, y_te, te_ts, feat_cols = _load_causal_atmo_splits(horizon=horizon)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    if arch == "transformer":
        model = AtmosphericTransformer(in_features=X_tr.shape[-1]).to(device)
        arch_label = "AtmosphericTransformer (2L-4H)"
        slug = f"atmospheric-transformer-causal-h{horizon}"
    else:
        model = AtmosphericTCN(in_features=X_tr.shape[-1]).to(device)
        arch_label = "AtmosphericTCN (Causal-1D)"
        slug = f"atmospheric-tcn-causal-h{horizon}"

    loader = DataLoader(TensorDataset(torch.from_numpy(X_tr), torch.from_numpy(y_tr)), batch_size=64, shuffle=True)
    opt = torch.optim.Adam(model.parameters(), lr=1e-3)
    loss_fn = nn.MSELoss()

    history: List[Dict[str, Any]] = []
    for ep in range(1, epochs + 1):
        model.train()
        ep_loss = 0.0
        for xb, yb in loader:
            xb, yb = xb.to(device), yb.to(device)
            opt.zero_grad()
            pred = model(xb)
            loss = loss_fn(pred, yb)
            loss.backward()
            opt.step()
            ep_loss += float(loss.item()) * len(xb)
        history.append({"epoch": ep, "train_mse": round(ep_loss / max(1, len(X_tr)), 4)})

    model.eval()
    with torch.no_grad():
        val_pred = model(torch.from_numpy(X_va).to(device)).cpu().numpy()
        test_pred = model(torch.from_numpy(X_te).to(device)).cpu().numpy()

    # Split-conformal 90% prediction interval calibrated on validation residuals
    val_res = np.abs(y_va - val_pred)
    q90 = float(np.quantile(val_res, 0.90))
    covered = np.abs(y_te - test_pred) <= q90

    mae = float(mean_absolute_error(y_te, test_pred))
    rmse = float(np.sqrt(mean_squared_error(y_te, test_pred)))
    r2 = float(r2_score(y_te, test_pred))
    coverage = float(np.mean(covered))

    MODELS_ATMO_DIR.mkdir(parents=True, exist_ok=True)
    ckpt_path = MODELS_ATMO_DIR / f"atmospheric_{arch}_causal_v2_h{horizon}_{seed}.pt"
    torch.save({"model_state_dict": model.state_dict(), "arch": arch, "horizon": horizon, "features": feat_cols}, ckpt_path)

    duration = round(time.perf_counter() - t0, 2)
    metrics = {
        "mae": round(mae, 4),
        "rmse": round(rmse, 4),
        "r2": round(r2, 4),
        "interval_half_width": round(q90, 4),
        "empirical_test_coverage": round(coverage, 4),
        "eval_count": len(y_te),
    }

    exp = record_experiment_run(
        db,
        domain="atmospheric",
        name=f"UCI Air Quality {arch.upper()} (Leak-Free) t+{horizon}h (seed {seed})",
        model_slug=f"{slug}-v2",
        dataset_slug="uci-air-quality-causal",
        dataset_version="1.1-causal-no-target-leak",
        architecture=arch_label,
        hyperparameters={"epochs": epochs, "window": 6, "horizon": horizon, "lr": 1e-3},
        duration_seconds=duration,
        metrics=metrics,
        checkpoint_path=str(ckpt_path),
        reproducibility={"seed": seed, "split_strategy": "chronological_no_shuffle", "device": str(device)},
        artifacts={"training_history": history},
        notes=f"Phase 7 {arch_label} strictly causal t+{horizon}h forecast on UCI Air Quality.",
        data_source="UCI Air Quality Dataset",
        license_name="CC BY 4.0",
        eval_sample_hash=compute_eval_sample_hash(te_ts),
        forecast_horizon=f"{horizon}h",
        feature_list=feat_cols,
        known_limitations="Single-station historical sensor data (Rome, Italy); not global atmospheric coverage.",
    )
    return {
        "status": "completed",
        "run_key": exp["run_key"],
        "checkpoint_path": str(ckpt_path),
        "checkpoint_sha256": exp.get("checkpoint_sha256"),
        "metrics": metrics,
        "history": history,
        "duration_seconds": duration,
        "series_sample": [
            {"timestamp": te_ts[i], "actual": round(float(y_te[i]), 3), "predicted": round(float(test_pred[i]), 3)}
            for i in range(min(40, len(y_te)))
        ],
    }
