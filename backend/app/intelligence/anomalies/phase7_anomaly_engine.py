"""Phase 7 Track D: Unified Scientific Anomaly Intelligence (Classical ML + PyTorch Autoencoders)."""
from typing import Any, Dict, List
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor
from sklearn.preprocessing import StandardScaler
from sklearn.svm import OneClassSVM
import torch
import torch.nn as nn

from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR
from app.intelligence.planetary.engine import _extract_patch_features


class DenseAutoencoder(nn.Module):
    """Dense autoencoder for tabular sensor/catalog anomaly reconstruction scoring."""

    def __init__(self, in_dim: int, latent_dim: int = 4):
        super().__init__()
        self.encoder = nn.Sequential(nn.Linear(in_dim, 16), nn.ReLU(), nn.Linear(16, latent_dim))
        self.decoder = nn.Sequential(nn.Linear(latent_dim, 16), nn.ReLU(), nn.Linear(16, in_dim))

    def forward(self, x: torch.Tensor):
        z = self.encoder(x)
        return self.decoder(z), z


_ANOMALY_CACHE: Dict[str, Any] = {}


def run_atmospheric_anomaly_benchmark(contamination: float = 0.05) -> Dict[str, Any]:
    """Compare IsolationForest, LOF, One-Class SVM, and PyTorch DenseAutoencoder on real UCI test split."""
    cache_key = f"atmo_{round(contamination, 4)}"
    if cache_key in _ANOMALY_CACHE:
        return _ANOMALY_CACHE[cache_key]
    base = DATA_PROCESSED_DIR / "uci-air-quality-causal"
    if not (base / "train.csv").exists() or not (base / "test.csv").exists():
        return {"status": "unavailable", "detail": "uci-air-quality-causal splits missing"}

    tr = pd.read_csv(base / "train.csv")
    te = pd.read_csv(base / "test.csv")
    num_cols = [c for c in ["CO(GT)", "C6H6(GT)", "NOx(GT)", "NO2(GT)", "T", "RH"] if c in tr.columns]

    X_tr = tr[num_cols].dropna().to_numpy(dtype=np.float32)
    te_clean = te[["timestamp"] + num_cols].dropna().reset_index(drop=True)
    X_te = te_clean[num_cols].to_numpy(dtype=np.float32)

    scaler = StandardScaler().fit(X_tr)
    X_tr_s = scaler.transform(X_tr).astype(np.float32)
    X_te_s = scaler.transform(X_te).astype(np.float32)

    # 1. Isolation Forest
    iso = IsolationForest(contamination=contamination, random_state=42).fit(X_tr_s)
    iso_scores = -iso.score_samples(X_te_s)
    iso_flags = iso.predict(X_te_s) == -1

    # 2. Local Outlier Factor
    lof = LocalOutlierFactor(n_neighbors=20, contamination=contamination, novelty=True).fit(X_tr_s)
    lof_flags = lof.predict(X_te_s) == -1

    # 3. One-Class SVM (fit on 1000-row subsample for speed)
    oc = OneClassSVM(nu=contamination, kernel="rbf").fit(X_tr_s[:1000])
    oc_flags = oc.predict(X_te_s) == -1

    # 4. PyTorch Dense Autoencoder
    torch.manual_seed(42)
    ae = DenseAutoencoder(in_dim=X_tr_s.shape[1])
    opt = torch.optim.Adam(ae.parameters(), lr=5e-3)
    X_tr_t = torch.from_numpy(X_tr_s)
    for _ in range(15):
        opt.zero_grad()
        recon, _ = ae(X_tr_t)
        loss = torch.mean((recon - X_tr_t) ** 2)
        loss.backward()
        opt.step()

    ae.eval()
    with torch.no_grad():
        recon_te, _ = ae(torch.from_numpy(X_te_s))
        ae_err = torch.mean((recon_te - torch.from_numpy(X_te_s)) ** 2, dim=1).numpy()
    ae_thresh = float(np.quantile(ae_err, 1.0 - contamination))
    ae_flags = ae_err >= ae_thresh

    top_idx = np.argsort(ae_err)[::-1][:15]
    candidates: List[Dict[str, Any]] = []
    for idx in top_idx:
        candidates.append({
            "timestamp": str(te_clean.loc[int(idx), "timestamp"]),
            "co_gt": round(float(te_clean.loc[int(idx), "CO(GT)"]), 3),
            "ae_reconstruction_error": round(float(ae_err[idx]), 4),
            "iso_score": round(float(iso_scores[idx]), 4),
            "flagged_by_count": int(iso_flags[idx]) + int(lof_flags[idx]) + int(oc_flags[idx]) + int(ae_flags[idx]),
        })

    result = {
        "status": "completed",
        "domain": "atmospheric",
        "provenance": "HISTORICAL DATA (UCI Air Quality Held-Out Test Split)",
        "test_samples": len(X_te_s),
        "features": num_cols,
        "ae_threshold_95pct": round(ae_thresh, 4),
        "model_summary": [
            {"model": "Isolation Forest", "flagged_count": int(iso_flags.sum())},
            {"model": "Local Outlier Factor", "flagged_count": int(lof_flags.sum())},
            {"model": "One-Class SVM", "flagged_count": int(oc_flags.sum())},
            {"model": "PyTorch Dense Autoencoder", "flagged_count": int(ae_flags.sum())},
        ],
        "ranked_candidates": candidates,
        "limitation": "Anomalies are statistical/reconstruction candidates requiring domain review, not confirmed instrument faults.",
    }
    _ANOMALY_CACHE[cache_key] = result
    return result


def run_planetary_patch_anomalies(limit: int = 120) -> Dict[str, Any]:
    """Detect unusual land-cover feature patches on held-out EuroSAT RGB test samples."""
    splits_csv = DATA_PROCESSED_DIR / "eurosat-rgb" / "splits.csv"
    if not splits_csv.exists():
        return {"status": "unavailable", "detail": "eurosat-rgb splits.csv missing"}

    df = pd.read_csv(splits_csv)
    test_df = df[df["split"] == "test"].groupby("class_name", group_keys=False).head(12).head(limit).reset_index(drop=True)
    feats = _extract_patch_features(test_df["filepath"].tolist())
    iso = IsolationForest(contamination=0.08, random_state=42).fit(feats)
    scores = -iso.score_samples(feats)
    flags = iso.predict(feats) == -1
    top_idx = np.argsort(scores)[::-1][:10]
    return {
        "status": "completed",
        "domain": "planetary",
        "provenance": "DERIVED DATA (EuroSAT RGB Held-Out Test Features)",
        "samples_checked": len(test_df),
        "flagged_count": int(flags.sum()),
        "top_candidates": [
            {
                "class_name": str(test_df.loc[int(i), "class_name"]),
                "filepath": str(test_df.loc[int(i), "filepath"]),
                "anomaly_score": round(float(scores[i]), 4),
            }
            for i in top_idx
        ],
    }
