from typing import Any, Dict, List, Optional
import numpy as np
import requests


def compute_pca_and_anomalies(
    features: np.ndarray,
    labels: Optional[List[str]] = None,
    n_components: int = 3,
    anomaly_percentile: float = 95.0,
) -> Dict[str, Any]:
    """Pure-NumPy SVD/PCA projection + reconstruction-error & centroid-distance anomaly detection."""
    if features.ndim != 2 or len(features) < 3:
        raise ValueError("features must be a 2D matrix with at least 3 samples")

    X = features.astype(np.float64)
    mean = X.mean(axis=0)
    std = X.std(axis=0)
    std[std == 0] = 1.0
    X_std = (X - mean) / std

    k = min(n_components, X_std.shape[0], X_std.shape[1])
    u, s, vt = np.linalg.svd(X_std, full_matrices=False)
    coords = u[:, :k] * s[:k]
    reconstructed = coords @ vt[:k, :]

    recon_err = np.mean((X_std - reconstructed) ** 2, axis=1)
    centroid_dist = np.linalg.norm(coords, axis=1)
    # Combined normalized anomaly score [0, 1]
    r_norm = recon_err / (recon_err.max() + 1e-9)
    d_norm = centroid_dist / (centroid_dist.max() + 1e-9)
    scores = 0.5 * r_norm + 0.5 * d_norm
    threshold = float(np.percentile(scores, anomaly_percentile))

    explained_var = (s ** 2) / max(1, len(X_std) - 1)
    total_var = float(explained_var.sum()) or 1.0
    explained_ratio = [round(float(v / total_var), 4) for v in explained_var[:k]]

    points = []
    for i in range(len(X_std)):
        pt = {
            "index": i,
            "pc1": round(float(coords[i, 0]), 4),
            "pc2": round(float(coords[i, 1]), 4) if k >= 2 else 0.0,
            "pc3": round(float(coords[i, 2]), 4) if k >= 3 else 0.0,
            "anomaly_score": round(float(scores[i]), 4),
            "is_anomaly": bool(scores[i] >= threshold),
            "label": labels[i] if labels and i < len(labels) else "unlabeled",
        }
        points.append(pt)

    return {
        "method": "SVD_PCA_Unsupervised_Anomaly",
        "n_samples": int(len(X_std)),
        "n_components": k,
        "explained_variance_ratio": explained_ratio,
        "anomaly_threshold": round(threshold, 4),
        "anomaly_count": sum(1 for p in points if p["is_anomaly"]),
        "points": points,
    }


def query_sdss_dr18_sample(limit: int = 5) -> Dict[str, Any]:
    """Connector for public SDSS DR18 SkyServer SQL API (real astronomical catalog)."""
    sql = (
        f"SELECT TOP {min(max(1, limit), 20)} objid, ra, dec, u, g, r, i, z, type "
        "FROM PhotoPrimary WHERE r BETWEEN 15 AND 18"
    )
    url = "https://skyserver.sdss.org/dr18/SkyServerWS/SearchTools/SqlSearch"
    try:
        resp = requests.get(url, params={"cmd": sql, "format": "json"}, timeout=8)
        resp.raise_for_status()
        payload = resp.json()
        rows = payload[0].get("Rows", []) if isinstance(payload, list) and payload else []
        return {
            "source": "SDSS DR18 SkyServer",
            "license": "SDSS Public Data Access",
            "provenance": "real",
            "available": True,
            "count": len(rows),
            "records": rows,
        }
    except Exception as exc:
        return {
            "source": "SDSS DR18 SkyServer",
            "license": "SDSS Public Data Access",
            "provenance": "unavailable",
            "available": False,
            "error": str(exc),
            "records": [],
        }


def query_mast_jwst_status() -> Dict[str, Any]:
    """Connector check for public STScI MAST JWST API."""
    url = "https://mast.stsci.edu/api/v0/invoke"
    try:
        resp = requests.post(
            url,
            json={"service": "Mast.Caom.Filtered", "params": {"columns": "obs_id,target_name,instrument_name", "filters": [{"paramName": "obs_collection", "values": ["JWST"]}]}, "pagesize": 3, "page": 1},
            timeout=8,
        )
        resp.raise_for_status()
        data = resp.json()
        rows = data.get("data", [])
        return {
            "source": "STScI MAST JWST Public Archive",
            "license": "NASA/ESA/CSA Public Archive",
            "provenance": "real",
            "available": True,
            "count": len(rows),
            "records": rows,
        }
    except Exception as exc:
        return {
            "source": "STScI MAST JWST Public Archive",
            "license": "NASA/ESA/CSA Public Archive",
            "provenance": "unavailable",
            "available": False,
            "error": str(exc),
            "records": [],
        }
