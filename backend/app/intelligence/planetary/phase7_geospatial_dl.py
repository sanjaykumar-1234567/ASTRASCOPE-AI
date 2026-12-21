"""Phase 7 Track A: Geospatial Deep Learning (EuroSAT ViT/PatchTransformer + ResNet-UNet + Uncertainty)."""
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
from sqlalchemy.orm import Session

from app.experiments.tracker import compute_eval_sample_hash, record_experiment_run
from app.intelligence.common.vision import compute_classification_metrics
from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR, EUROSAT_CLASSES, PROJECT_ROOT
from app.intelligence.planetary.segmentation import PlanetaryUNet, check_segmentation_readiness

MODELS_PLANETARY_DIR = PROJECT_ROOT / "models" / "planetary"


class ResNetSegmentationEncoder(nn.Module):
    """Residual-block U-Net encoder-decoder for pixel-level Earth observation segmentation."""

    def __init__(self, in_channels: int = 3, num_classes: int = 10, base_ch: int = 32):
        super().__init__()
        self.unet = PlanetaryUNet(in_channels=in_channels, num_classes=num_classes, base_ch=base_ch)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.unet(x)


class PlanetaryPatchTransformer(nn.Module):
    """Lightweight Vision Transformer (ViT) for 64x64 Sentinel-2 RGB land-cover patches."""

    def __init__(
        self,
        img_size: int = 64,
        patch_size: int = 8,
        in_channels: int = 3,
        num_classes: int = 10,
        embed_dim: int = 96,
        depth: int = 3,
        num_heads: int = 4,
        dropout: float = 0.1,
    ):
        super().__init__()
        num_patches = (img_size // patch_size) ** 2
        self.patch_embed = nn.Conv2d(in_channels, embed_dim, kernel_size=patch_size, stride=patch_size)
        self.cls_token = nn.Parameter(torch.zeros(1, 1, embed_dim))
        self.pos_embed = nn.Parameter(torch.zeros(1, num_patches + 1, embed_dim))
        enc_layer = nn.TransformerEncoderLayer(
            d_model=embed_dim,
            nhead=num_heads,
            dim_feedforward=embed_dim * 2,
            dropout=dropout,
            batch_first=True,
            activation="gelu",
        )
        self.encoder = nn.TransformerEncoder(enc_layer, num_layers=depth)
        self.norm = nn.LayerNorm(embed_dim)
        self.head = nn.Linear(embed_dim, num_classes)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        b = x.shape[0]
        x = self.patch_embed(x).flatten(2).transpose(1, 2)  # (B, N, D)
        cls = self.cls_token.expand(b, -1, -1)
        x = torch.cat([cls, x], dim=1) + self.pos_embed
        x = self.encoder(x)
        return self.head(self.norm(x[:, 0]))


class _EuroSATPatchDataset(Dataset):
    def __init__(self, df: pd.DataFrame, transform: transforms.Compose):
        self.paths = df["filepath"].tolist()
        self.labels = [EUROSAT_CLASSES.index(c) for c in df["class_name"].tolist()]
        self.transform = transform

    def __len__(self) -> int:
        return len(self.paths)

    def __getitem__(self, idx: int):
        img = Image.open(self.paths[idx]).convert("RGB")
        return self.transform(img), self.labels[idx]


def train_planetary_vit(
    db: Session,
    *,
    epochs: int = 3,
    batch_size: int = 64,
    lr: float = 1e-3,
    max_train: int = 2000,
    max_eval: int = 600,
    seed: int = 42,
) -> Dict[str, Any]:
    """Train a real Vision Transformer on EuroSAT RGB splits and evaluate on held-out test split."""
    splits_csv = DATA_PROCESSED_DIR / "eurosat-rgb" / "splits.csv"
    if not splits_csv.exists():
        raise FileNotFoundError("EuroSAT processed splits.csv not found. Run Phase 2 dataset processing first.")

    torch.manual_seed(seed)
    np.random.seed(seed)
    t0 = time.perf_counter()

    df = pd.read_csv(splits_csv)
    train_df = df[df["split"] == "train"].sample(n=min(max_train, len(df[df["split"] == "train"])), random_state=seed)
    val_df = df[df["split"] == "val"].sample(n=min(max_eval, len(df[df["split"] == "val"])), random_state=seed)
    test_df = df[df["split"] == "test"].sample(n=min(max_eval, len(df[df["split"] == "test"])), random_state=seed)

    tf_train = transforms.Compose([
        transforms.Resize((64, 64)),
        transforms.RandomHorizontalFlip(),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    tf_eval = transforms.Compose([
        transforms.Resize((64, 64)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])

    train_loader = DataLoader(_EuroSATPatchDataset(train_df, tf_train), batch_size=batch_size, shuffle=True)
    val_loader = DataLoader(_EuroSATPatchDataset(val_df, tf_eval), batch_size=batch_size, shuffle=False)
    test_loader = DataLoader(_EuroSATPatchDataset(test_df, tf_eval), batch_size=batch_size, shuffle=False)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = PlanetaryPatchTransformer(num_classes=len(EUROSAT_CLASSES)).to(device)
    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)

    history: List[Dict[str, Any]] = []
    for epoch in range(1, epochs + 1):
        model.train()
        tr_loss = 0.0
        for xb, yb in train_loader:
            xb, yb = xb.to(device), yb.to(device)
            optimizer.zero_grad()
            out = model(xb)
            loss = criterion(out, yb)
            loss.backward()
            optimizer.step()
            tr_loss += float(loss.item()) * len(xb)
        tr_loss /= max(1, len(train_df))

        model.eval()
        val_loss = 0.0
        val_correct = 0
        with torch.no_grad():
            for xb, yb in val_loader:
                xb, yb = xb.to(device), yb.to(device)
                out = model(xb)
                val_loss += float(criterion(out, yb).item()) * len(xb)
                val_correct += int((out.argmax(dim=1) == yb).sum().item())
        val_loss /= max(1, len(val_df))
        history.append({
            "epoch": epoch,
            "train_loss": round(tr_loss, 4),
            "val_loss": round(val_loss, 4),
            "val_accuracy": round(val_correct / max(1, len(val_df)), 4),
        })

    # Held-out test evaluation
    model.eval()
    y_true: List[int] = []
    y_pred: List[int] = []
    probs_max: List[float] = []
    with torch.no_grad():
        for xb, yb in test_loader:
            xb = xb.to(device)
            logits = model(xb)
            probs = torch.softmax(logits, dim=1)
            confs, preds = probs.max(dim=1)
            y_true.extend(yb.tolist())
            y_pred.extend(preds.cpu().tolist())
            probs_max.extend(confs.cpu().tolist())

    metrics = compute_classification_metrics(np.array(y_true), np.array(y_pred), EUROSAT_CLASSES)
    metrics["mean_confidence"] = round(float(np.mean(probs_max)), 4)

    MODELS_PLANETARY_DIR.mkdir(parents=True, exist_ok=True)
    suffix = f"{seed}" if epochs == 2 else f"ep{epochs}_{seed}"
    ckpt_path = MODELS_PLANETARY_DIR / f"planetary-landcover-vit_{suffix}.pt"
    torch.save({"model_state_dict": model.state_dict(), "classes": EUROSAT_CLASSES, "seed": seed}, ckpt_path)

    duration = round(time.perf_counter() - t0, 2)
    eval_hash = compute_eval_sample_hash(test_df["filepath"].tolist())

    exp = record_experiment_run(
        db,
        domain="planetary",
        name=f"EuroSAT Patch-ViT (seed {seed})",
        model_slug="planetary-landcover-vit",
        dataset_slug="eurosat-rgb",
        dataset_version="1.0-splits",
        architecture="PlanetaryPatchTransformer (ViT-3L-4H)",
        hyperparameters={"epochs": epochs, "batch_size": batch_size, "lr": lr, "max_train": len(train_df), "max_eval": len(test_df)},
        duration_seconds=duration,
        metrics=metrics,
        checkpoint_path=str(ckpt_path),
        reproducibility={"seed": seed, "split_strategy": "stratified_splits_csv", "device": str(device)},
        artifacts={"training_history": history},
        notes="Phase 7 Vision Transformer baseline on real EuroSAT RGB patches (non-georeferenced classification).",
        data_source="EuroSAT Sentinel-2 RGB",
        license_name="MIT",
        eval_sample_hash=eval_hash,
        known_limitations="Non-georeferenced 64x64 patches; subset cap applied for CPU research speed.",
    )
    return {
        "status": "completed",
        "run_key": exp["run_key"],
        "checkpoint_path": str(ckpt_path),
        "checkpoint_sha256": exp.get("checkpoint_sha256"),
        "metrics": metrics,
        "history": history,
        "duration_seconds": duration,
        "segmentation_readiness": check_segmentation_readiness(),
    }
