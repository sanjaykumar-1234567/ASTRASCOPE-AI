import base64
import io
import time
from pathlib import Path
from typing import Any, Dict, List, Optional
import h5py
import numpy as np
from PIL import Image
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms

from app.intelligence.common.vision import (
    SimpleVisionCNN,
    build_resnet18_transfer,
    compute_classification_metrics,
    generate_gradcam_base64,
)
from app.intelligence.datasets.catalog import (
    DATA_PROCESSED_DIR,
    DATA_RAW_DIR,
    GALAXY10_CLASSES,
    OFFICIAL_DATASETS,
    PROJECT_ROOT,
)
from app.intelligence.datasets.pipelines import get_manifest, process_galaxy10_decals

MODELS_COSMIC_DIR = PROJECT_ROOT / "models" / "cosmic"


class Galaxy10HDF5Dataset(Dataset):
    """Memory-safe HDF5 dataset reader for Galaxy10 DECaLS."""

    def __init__(self, h5_path: Path, indices: np.ndarray, transform: transforms.Compose):
        self.h5_path = h5_path
        self.indices = indices
        self.transform = transform
        with h5py.File(self.h5_path, "r") as f:
            label_key = "ans" if "ans" in f else "labels"
            all_labels = np.array(f[label_key][:], dtype=np.int64)
        self.labels = all_labels[self.indices]

    def __len__(self) -> int:
        return len(self.indices)

    def __getitem__(self, idx: int):
        h5_idx = int(self.indices[idx])
        with h5py.File(self.h5_path, "r") as f:
            arr = f["images"][h5_idx]
        img = Image.fromarray(arr.astype(np.uint8)).convert("RGB")
        return self.transform(img), int(self.labels[idx])


def _ensure_processed_cosmic() -> Dict[str, Any]:
    manifest = get_manifest("galaxy10-decals")
    proc_dir = DATA_PROCESSED_DIR / "galaxy10-decals"
    if manifest is None or not (proc_dir / "splits.npz").exists():
        manifest = process_galaxy10_decals()
    return manifest


