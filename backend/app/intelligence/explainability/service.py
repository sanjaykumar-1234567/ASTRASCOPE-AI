from typing import Any, Dict, List
import numpy as np
import pandas as pd

from app.experiments.tracker import list_experiment_details
from app.intelligence.cosmic.discovery import compute_pca_and_anomalies
from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR
from app.intelligence.planetary.engine import _extract_patch_features


def build_explainability_summary() -> Dict[str, Any]:
    """Aggregate real XAI artifacts across completed experiments and datasets."""
    runs = list_experiment_details()

    gradcam_items: List[Dict[str, Any]] = []
    feature_importance_items: List[Dict[str, Any]] = []
    uncertainty_items: List[Dict[str, Any]] = []

    for r in runs:
        art = r.get("artifacts", {})
        if "gradcam_sample" in art:
            gradcam_items.append(
                {
                    "run_key": r["run_key"],
                    "domain": r["domain"],
                    "architecture": r["architecture"],
                    **art["gradcam_sample"],
                }
            )
        if "feature_importance" in art:
            feature_importance_items.append(
                {
                    "run_key": r["run_key"],
                    "domain": r["domain"],
                    "architecture": r["architecture"],
                    "importances": art["feature_importance"],
                }
            )
        m = r.get("metrics", {})
        if "empirical_test_coverage" in m:
            uncertainty_items.append(
                {
                    "run_key": r["run_key"],
                    "architecture": r["architecture"],
                    "horizon": r.get("forecast_horizon"),
                    "interval_half_width": m["interval_half_width"],
                    "empirical_test_coverage": m["empirical_test_coverage"],
                    "mae": m.get("mae"),
                    "rmse": m.get("rmse"),
                }
            )

    # Real PCA embedding on 60 EuroSAT test patches (if processed)
    pca_embedding = None
    splits_csv = DATA_PROCESSED_DIR / "eurosat-rgb" / "splits.csv"
    if splits_csv.exists():
        df = pd.read_csv(splits_csv)
        test_df = df[df["split"] == "test"].groupby("class_name", group_keys=False).head(6).head(60)
        if len(test_df) >= 10:
            feats = _extract_patch_features(test_df["filepath"].tolist())
            pca_embedding = compute_pca_and_anomalies(
                feats, labels=test_df["class_name"].tolist(), n_components=3
            )
            pca_embedding["dataset"] = "EuroSAT Sentinel-2 RGB (Real Test Sample Embedding)"

    return {
        "gradcam_explanations": gradcam_items,
        "feature_importances": feature_importance_items,
        "conformal_uncertainty": uncertainty_items,
        "pca_embedding": pca_embedding,
    }
