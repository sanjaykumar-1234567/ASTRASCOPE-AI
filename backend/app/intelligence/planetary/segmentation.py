from pathlib import Path
from typing import Any, Dict, List
import numpy as np
import torch
import torch.nn as nn

from app.intelligence.datasets.catalog import DATA_RAW_DIR

SEGMENTATION_RAW_DIR = DATA_RAW_DIR / "planetary" / "segmentation"


class DoubleConv(nn.Module):
    def __init__(self, in_ch: int, out_ch: int):
        super().__init__()
        self.net = nn.Sequential(
            nn.Conv2d(in_ch, out_ch, 3, padding=1),
            nn.BatchNorm2d(out_ch),
            nn.ReLU(inplace=True),
            nn.Conv2d(out_ch, out_ch, 3, padding=1),
            nn.BatchNorm2d(out_ch),
            nn.ReLU(inplace=True),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x)


class PlanetaryUNet(nn.Module):
    """U-Net semantic segmentation architecture for future pixel-labeled Earth observation datasets."""

    def __init__(self, in_channels: int = 3, num_classes: int = 10, base_ch: int = 32):
        super().__init__()
        self.enc1 = DoubleConv(in_channels, base_ch)
        self.pool1 = nn.MaxPool2d(2)
        self.enc2 = DoubleConv(base_ch, base_ch * 2)
        self.pool2 = nn.MaxPool2d(2)
        self.bottleneck = DoubleConv(base_ch * 2, base_ch * 4)
        self.up2 = nn.ConvTranspose2d(base_ch * 4, base_ch * 2, kernel_size=2, stride=2)
        self.dec2 = DoubleConv(base_ch * 4, base_ch * 2)
        self.up1 = nn.ConvTranspose2d(base_ch * 2, base_ch, kernel_size=2, stride=2)
        self.dec1 = DoubleConv(base_ch * 2, base_ch)
        self.head = nn.Conv2d(base_ch, num_classes, kernel_size=1)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        e1 = self.enc1(x)
        e2 = self.enc2(self.pool1(e1))
        b = self.bottleneck(self.pool2(e2))
        d2 = self.dec2(torch.cat([self.up2(b), e2], dim=1))
        d1 = self.dec1(torch.cat([self.up1(d2), e1], dim=1))
        return self.head(d1)


def compute_segmentation_metrics(
    pred_mask: np.ndarray, true_mask: np.ndarray, class_names: List[str]
) -> Dict[str, Any]:
    """Compute per-class IoU, Dice coefficient, and mean IoU from pixel masks."""
    per_class = []
    ious, dices = [], []
    for cls_idx, cls_name in enumerate(class_names):
        p = pred_mask == cls_idx
        t = true_mask == cls_idx
        inter = int(np.logical_and(p, t).sum())
        union = int(np.logical_or(p, t).sum())
        denom_dice = int(p.sum() + t.sum())
        iou = (inter / union) if union > 0 else 0.0
        dice = (2 * inter / denom_dice) if denom_dice > 0 else 0.0
        ious.append(iou)
        dices.append(dice)
        per_class.append({"class_name": cls_name, "iou": round(iou, 4), "dice": round(dice, 4)})
    return {
        "mean_iou": round(float(np.mean(ious)), 4),
        "mean_dice": round(float(np.mean(dices)), 4),
        "per_class": per_class,
    }


def check_segmentation_readiness() -> Dict[str, Any]:
    """Verify whether pixel-level ground-truth masks exist before allowing segmentation training."""
    SEGMENTATION_RAW_DIR.mkdir(parents=True, exist_ok=True)
    images_dir = SEGMENTATION_RAW_DIR / "images"
    masks_dir = SEGMENTATION_RAW_DIR / "masks"
    has_images = images_dir.exists() and any(images_dir.iterdir())
    has_masks = masks_dir.exists() and any(masks_dir.iterdir())

    if not (has_images and has_masks):
        return {
            "ready": False,
            "status": "no_pixel_masks_available",
            "expected_images_dir": str(images_dir),
            "expected_masks_dir": str(masks_dir),
            "architecture_available": "PlanetaryUNet",
            "scientific_note": (
                "EuroSAT RGB provides image-level labels only, not pixel-level ground-truth masks. "
                "Segmentation training is blocked until pixel-labeled masks (e.g., LandCover.ai or DeepGlobe) "
                "are placed in data/raw/planetary/segmentation/{images,masks}."
            ),
        }
    return {
        "ready": True,
        "status": "ready",
        "images_count": len(list(images_dir.iterdir())),
        "masks_count": len(list(masks_dir.iterdir())),
        "architecture_available": "PlanetaryUNet",
    }