def _train_torch_vision_galaxy10(
    architecture_type: str,
    epochs: int = 3,
    batch_size: int = 48,
    lr: float = 1e-3,
    max_train: Optional[int] = 3500,
    max_eval: Optional[int] = 900,
    seed: int = 42,
) -> Dict[str, Any]:
    manifest = _ensure_processed_cosmic()
    if manifest.get("status") == "blocked_not_downloaded":
        return {"status": "blocked", "reason": manifest}

    torch.manual_seed(seed)
    np.random.seed(seed)

    spec = OFFICIAL_DATASETS["galaxy10-decals"]
    h5_path = DATA_RAW_DIR / spec.raw_subdir / spec.expected_filename
    splits = np.load(DATA_PROCESSED_DIR / "galaxy10-decals" / "splits.npz")
    train_idx = splits["train_idx"]
    val_idx = splits["val_idx"]
    test_idx = splits["test_idx"]

    rng = np.random.default_rng(seed)
    if max_train and len(train_idx) > max_train:
        train_idx = rng.choice(train_idx, size=max_train, replace=False)
    if max_eval and len(val_idx) > max_eval:
        val_idx = rng.choice(val_idx, size=max_eval, replace=False)
    if max_eval and len(test_idx) > max_eval:
        test_idx = rng.choice(test_idx, size=max_eval, replace=False)

    img_size = 128 if architecture_type == "resnet18" else 96
    train_tf = transforms.Compose([
        transforms.Resize((img_size, img_size)),
        transforms.RandomHorizontalFlip(),
        transforms.RandomVerticalFlip(),
        transforms.RandomRotation(180),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    eval_tf = transforms.Compose([
        transforms.Resize((img_size, img_size)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])

    train_loader = DataLoader(Galaxy10HDF5Dataset(h5_path, train_idx, train_tf), batch_size=batch_size, shuffle=True, num_workers=0)
    val_loader = DataLoader(Galaxy10HDF5Dataset(h5_path, val_idx, eval_tf), batch_size=batch_size, shuffle=False, num_workers=0)
    test_loader = DataLoader(Galaxy10HDF5Dataset(h5_path, test_idx, eval_tf), batch_size=batch_size, shuffle=False, num_workers=0)

    if architecture_type == "resnet18":
        model, backbone_note = build_resnet18_transfer(len(GALAXY10_CLASSES), freeze_backbone=True)
        model_slug = "cosmic-morphology-resnet18"
        arch_label = "ResNet-18 Transfer Learning (ImageNet Pretrained)"
        target_layer = model.layer4[-1]
    else:
        model = SimpleVisionCNN(num_classes=len(GALAXY10_CLASSES), in_channels=3)
        backbone_note = "trained_from_scratch"
        model_slug = "cosmic-morphology-cnn"
        arch_label = "CosmicCNN Baseline (From Scratch)"
        target_layer = model.features[-3]

    weights_tensor = torch.tensor(manifest.get("class_weights", [1.0] * len(GALAXY10_CLASSES)), dtype=torch.float32)
    criterion = nn.CrossEntropyLoss(weight=weights_tensor)
    optimizer = torch.optim.Adam([p for p in model.parameters() if p.requires_grad], lr=lr)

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
        train_losses.append(round(tr_loss / max(1, len(train_idx)), 4))

        model.eval()
        va_loss = 0.0
        with torch.no_grad():
            for xb, yb in val_loader:
                logits = model(xb)
                va_loss += float(criterion(logits, yb).item()) * len(xb)
        val_losses.append(round(va_loss / max(1, len(val_idx)), 4))
    duration = time.perf_counter() - t0

    model.eval()
    y_true, y_pred = [], []
    with torch.no_grad():
        for xb, yb in test_loader:
            logits = model(xb)
            y_pred.extend(logits.argmax(dim=1).numpy().tolist())
            y_true.extend(yb.numpy().tolist())

    metrics = compute_classification_metrics(np.array(y_true), np.array(y_pred), GALAXY10_CLASSES)

    # Grad-CAM on first test galaxy
    sample_idx = int(test_idx[0])
    with h5py.File(h5_path, "r") as f:
        label_key = "ans" if "ans" in f else "labels"
        orig_arr = f["images"][sample_idx]
        true_lbl = int(f[label_key][sample_idx])
    orig_img = Image.fromarray(orig_arr.astype(np.uint8)).convert("RGB")
    sample_tensor = eval_tf(orig_img).unsqueeze(0)
    with torch.no_grad():
        pred_lbl = int(model(sample_tensor).argmax(dim=1).item())
    gradcam_uri = generate_gradcam_base64(model, target_layer, sample_tensor, orig_img, pred_lbl)

    MODELS_COSMIC_DIR.mkdir(parents=True, exist_ok=True)
    ckpt_path = MODELS_COSMIC_DIR / f"{model_slug}_{seed}.pt"
    torch.save(
        {
            "architecture_type": architecture_type,
            "state_dict": model.state_dict(),
            "img_size": img_size,
            "classes": GALAXY10_CLASSES,
            "backbone_note": backbone_note,
        },
        ckpt_path,
    )

    return {
        "status": "completed",
        "domain": "cosmic",
        "model_slug": model_slug,
        "architecture": arch_label,
        "dataset_slug": "galaxy10-decals",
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
                "sample_index": sample_idx,
                "true_class": GALAXY10_CLASSES[true_lbl],
                "predicted_class": GALAXY10_CLASSES[pred_lbl],
                "overlay_data_uri": gradcam_uri,
            },
        },
        "notes": "Trained on Galaxy10 DECaLS stratified splits with inverse-frequency class balancing.",
    }


def train_cosmic_cnn(**kwargs: Any) -> Dict[str, Any]:
    return _train_torch_vision_galaxy10("cnn", **kwargs)


def train_cosmic_resnet18(**kwargs: Any) -> Dict[str, Any]:
    return _train_torch_vision_galaxy10("resnet18", **kwargs)


def predict_cosmic_sample(sample_index: int, checkpoint_path: Optional[str] = None) -> Dict[str, Any]:
    """Classify a Galaxy10 DECaLS galaxy image by HDF5 index and return Grad-CAM overlay."""
    spec = OFFICIAL_DATASETS["galaxy10-decals"]
    h5_path = DATA_RAW_DIR / spec.raw_subdir / spec.expected_filename
    if not h5_path.exists():
        raise FileNotFoundError(spec.manual_instructions)

    if checkpoint_path is None:
        candidates = sorted(MODELS_COSMIC_DIR.glob("cosmic-morphology-*.pt"))
        if not candidates:
            raise FileNotFoundError("No trained cosmic PyTorch checkpoint found.")
        ckpt_file = candidates[-1]
    else:
        ckpt_file = Path(checkpoint_path)

    ckpt = torch.load(ckpt_file, map_location="cpu", weights_only=True)
    arch = ckpt["architecture_type"]
    img_size = int(ckpt["img_size"])
    if arch == "resnet18":
        model, _ = build_resnet18_transfer(len(GALAXY10_CLASSES), freeze_backbone=True)
        target_layer = model.layer4[-1]
    else:
        model = SimpleVisionCNN(num_classes=len(GALAXY10_CLASSES), in_channels=3)
        target_layer = model.features[-3]

    model.load_state_dict(ckpt["state_dict"])
    model.eval()

    with h5py.File(h5_path, "r") as f:
        label_key = "ans" if "ans" in f else "labels"
        arr = f["images"][sample_index]
        true_idx = int(f[label_key][sample_index])

    orig_img = Image.fromarray(arr.astype(np.uint8)).convert("RGB")
    buf = io.BytesIO()
    orig_img.save(buf, format="PNG")
    orig_uri = f"data:image/png;base64,{base64.b64encode(buf.getvalue()).decode('ascii')}"

    tf = transforms.Compose([
        transforms.Resize((img_size, img_size)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    x = tf(orig_img).unsqueeze(0)
    with torch.no_grad():
        probs = torch.softmax(model(x), dim=1)[0].numpy()
    pred_idx = int(np.argmax(probs))
    gradcam_uri = generate_gradcam_base64(model, target_layer, x, orig_img, pred_idx)

    top3_idx = np.argsort(probs)[::-1][:3]
    return {
        "sample_index": sample_index,
        "true_class": GALAXY10_CLASSES[true_idx],
        "predicted_class": GALAXY10_CLASSES[pred_idx],
        "confidence": round(float(probs[pred_idx]), 4),
        "top_predictions": [
            {"class_name": GALAXY10_CLASSES[int(i)], "confidence": round(float(probs[int(i)]), 4)}
            for i in top3_idx
        ],
        "image_data_uri": orig_uri,
        "gradcam_data_uri": gradcam_uri,
        "checkpoint": str(ckpt_file),
    }
