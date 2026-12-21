import json
import time
from pathlib import Path
from typing import Any, Dict, List, Optional
import numpy as np
import pandas as pd
from PIL import Image
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms
import xgboost as xgb

from app.intelligence.common.vision import (
    SimpleVisionCNN,
    build_resnet18_transfer,
    compute_classification_metrics,
    generate_gradcam_base64,
)
from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR, EUROSAT_CLASSES, PROJECT_ROOT
from app.intelligence.datasets.pipelines import get_manifest, process_eurosat_rgb

MODELS_PLANETARY_DIR = PROJECT_ROOT / "models" / "planetary"


class EuroSATSplitDataset(Dataset):
    def __init__(self, df: pd.DataFrame, transform: transforms.Compose):
        self.filepaths = df["filepath"].tolist()
        self.labels = df["label"].astype(int).tolist()
        self.transform = transform

    def __len__(self) -> int:
        return len(self.filepaths)

    def __getitem__(self, idx: int):
        with Image.open(self.filepaths[idx]) as im:
            img = im.convert("RGB")
        return self.transform(img), self.labels[idx]


def _ensure_processed_planetary() -> Dict[str, Any]:
    manifest = get_manifest("eurosat-rgb")
    proc_dir = DATA_PROCESSED_DIR / "eurosat-rgb"
    if manifest is None or not (proc_dir / "splits.csv").exists():
        manifest = process_eurosat_rgb()
    return manifest


def _load_eurosat_splits(max_train: Optional[int], max_eval: Optional[int], seed: int):
    proc_dir = DATA_PROCESSED_DIR / "eurosat-rgb"
    df = pd.read_csv(proc_dir / "splits.csv")
    train_df = df[df["split"] == "train"].copy()
    val_df = df[df["split"] == "val"].copy()
    test_df = df[df["split"] == "test"].copy()

    if max_train and len(train_df) > max_train:
        train_df = train_df.sample(n=max_train, random_state=seed)
    if max_eval and len(val_df) > max_eval:
        val_df = val_df.sample(n=max_eval, random_state=seed)
    if max_eval and len(test_df) > max_eval:
        test_df = test_df.sample(n=max_eval, random_state=seed)
    return train_df.reset_index(drop=True), val_df.reset_index(drop=True), test_df.reset_index(drop=True)


