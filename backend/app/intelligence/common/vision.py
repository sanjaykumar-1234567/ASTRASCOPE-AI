import base64
import io
from typing import Any, Dict, List, Tuple
import numpy as np
from PIL import Image
import torch
import torch.nn as nn
from torchvision import models

from app.intelligence.common.metrics import eval_classification_metrics


class SimpleVisionCNN(nn.Module):
    """Lightweight 4-block CNN baseline trained from scratch for scientific imagery."""

    def __init__(self, num_classes: int, in_channels: int = 3):
        super().__init__()
        self.features = nn.Sequential(
            nn.Conv2d(in_channels, 24, kernel_size=3, padding=1),
            nn.BatchNorm2d(24),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(24, 48, kernel_size=3, padding=1),
            nn.BatchNorm2d(48),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(48, 96, kernel_size=3, padding=1),
            nn.BatchNorm2d(96),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(96, 128, kernel_size=3, padding=1),
            nn.BatchNorm2d(128),
            nn.ReLU(inplace=True),
        )
        self.pool = nn.AdaptiveAvgPool2d((1, 1))
        self.classifier = nn.Sequential(
            nn.Dropout(0.25),
            nn.Linear(128, num_classes),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.features(x)
        x = self.pool(x).flatten(1)
        return self.classifier(x)


def build_resnet18_transfer(num_classes: int, freeze_backbone: bool = True) -> Tuple[nn.Module, str]:
    """Build ResNet-18 transfer-learning model using ImageNet pretrained weights."""
    try:
        weights = models.ResNet18_Weights.DEFAULT
        model = models.resnet18(weights=weights)
        backbone_status = "resnet18_imagenet_pretrained"
    except Exception:
        model = models.resnet18(weights=None)
        backbone_status = "resnet18_random_init_fallback"

    if freeze_backbone:
        for param in model.parameters():
            param.requires_grad = False

    in_features = model.fc.in_features
    model.fc = nn.Linear(in_features, num_classes)
    return model, backbone_status


def compute_classification_metrics(
    y_true: np.ndarray,
    y_pred: np.ndarray,
    class_names: List[str],
) -> Dict[str, Any]:
    return eval_classification_metrics(y_true, y_pred, class_names)


def generate_gradcam_base64(
    model: nn.Module,
    target_layer: nn.Module,
    input_tensor: torch.Tensor,
    orig_image: Image.Image,
    class_idx: int,
) -> str:
    """Compute a Grad-CAM heatmap overlay and return it as a base64 PNG data URI."""
    activations: List[torch.Tensor] = []
    gradients: List[torch.Tensor] = []

    def fwd_hook(_m: nn.Module, _inp: Any, out: torch.Tensor) -> None:
        activations.append(out.detach())

    def bwd_hook(_m: nn.Module, _gin: Any, gout: Tuple[torch.Tensor, ...]) -> None:
        gradients.append(gout[0].detach())

    h_fwd = target_layer.register_forward_hook(fwd_hook)
    h_bwd = target_layer.register_full_backward_hook(bwd_hook)

    model.eval()
    x = input_tensor.clone().detach().requires_grad_(True)
    logits = model(x)
    score = logits[0, class_idx]
    model.zero_grad()
    score.backward()

    h_fwd.remove()
    h_bwd.remove()

    act = activations[0][0]  # (C, H, W)
    grad = gradients[0][0]   # (C, H, W)
    weights = grad.mean(dim=(1, 2), keepdim=True)
    cam = torch.relu((weights * act).sum(dim=0)).cpu().numpy()
    if cam.max() > 0:
        cam = cam / cam.max()

    cam_img = Image.fromarray((cam * 255).astype(np.uint8)).resize(orig_image.size, Image.BILINEAR)
    cam_arr = np.array(cam_img, dtype=np.float32) / 255.0

    base_arr = np.array(orig_image.convert("RGB"), dtype=np.float32)
    # Cyan/Amber scientific heatmap blend
    heat = np.zeros_like(base_arr)
    heat[..., 0] = cam_arr * 255.0
    heat[..., 1] = (1.0 - np.abs(cam_arr - 0.5) * 2.0).clip(0, 1) * 220.0
    heat[..., 2] = (1.0 - cam_arr) * 180.0

    blended = (0.58 * base_arr + 0.42 * heat).clip(0, 255).astype(np.uint8)
    out_img = Image.fromarray(blended)
    buf = io.BytesIO()
    out_img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{b64}"
