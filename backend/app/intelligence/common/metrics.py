from typing import Any, Dict, List, Tuple
import numpy as np


def stratified_split_indices(
    labels: np.ndarray,
    train_ratio: float = 0.70,
    val_ratio: float = 0.15,
    seed: int = 42,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Deterministic stratified 70/15/15 split using pure NumPy."""
    rng = np.random.default_rng(seed)
    train_idx, val_idx, test_idx = [], [], []

    for cls in np.unique(labels):
        cls_indices = np.where(labels == cls)[0]
        rng.shuffle(cls_indices)
        n = len(cls_indices)
        n_train = max(1, int(round(n * train_ratio)))
        n_val = max(1, int(round(n * val_ratio))) if n >= 3 else 0
        if n_train + n_val >= n and n >= 3:
            n_val = max(1, (n - n_train) // 2)
        train_idx.append(cls_indices[:n_train])
        val_idx.append(cls_indices[n_train : n_train + n_val])
        test_idx.append(cls_indices[n_train + n_val :])

    return (
        np.concatenate(train_idx) if train_idx else np.array([], dtype=int),
        np.concatenate(val_idx) if val_idx else np.array([], dtype=int),
        np.concatenate(test_idx) if test_idx else np.array([], dtype=int),
    )


def standardize_splits(
    X_train: np.ndarray, X_val: np.ndarray, X_test: np.ndarray
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Fit mean/std on train split only (prevents data leakage) and transform all splits."""
    mean = X_train.mean(axis=0)
    scale = X_train.std(axis=0)
    scale[scale == 0] = 1.0
    return (
        (X_train - mean) / scale,
        (X_val - mean) / scale,
        (X_test - mean) / scale,
        mean,
        scale,
    )


def eval_regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
    diff = y_true - y_pred
    mae = float(np.mean(np.abs(diff)))
    rmse = float(np.sqrt(np.mean(diff ** 2)))
    ss_res = float(np.sum(diff ** 2))
    ss_tot = float(np.sum((y_true - np.mean(y_true)) ** 2))
    r2 = 1.0 - (ss_res / ss_tot) if ss_tot > 0 else 0.0
    return {"mae": round(mae, 4), "rmse": round(rmse, 4), "r2": round(r2, 4)}


def eval_classification_metrics(
    y_true: np.ndarray,
    y_pred: np.ndarray,
    class_names: List[str],
) -> Dict[str, Any]:
    num_classes = len(class_names)
    cm = np.zeros((num_classes, num_classes), dtype=int)
    for t, p in zip(y_true, y_pred):
        if 0 <= int(t) < num_classes and 0 <= int(p) < num_classes:
            cm[int(t), int(p)] += 1

    total = len(y_true)
    acc = float(np.sum(y_true == y_pred) / total) if total > 0 else 0.0

    per_class = []
    precisions, recalls, f1s, supports = [], [], [], []
    for i, name in enumerate(class_names):
        tp = int(cm[i, i])
        fp = int(cm[:, i].sum() - tp)
        fn = int(cm[i, :].sum() - tp)
        sup = int(cm[i, :].sum())
        prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = (2 * prec * rec / (prec + rec)) if (prec + rec) > 0 else 0.0
        precisions.append(prec)
        recalls.append(rec)
        f1s.append(f1)
        supports.append(sup)
        per_class.append(
            {
                "class_name": name,
                "precision": round(float(prec), 4),
                "recall": round(float(rec), 4),
                "f1": round(float(f1), 4),
                "support": sup,
            }
        )

    sup_arr = np.array(supports, dtype=np.float64)
    sup_sum = float(sup_arr.sum()) if sup_arr.sum() > 0 else 1.0
    return {
        "accuracy": round(acc, 4),
        "precision_macro": round(float(np.mean(precisions)), 4),
        "recall_macro": round(float(np.mean(recalls)), 4),
        "f1_macro": round(float(np.mean(f1s)), 4),
        "precision_weighted": round(float(np.sum(np.array(precisions) * sup_arr) / sup_sum), 4),
        "recall_weighted": round(float(np.sum(np.array(recalls) * sup_arr) / sup_sum), 4),
        "f1_weighted": round(float(np.sum(np.array(f1s) * sup_arr) / sup_sum), 4),
        "per_class": per_class,
        "confusion_matrix": cm.tolist(),
        "class_names": class_names,
    }