def _train_torch_vision_eurosat(
    architecture_type: str,
    epochs: int = 3,
    batch_size: int = 64,
    lr: float = 1e-3,
    max_train: Optional[int] = 4000,
    max_eval: Optional[int] = 1000,
    seed: int = 42,
) -> Dict[str, Any]:
    manifest = _ensure_processed_planetary()
    if manifest.get("status") == "blocked_not_downloaded":
        return {"status": "blocked", "reason": manifest}

    torch.manual_seed(seed)
    np.random.seed(seed)

    train_df, val_df, test_df = _load_eurosat_splits(max_train, max_eval, seed)
    img_size = 128 if architecture_type == "resnet18" else 64

    train_tf = transforms.Compose([
        transforms.Resize((img_size, img_size)),
        transforms.RandomHorizontalFlip(),
        transforms.RandomVerticalFlip(),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    eval_tf = transforms.Compose([
        transforms.Resize((img_size, img_size)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])

    train_loader = DataLoader(EuroSATSplitDataset(train_df, train_tf), batch_size=batch_size, shuffle=True, num_workers=0)
    val_loader = DataLoader(EuroSATSplitDataset(val_df, eval_tf), batch_size=batch_size, shuffle=False, num_workers=0)
    test_loader = DataLoader(EuroSATSplitDataset(test_df, eval_tf), batch_size=batch_size, shuffle=False, num_workers=0)

    if architecture_type == "resnet18":
        model, backbone_note = build_resnet18_transfer(len(EUROSAT_CLASSES), freeze_backbone=True)
        model_slug = "planetary-landcover-resnet18"
        arch_label = "ResNet-18 Transfer Learning (ImageNet Pretrained)"
        target_layer = model.layer4[-1]
    else:
        model = SimpleVisionCNN(num_classes=len(EUROSAT_CLASSES), in_channels=3)
        backbone_note = "trained_from_scratch"
        model_slug = "planetary-landcover-cnn"
        arch_label = "PlanetaryCNN Baseline (From Scratch)"
        target_layer = model.features[-3]

    optimizer = torch.optim.Adam([p for p in model.parameters() if p.requires_grad], lr=lr)
    criterion = nn.CrossEntropyLoss()

    train_losses: List[float] = []
    val_losses: List[float] = []

    t0 = time.perf_counter()
    for _ in range(epochs):
        model.train()
        tr_loss = 0.0
        for xb, yb in train_loader:
            optimizer.zero_grad()
            logits = model(xb)
            loss = criterion(logits, yb)
            loss.backward()
            optimizer.step()
            tr_loss += float(loss.item()) * len(xb)
        train_losses.append(round(tr_loss / max(1, len(train_df)), 4))

        model.eval()
        va_loss = 0.0
        with torch.no_grad():
            for xb, yb in val_loader:
                logits = model(xb)
                va_loss += float(criterion(logits, yb).item()) * len(xb)
        val_losses.append(round(va_loss / max(1, len(val_df)), 4))
    duration = time.perf_counter() - t0

    # Evaluate on held-out test split
    model.eval()
    y_true, y_pred = [], []
    with torch.no_grad():
        for xb, yb in test_loader:
            logits = model(xb)
            preds = logits.argmax(dim=1).numpy()
            y_pred.extend(preds.tolist())
            y_true.extend(yb.numpy().tolist())

    metrics = compute_classification_metrics(np.array(y_true), np.array(y_pred), EUROSAT_CLASSES)

    # Grad-CAM on first test sample
    sample_path = test_df["filepath"].iloc[0]
    with Image.open(sample_path) as im:
        orig_img = im.convert("RGB")
    sample_tensor = eval_tf(orig_img).unsqueeze(0)
    with torch.no_grad():
        sample_pred = int(model(sample_tensor).argmax(dim=1).item())
    gradcam_uri = generate_gradcam_base64(model, target_layer, sample_tensor, orig_img, sample_pred)

    MODELS_PLANETARY_DIR.mkdir(parents=True, exist_ok=True)
    ckpt_path = MODELS_PLANETARY_DIR / f"{model_slug}_{seed}.pt"
    torch.save(
        {
            "architecture_type": architecture_type,
            "state_dict": model.state_dict(),
            "img_size": img_size,
            "classes": EUROSAT_CLASSES,
            "backbone_note": backbone_note,
        },
        ckpt_path,
    )

    return {
        "status": "completed",
        "domain": "planetary",
        "model_slug": model_slug,
        "architecture": arch_label,
        "dataset_slug": "eurosat-rgb",
        "dataset_version": manifest["version"],
        "hyperparameters": {
            "epochs": epochs,
            "batch_size": batch_size,
            "lr": lr,
            "img_size": img_size,
            "max_train": max_train,
            "max_eval": max_eval,
        },
        "duration_seconds": duration,
        "metrics": metrics,
        "checkpoint_path": str(ckpt_path),
        "reproducibility": {
            "seed": seed,
            "backbone_initialization": backbone_note,
            "split_strategy": manifest["split_strategy"],
        },
        "artifacts": {
            "loss_curve": {"train_loss": train_losses, "val_loss": val_losses},
            "gradcam_sample": {
                "filepath": sample_path,
                "true_class": test_df["class_name"].iloc[0],
                "predicted_class": EUROSAT_CLASSES[sample_pred],
                "overlay_data_uri": gradcam_uri,
            },
        },
        "notes": "Land-use patch classification on EuroSAT Sentinel-2 RGB. Semantic segmentation & change detection are planned for Phase 3.",
    }


def train_planetary_cnn(**kwargs: Any) -> Dict[str, Any]:
    return _train_torch_vision_eurosat("cnn", **kwargs)


def train_planetary_resnet18(**kwargs: Any) -> Dict[str, Any]:
    return _train_torch_vision_eurosat("resnet18", **kwargs)


def _extract_patch_features(filepaths: List[str]) -> np.ndarray:
    feats = []
    for fp in filepaths:
        with Image.open(fp) as im:
            arr = np.array(im.convert("RGB").resize((32, 32)), dtype=np.float32) / 255.0
        mean_rgb = arr.mean(axis=(0, 1))
        std_rgb = arr.std(axis=(0, 1))
        q25 = np.percentile(arr, 25, axis=(0, 1))
        q75 = np.percentile(arr, 75, axis=(0, 1))
        # Simple spatial gradient magnitude
        gx = np.abs(np.diff(arr, axis=1)).mean(axis=(0, 1))
        gy = np.abs(np.diff(arr, axis=0)).mean(axis=(0, 1))
        feats.append(np.concatenate([mean_rgb, std_rgb, q25, q75, gx, gy]))
    return np.array(feats, dtype=np.float32)


def train_planetary_xgboost(
    n_estimators: int = 120,
    max_depth: int = 5,
    max_train: Optional[int] = 4000,
    max_eval: Optional[int] = 1000,
    seed: int = 42,
) -> Dict[str, Any]:
    manifest = _ensure_processed_planetary()
    if manifest.get("status") == "blocked_not_downloaded":
        return {"status": "blocked", "reason": manifest}

    train_df, _, test_df = _load_eurosat_splits(max_train, max_eval, seed)
    feat_names = [
        f"{stat}_{ch}"
        for stat in ["mean", "std", "q25", "q75", "grad_x", "grad_y"]
        for ch in ["R", "G", "B"]
    ]
    t0 = time.perf_counter()
    X_train = _extract_patch_features(train_df["filepath"].tolist())
    y_train = train_df["label"].astype(int).values
    X_test = _extract_patch_features(test_df["filepath"].tolist())
    y_test = test_df["label"].astype(int).values

    dtrain = xgb.DMatrix(X_train, label=y_train, feature_names=feat_names)
    dtest = xgb.DMatrix(X_test, feature_names=feat_names)
    clf = xgb.train(
        {
            "objective": "multi:softprob",
            "num_class": len(EUROSAT_CLASSES),
            "max_depth": max_depth,
            "eta": 0.08,
            "subsample": 0.85,
            "seed": seed,
            "nthread": 2,
        },
        dtrain,
        num_boost_round=n_estimators,
        verbose_eval=False,
    )
    duration = time.perf_counter() - t0

    probs = clf.predict(dtest)
    y_pred = np.argmax(probs, axis=1)
    metrics = compute_classification_metrics(y_test, y_pred, EUROSAT_CLASSES)

    MODELS_PLANETARY_DIR.mkdir(parents=True, exist_ok=True)
    ckpt_path = MODELS_PLANETARY_DIR / f"planetary-landcover-xgb_{seed}.json"
    clf.save_model(ckpt_path)

    raw_scores = clf.get_score(importance_type="gain")
    total_gain = sum(raw_scores.values()) or 1.0
    importances = dict(
        sorted(
            ((k, round(float(v) / total_gain, 4)) for k, v in raw_scores.items()),
            key=lambda kv: kv[1],
            reverse=True,
        )[:10]
    )

    return {
        "status": "completed",
        "domain": "planetary",
        "model_slug": "planetary-landcover-xgb",
        "architecture": "XGBoost on Spectral/Texture Patch Features",
        "dataset_slug": "eurosat-rgb",
        "dataset_version": manifest["version"],
        "hyperparameters": {
            "n_estimators": n_estimators,
            "max_depth": max_depth,
            "max_train": max_train,
            "max_eval": max_eval,
        },
        "duration_seconds": duration,
        "metrics": metrics,
        "checkpoint_path": str(ckpt_path),
        "reproducibility": {"seed": seed, "split_strategy": manifest["split_strategy"]},
        "artifacts": {"feature_importance": importances},
        "notes": "Feature-engineered XGBoost comparison baseline on EuroSAT RGB.",
    }


def predict_planetary_sample(filepath: str, checkpoint_path: Optional[str] = None) -> Dict[str, Any]:
    """Run real inference + Grad-CAM on a EuroSAT image file using a trained PyTorch checkpoint."""
    if checkpoint_path is None:
        candidates = sorted(
            list(MODELS_PLANETARY_DIR.glob("planetary-landcover-resnet18_*.pt"))
            + list(MODELS_PLANETARY_DIR.glob("planetary-landcover-cnn_*.pt"))
        )
        if not candidates:
            raise FileNotFoundError("No trained planetary CNN/ResNet-18 checkpoint found.")
        ckpt_file = candidates[-1]
    else:
        ckpt_file = Path(checkpoint_path)

    ckpt = torch.load(ckpt_file, map_location="cpu", weights_only=True)
    arch = ckpt["architecture_type"]
    img_size = int(ckpt["img_size"])
    if arch == "resnet18":
        model, _ = build_resnet18_transfer(len(EUROSAT_CLASSES), freeze_backbone=True)
        target_layer = model.layer4[-1]
    else:
        model = SimpleVisionCNN(num_classes=len(EUROSAT_CLASSES), in_channels=3)
        target_layer = model.features[-3]

    model.load_state_dict(ckpt["state_dict"])
    model.eval()

    tf = transforms.Compose([
        transforms.Resize((img_size, img_size)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    with Image.open(filepath) as im:
        orig_img = im.convert("RGB")
    x = tf(orig_img).unsqueeze(0)
    with torch.no_grad():
        probs = torch.softmax(model(x), dim=1)[0].numpy()
    pred_idx = int(np.argmax(probs))
    gradcam_uri = generate_gradcam_base64(model, target_layer, x, orig_img, pred_idx)

    top3_idx = np.argsort(probs)[::-1][:3]
    return {
        "filepath": filepath,
        "predicted_class": EUROSAT_CLASSES[pred_idx],
        "confidence": round(float(probs[pred_idx]), 4),
        "top_predictions": [
            {"class_name": EUROSAT_CLASSES[int(i)], "confidence": round(float(probs[int(i)]), 4)}
            for i in top3_idx
        ],
        "gradcam_data_uri": gradcam_uri,
        "checkpoint": str(ckpt_file),
    }
