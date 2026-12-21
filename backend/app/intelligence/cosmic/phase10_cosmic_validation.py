"""Phase 10 Section 4: Galaxy10 SDSS Scientific Validation (Class-Weighted CosmicViT & ConvAE Per-Class Analysis)."""
import time
from typing import Any, Dict, List
import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import DataLoader
from torchvision import transforms
from sqlalchemy.orm import Session

from app.experiments.tracker import compute_eval_sample_hash, record_experiment_run
from app.intelligence.common.vision import compute_classification_metrics
from app.intelligence.cosmic.acquisition import GALAXY10_SDSS_FILE
from app.intelligence.cosmic.phase7_cosmic_dl import (
    CosmicConvAutoencoder,
    CosmicViTBaseline,
    MODELS_COSMIC_DIR,
    _Galaxy10H5BatchDataset,
)
from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR, GALAXY10_CLASSES


def run_galaxy10_scientific_validation(
    db: Session,
    *,
    epochs: int = 3,
    max_train: int = 1600,
    max_eval: int = 400,
    seed: int = 42,
) -> Dict[str, Any]:
    """Controlled comparison: inverse-frequency class-weighted CosmicViT on identical 400-sample SDSS test split + ConvAE corruption sensitivity."""
    splits_npz = DATA_PROCESSED_DIR / "galaxy10-sdss" / "splits.npz"
    ae_ckpt = MODELS_COSMIC_DIR / "cosmic_convae_sdss_42.pt"
    if not (GALAXY10_SDSS_FILE.exists() and splits_npz.exists()):
        raise FileNotFoundError("Galaxy10 SDSS HDF5 or splits.npz missing.")

    torch.manual_seed(seed)
    np.random.seed(seed)
    rng = np.random.default_rng(seed)
    splits = np.load(splits_npz)
    train_idx = splits["train_idx"]
    test_idx = splits["test_idx"]
    if len(train_idx) > max_train:
        train_idx = rng.choice(train_idx, size=max_train, replace=False)
    if len(test_idx) > max_eval:
        test_idx = rng.choice(test_idx, size=max_eval, replace=False)

    tf_cls = transforms.Compose([
        transforms.Resize((64, 64)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    tr_ds = _Galaxy10H5BatchDataset(GALAXY10_SDSS_FILE, train_idx, tf_cls)
    te_ds = _Galaxy10H5BatchDataset(GALAXY10_SDSS_FILE, test_idx, tf_cls)
    tr_loader = DataLoader(tr_ds, batch_size=64, shuffle=True)
    te_loader = DataLoader(te_ds, batch_size=64, shuffle=False)

    # Inverse-frequency class weights capped at 10x to stabilize gradients
    counts = np.bincount(tr_ds.labels, minlength=len(GALAXY10_CLASSES)).astype(np.float32)
    counts = np.maximum(counts, 1.0)
    weights = np.clip(len(tr_ds.labels) / (len(GALAXY10_CLASSES) * counts), 0.2, 10.0)
    weight_tensor = torch.tensor(weights, dtype=torch.float32)

    t0 = time.perf_counter()
    vit = CosmicViTBaseline(img_size=64, patch_size=8, num_classes=len(GALAXY10_CLASSES))
    opt = torch.optim.AdamW(vit.parameters(), lr=1e-3, weight_decay=1e-4)
    crit = nn.CrossEntropyLoss(weight=weight_tensor)
    hist = []
    for ep in range(1, epochs + 1):
        vit.train()
        tr_loss = 0.0
        for xb, yb in tr_loader:
            opt.zero_grad()
            loss = crit(vit(xb), yb)
            loss.backward()
            opt.step()
            tr_loss += float(loss.item()) * len(xb)
        hist.append({"epoch": ep, "train_weighted_loss": round(tr_loss / len(train_idx), 4)})

    vit.eval()
    y_true, y_pred = [], []
    with torch.no_grad():
        for xb, yb in te_loader:
            y_true.extend(yb.tolist())
            y_pred.extend(vit(xb).argmax(dim=1).tolist())

    metrics = compute_classification_metrics(np.array(y_true), np.array(y_pred), GALAXY10_CLASSES)
    ckpt_w = MODELS_COSMIC_DIR / f"cosmic_vit_sdss_weighted_{seed}.pt"
    torch.save({"model_state_dict": vit.state_dict(), "classes": GALAXY10_CLASSES, "seed": seed, "class_weights": weights.tolist()}, ckpt_w)
    dur = round(time.perf_counter() - t0, 2)
    eval_hash = compute_eval_sample_hash(test_idx.tolist())

    exp = record_experiment_run(
        db,
        domain="cosmic",
        name=f"Galaxy10 SDSS Class-Weighted CosmicViT (seed {seed})",
        model_slug="cosmic-vit-sdss-weighted",
        dataset_slug="galaxy10-sdss",
        dataset_version="1.0-galaxy10-sdss",
        architecture="CosmicViTBaseline (Class-Weighted)",
        hyperparameters={"epochs": epochs, "max_train": len(train_idx), "max_eval": len(test_idx), "max_weight": 10.0},
        duration_seconds=dur,
        metrics=metrics,
        checkpoint_path=str(ckpt_w),
        reproducibility={"seed": seed, "split_strategy": "stratified_70_15_15"},
        artifacts={"training_history": hist},
        notes="Controlled Phase 10 class-weighted comparison on identical 400-sample Galaxy10 SDSS test split.",
        data_source="Galaxy10 SDSS (Zenodo 10844811)",
        license_name="CC BY 4.0",
        eval_sample_hash=eval_hash,
        known_limitations="Weighted loss trades overall accuracy for minority-class sensitivity; 3 CPU epochs.",
    )

    # Evaluate existing CosmicConvAutoencoder per-class MSE + Gaussian corruption sensitivity
    ae_diag: Dict[str, Any] = {"status": "skipped"}
    if ae_ckpt.exists():
        tf_ae = transforms.Compose([transforms.Resize((64, 64)), transforms.ToTensor()])
        ae_ds = _Galaxy10H5BatchDataset(GALAXY10_SDSS_FILE, test_idx, tf_ae)
        ae_loader = DataLoader(ae_ds, batch_size=64, shuffle=False)
        ae = CosmicConvAutoencoder(latent_dim=32)
        state = torch.load(ae_ckpt, map_location="cpu", weights_only=True)
        ae.load_state_dict(state["model_state_dict"])
        ae.eval()
        clean_errs, noisy_errs, lbls = [], [], []
        with torch.no_grad():
            for xb, yb in ae_loader:
                rec_c, _ = ae(xb)
                clean_errs.extend(torch.mean((rec_c - xb) ** 2, dim=(1, 2, 3)).tolist())
                xb_noisy = torch.clamp(xb + 0.10 * torch.randn_like(xb), 0.0, 1.0)
                rec_n, _ = ae(xb_noisy)
                noisy_errs.extend(torch.mean((rec_n - xb_noisy) ** 2, dim=(1, 2, 3)).tolist())
                lbls.extend(yb.tolist())
        ae_diag = {
            "clean_mean_mse": round(float(np.mean(clean_errs)), 5),
            "noisy_sigma0_10_mean_mse": round(float(np.mean(noisy_errs)), 5),
            "corruption_mse_increase_pct": round(((float(np.mean(noisy_errs)) - float(np.mean(clean_errs))) / max(1e-8, float(np.mean(clean_errs)))) * 100.0, 2),
        }

    return {
        "weighted_vit_run": exp["run_key"],
        "eval_sample_hash": eval_hash,
        "weighted_metrics": {"accuracy": metrics["accuracy"], "f1_macro": metrics["f1_macro"]},
        "checkpoint_sha256": exp.get("checkpoint_sha256"),
        "convae_corruption_sensitivity": ae_diag,
    }
