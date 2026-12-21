"""Phase 7 Track B: Cosmic Deep Learning (ViT + ConvAutoencoder + SDSS Catalog ML/Anomalies)."""
from pathlib import Path
import time
from typing import Any, Dict, List
import h5py
import numpy as np
from PIL import Image
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms
from sklearn.decomposition import PCA
from sklearn.ensemble import IsolationForest
from sqlalchemy.orm import Session

from app.experiments.tracker import compute_eval_sample_hash, record_experiment_run
from app.intelligence.common.vision import compute_classification_metrics
from app.intelligence.cosmic.acquisition import GALAXY10_SDSS_FILE, inspect_galaxy10_status
from app.intelligence.cosmic.discovery import query_sdss_dr18_sample
from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR, GALAXY10_CLASSES, PROJECT_ROOT

MODELS_COSMIC_DIR = PROJECT_ROOT / "models" / "cosmic"


class CosmicViTBaseline(nn.Module):
    """Vision Transformer architecture for 64x64 Galaxy10 DECaLS morphology classification."""

    def __init__(self, img_size: int = 64, patch_size: int = 8, num_classes: int = 10, embed_dim: int = 96):
        super().__init__()
        num_patches = (img_size // patch_size) ** 2
        self.patch_embed = nn.Conv2d(3, embed_dim, kernel_size=patch_size, stride=patch_size)
        self.cls_token = nn.Parameter(torch.zeros(1, 1, embed_dim))
        self.pos_embed = nn.Parameter(torch.zeros(1, num_patches + 1, embed_dim))
        layer = nn.TransformerEncoderLayer(d_model=embed_dim, nhead=4, dim_feedforward=192, batch_first=True)
        self.encoder = nn.TransformerEncoder(layer, num_layers=3)
        self.head = nn.Linear(embed_dim, num_classes)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        b = x.shape[0]
        x = self.patch_embed(x).flatten(2).transpose(1, 2)
        cls = self.cls_token.expand(b, -1, -1)
        x = self.encoder(torch.cat([cls, x], dim=1) + self.pos_embed)
        return self.head(x[:, 0])


class CosmicConvAutoencoder(nn.Module):
    """Convolutional Autoencoder for unsupervised astronomical image embeddings & anomaly scoring."""

    def __init__(self, latent_dim: int = 32):
        super().__init__()
        self.encoder = nn.Sequential(
            nn.Conv2d(3, 16, 3, stride=2, padding=1),
            nn.ReLU(inplace=True),
            nn.Conv2d(16, 32, 3, stride=2, padding=1),
            nn.ReLU(inplace=True),
            nn.Flatten(),
            nn.Linear(32 * 16 * 16, latent_dim),
        )
        self.decoder = nn.Sequential(
            nn.Linear(latent_dim, 32 * 16 * 16),
            nn.ReLU(inplace=True),
            nn.Unflatten(1, (32, 16, 16)),
            nn.ConvTranspose2d(32, 16, 3, stride=2, padding=1, output_padding=1),
            nn.ReLU(inplace=True),
            nn.ConvTranspose2d(16, 3, 3, stride=2, padding=1, output_padding=1),
            nn.Sigmoid(),
        )

    def forward(self, x: torch.Tensor):
        z = self.encoder(x)
        recon = self.decoder(z)
        return recon, z


def run_sdss_catalog_embedding_and_anomalies(limit: int = 25) -> Dict[str, Any]:
    """Run real PCA + IsolationForest on live SDSS DR18 catalog measurements (no synthetic fallback)."""
    sdss = query_sdss_dr18_sample(limit=limit)
    samples: List[Dict[str, Any]] = sdss.get("records") or sdss.get("samples") or []
    if len(samples) < 5:
        return {
            "status": "unavailable",
            "source": sdss.get("source", "SDSS DR18"),
            "detail": sdss.get("error") or sdss.get("detail") or "SDSS DR18 catalog unreachable or insufficient records.",
            "galaxy10": inspect_galaxy10_status(),
            "galaxy10_classes": GALAXY10_CLASSES,
        }

    # Build numeric matrix from real SDSS RA, Dec, redshift/magnitudes where present
    rows = []
    valid_samples = []
    for s in samples:
        ra = s.get("ra")
        dec = s.get("dec")
        z = s.get("z", 0.0)
        if ra is not None and dec is not None:
            rows.append([float(ra), float(dec), float(z or 0.0)])
            valid_samples.append(s)

    mat = np.array(rows, dtype=np.float64)
    mat_norm = (mat - mat.mean(axis=0)) / np.where(mat.std(axis=0) > 1e-8, mat.std(axis=0), 1.0)
    pca = PCA(n_components=min(2, mat_norm.shape[1]))
    coords = pca.fit_transform(mat_norm)
    iso = IsolationForest(contamination=0.15, random_state=42)
    preds = iso.fit_predict(mat_norm)
    scores = (-iso.score_samples(mat_norm)).tolist()

    points = []
    for idx, s in enumerate(valid_samples):
        points.append({
            "objid": str(s.get("objid", idx)),
            "ra": s.get("ra"),
            "dec": s.get("dec"),
            "z": s.get("z"),
            "spec_class": s.get("spec_class", "OBJECT"),
            "pc1": round(float(coords[idx, 0]), 4),
            "pc2": round(float(coords[idx, 1]) if coords.shape[1] > 1 else 0.0, 4),
            "anomaly_score": round(float(scores[idx]), 4),
            "is_outlier": bool(preds[idx] == -1),
        })

    return {
        "status": "completed",
        "provenance": "REAL OBSERVATION (SDSS DR18 SkyServer)",
        "sample_count": len(points),
        "explained_variance_ratio": [round(float(v), 4) for v in pca.explained_variance_ratio_],
        "points": points,
        "galaxy10": inspect_galaxy10_status(),
        "galaxy10_classes": GALAXY10_CLASSES,
    }


class _Galaxy10H5BatchDataset(Dataset):
    def __init__(self, h5_path: Path, indices: np.ndarray, tf: transforms.Compose):
        self.h5_path = h5_path
        self.indices = indices
        self.tf = tf
        with h5py.File(h5_path, "r") as f:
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
        return self.tf(img), int(self.labels[idx])


def train_cosmic_sdss_models(
    db: Session,
    *,
    epochs: int = 3,
    max_train: int = 1600,
    max_eval: int = 400,
    seed: int = 42,
) -> Dict[str, Any]:
    """Train CosmicViTBaseline and CosmicConvAutoencoder on real acquired Galaxy10 SDSS splits."""
    splits_npz = DATA_PROCESSED_DIR / "galaxy10-sdss" / "splits.npz"
    if not GALAXY10_SDSS_FILE.exists() or not splits_npz.exists():
        raise FileNotFoundError("Galaxy10 SDSS HDF5 or splits.npz not found.")

    torch.manual_seed(seed)
    np.random.seed(seed)
    rng = np.random.default_rng(seed)

    splits = np.load(splits_npz)
    train_idx = splits["train_idx"]
    val_idx = splits["val_idx"]
    test_idx = splits["test_idx"]
    if len(train_idx) > max_train:
        train_idx = rng.choice(train_idx, size=max_train, replace=False)
    if len(val_idx) > max_eval:
        val_idx = rng.choice(val_idx, size=max_eval, replace=False)
    if len(test_idx) > max_eval:
        test_idx = rng.choice(test_idx, size=max_eval, replace=False)

    tf_cls = transforms.Compose([
        transforms.Resize((64, 64)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    tf_ae = transforms.Compose([transforms.Resize((64, 64)), transforms.ToTensor()])

    tr_loader = DataLoader(_Galaxy10H5BatchDataset(GALAXY10_SDSS_FILE, train_idx, tf_cls), batch_size=64, shuffle=True)
    va_loader = DataLoader(_Galaxy10H5BatchDataset(GALAXY10_SDSS_FILE, val_idx, tf_cls), batch_size=64, shuffle=False)
    te_loader = DataLoader(_Galaxy10H5BatchDataset(GALAXY10_SDSS_FILE, test_idx, tf_cls), batch_size=64, shuffle=False)

    # 1. CosmicViTBaseline
    t0 = time.perf_counter()
    vit = CosmicViTBaseline(img_size=64, patch_size=8, num_classes=len(GALAXY10_CLASSES))
    opt = torch.optim.AdamW(vit.parameters(), lr=1e-3, weight_decay=1e-4)
    crit = nn.CrossEntropyLoss()
    vit_hist = []
    for ep in range(1, epochs + 1):
        vit.train()
        tr_loss = 0.0
        for xb, yb in tr_loader:
            opt.zero_grad()
            loss = crit(vit(xb), yb)
            loss.backward()
            opt.step()
            tr_loss += float(loss.item()) * len(xb)
        vit.eval()
        va_correct = 0
        with torch.no_grad():
            for xb, yb in va_loader:
                va_correct += int((vit(xb).argmax(dim=1) == yb).sum().item())
        vit_hist.append({
            "epoch": ep,
            "train_loss": round(tr_loss / len(train_idx), 4),
            "val_accuracy": round(va_correct / len(val_idx), 4),
        })

    vit.eval()
    y_true, y_pred = [], []
    with torch.no_grad():
        for xb, yb in te_loader:
            y_true.extend(yb.tolist())
            y_pred.extend(vit(xb).argmax(dim=1).tolist())
    vit_metrics = compute_classification_metrics(np.array(y_true), np.array(y_pred), GALAXY10_CLASSES)

    MODELS_COSMIC_DIR.mkdir(parents=True, exist_ok=True)
    vit_ckpt = MODELS_COSMIC_DIR / f"cosmic_vit_sdss_{seed}.pt"
    torch.save({"model_state_dict": vit.state_dict(), "classes": GALAXY10_CLASSES, "seed": seed}, vit_ckpt)
    vit_dur = round(time.perf_counter() - t0, 2)
    eval_hash = compute_eval_sample_hash(test_idx.tolist())

    vit_exp = record_experiment_run(
        db,
        domain="cosmic",
        name=f"Galaxy10 SDSS CosmicViTBaseline (seed {seed})",
        model_slug="cosmic-vit-sdss",
        dataset_slug="galaxy10-sdss",
        dataset_version="1.0-galaxy10-sdss",
        architecture="CosmicViTBaseline (ViT-3L-4H)",
        hyperparameters={"epochs": epochs, "max_train": len(train_idx), "max_eval": len(test_idx)},
        duration_seconds=vit_dur,
        metrics=vit_metrics,
        checkpoint_path=str(vit_ckpt),
        reproducibility={"seed": seed, "split_strategy": "stratified_70_15_15"},
        artifacts={"training_history": vit_hist},
        notes="Trained on real Galaxy10 SDSS HDF5 (21,785 total; CPU subset cap applied).",
        data_source="Galaxy10 SDSS (Zenodo 10844811)",
        license_name="CC BY 4.0",
        eval_sample_hash=eval_hash,
        known_limitations="CPU subset cap (1600 train / 400 test); SDSS 69x69 resolution.",
    )

    # 2. CosmicConvAutoencoder (unsupervised embeddings & anomaly scoring)
    t1 = time.perf_counter()
    ae_tr = DataLoader(_Galaxy10H5BatchDataset(GALAXY10_SDSS_FILE, train_idx[:800], tf_ae), batch_size=64, shuffle=True)
    ae_te = DataLoader(_Galaxy10H5BatchDataset(GALAXY10_SDSS_FILE, test_idx, tf_ae), batch_size=64, shuffle=False)
    ae = CosmicConvAutoencoder(latent_dim=32)
    ae_opt = torch.optim.Adam(ae.parameters(), lr=1e-3)
    for _ in range(3):
        ae.train()
        for xb, _ in ae_tr:
            ae_opt.zero_grad()
            recon, _ = ae(xb)
            loss = torch.mean((recon - xb) ** 2)
            loss.backward()
            ae_opt.step()

    ae.eval()
    recon_errs = []
    with torch.no_grad():
        for xb, _ in ae_te:
            recon, _ = ae(xb)
            errs = torch.mean((recon - xb) ** 2, dim=(1, 2, 3)).numpy()
            recon_errs.extend(errs.tolist())

    ae_ckpt = MODELS_COSMIC_DIR / f"cosmic_convae_sdss_{seed}.pt"
    torch.save({"model_state_dict": ae.state_dict(), "latent_dim": 32, "seed": seed}, ae_ckpt)
    ae_dur = round(time.perf_counter() - t1, 2)
    ae_metrics = {
        "mean_reconstruction_mse": round(float(np.mean(recon_errs)), 5),
        "p95_anomaly_threshold": round(float(np.quantile(recon_errs, 0.95)), 5),
        "eval_count": len(recon_errs),
    }
    ae_exp = record_experiment_run(
        db,
        domain="cosmic",
        name=f"Galaxy10 SDSS ConvAutoencoder (seed {seed})",
        model_slug="cosmic-convae-sdss",
        dataset_slug="galaxy10-sdss",
        dataset_version="1.0-galaxy10-sdss",
        architecture="CosmicConvAutoencoder (32-dim)",
        hyperparameters={"epochs": 3, "latent_dim": 32, "train_samples": 800},
        duration_seconds=ae_dur,
        metrics=ae_metrics,
        checkpoint_path=str(ae_ckpt),
        reproducibility={"seed": seed, "split_strategy": "stratified_70_15_15"},
        notes="Unsupervised convolutional autoencoder on real Galaxy10 SDSS images.",
        data_source="Galaxy10 SDSS (Zenodo 10844811)",
        license_name="CC BY 4.0",
        eval_sample_hash=eval_hash,
        known_limitations="Unsupervised reconstruction error; anomalies are candidates requiring review.",
    )

    return {
        "vit_run": {"run_key": vit_exp["run_key"], "metrics": {"accuracy": vit_metrics["accuracy"], "f1_macro": vit_metrics["f1_macro"]}, "checkpoint_sha256": vit_exp.get("checkpoint_sha256")},
        "ae_run": {"run_key": ae_exp["run_key"], "metrics": ae_metrics, "checkpoint_sha256": ae_exp.get("checkpoint_sha256")},
    }
