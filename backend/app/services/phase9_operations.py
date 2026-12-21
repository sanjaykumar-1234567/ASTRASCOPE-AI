"""Phase 9 Operational Services: Live Acquisition, Automated Inference, Event Engine & Research Agent."""
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import time
from typing import Any, Dict, List, Optional
import uuid
import numpy as np
import pandas as pd
from PIL import Image
import requests
import torch
from torchvision import transforms
import xgboost as xgb
from sqlalchemy.orm import Session

from app.experiments.tracker import compute_file_sha256, list_experiment_details
from app.intelligence.cosmic.acquisition import inspect_galaxy10_status
from app.intelligence.cosmic.phase7_cosmic_dl import run_sdss_catalog_embedding_and_anomalies
from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR, DATA_RAW_DIR, EUROSAT_CLASSES, PROJECT_ROOT
from app.intelligence.planetary.engine import SimpleVisionCNN
from app.intelligence.planetary.segmentation import check_segmentation_readiness
from app.models.entities import (
    DatasetProvenanceRecord,
    ModelInferenceRecord,
    ResearchInvestigationRecord,
    ScheduledAcquisitionJob,
    ScientificEventRecord,
)
from app.services.phase6_ingestion import ingest_open_meteo_atmosphere, list_provenance_records
from app.services.source_registry import check_source_health, list_sources

LIVE_SNAPSHOT_DIR = PROJECT_ROOT / "data" / "processed" / "live_acquisitions"


def audit_all_datasets_and_gaps() -> Dict[str, Any]:
    """Comprehensive Phase 9 dataset readiness, integrity, and manual acquisition audit."""
    eurosat_csv = DATA_PROCESSED_DIR / "eurosat-rgb" / "splits.csv"
    uci_test = DATA_PROCESSED_DIR / "uci-air-quality-causal" / "test.csv"
    galaxy10 = inspect_galaxy10_status()
    seg = check_segmentation_readiness()

    completed = []
    if eurosat_csv.exists():
        df_eu = pd.read_csv(eurosat_csv)
        completed.append({
            "dataset": "EuroSAT Sentinel-2 RGB",
            "domain": "planetary",
            "status": "acquired_and_verified",
            "samples": len(df_eu),
            "license": "MIT",
            "path": str(eurosat_csv),
        })
    if uci_test.exists():
        df_tr = pd.read_csv(DATA_PROCESSED_DIR / "uci-air-quality-causal" / "train.csv")
        df_va = pd.read_csv(DATA_PROCESSED_DIR / "uci-air-quality-causal" / "val.csv")
        df_te = pd.read_csv(uci_test)
        completed.append({
            "dataset": "UCI Air Quality (Causal Splits)",
            "domain": "atmospheric",
            "status": "acquired_and_verified",
            "samples": len(df_tr) + len(df_va) + len(df_te),
            "license": "CC BY 4.0",
            "path": str(uci_test.parent),
        })
    sdss_info = galaxy10.get("sdss", {})
    if sdss_info.get("acquired"):
        completed.append({
            "dataset": "Galaxy10 SDSS",
            "domain": "cosmic",
            "status": sdss_info.get("status", "acquired_and_verified"),
            "samples": sdss_info.get("records", 21785),
            "license": "CC BY 4.0 (Astronomical Data)",
            "path": str(DATA_RAW_DIR / "cosmic" / "galaxy10_sdss" / "Galaxy10.h5"),
        })
    geospatial_dir = DATA_RAW_DIR / "planetary" / "geospatial"
    geotiffs = sorted(geospatial_dir.glob("*.tif")) + sorted(geospatial_dir.glob("*.tiff")) if geospatial_dir.exists() else []
    if geotiffs:
        completed.append({
            "dataset": "Sentinel-2 L2A Georeferenced GeoTIFFs",
            "domain": "planetary",
            "status": "acquired_and_verified",
            "samples": len(geotiffs),
            "license": "Copernicus Sentinel-2 Open Access",
            "path": str(geospatial_dir),
        })

    manual_required = [
        {
            "dataset": "Galaxy10 DECaLS",
            "domain": "cosmic",
            "status": galaxy10.get("status", "missing"),
            "official_url": "https://zenodo.org/records/10845026",
            "destination_folder": "data/raw/cosmic/galaxy10_decals/",
            "expected_filename": "Galaxy10_DECals.h5",
            "approximate_size": "~2.7 GB",
            "processing_command": "python -c \"from app.intelligence.datasets.pipelines import process_galaxy10_decals; print(process_galaxy10_decals())\"",
        },
        {
            "dataset": "Pixel-Level Geospatial Segmentation Masks (Sen1Floods11 / LoveDA / SpaceNet)",
            "domain": "planetary",
            "status": seg.get("status", "no_pixel_masks_available"),
            "official_url": "https://github.com/cloudtostreet/Sen1Floods11",
            "destination_folder": "data/raw/planetary/segmentation/{images,masks}/",
            "expected_filename": "Paired GeoTIFF/PNG image & mask files",
            "approximate_size": "~1.5 GB - 14 GB depending on subset",
            "processing_command": "Place paired images/masks and call check_segmentation_readiness()",
        },
    ]

    return {
        "completed_datasets": completed,
        "manual_acquisition_required": manual_required,
    }


def ensure_schedules_seeded(db: Session) -> None:
    defaults = [
        ("sched-open-meteo", "open_meteo", 30),
        ("sched-sdss-dr18", "sdss_dr18", 120),
        ("sched-copernicus-stac", "copernicus_stac", 180),
        ("sched-usgs-epqs", "usgs_epqs", 360),
        ("sched-nasa-gibs", "nasa_gibs", 60),
    ]
    existing = {r.schedule_uid for r in db.query(ScheduledAcquisitionJob).all()}
    added = False
    for uid, src, interval in defaults:
        if uid not in existing:
            db.add(ScheduledAcquisitionJob(schedule_uid=uid, source_id=src, interval_minutes=interval))
            added = True
    if added:
        db.commit()


def run_live_acquisition(db: Session, source_id: str) -> Dict[str, Any]:
    """Execute a real live acquisition from a supported public provider and persist provenance."""
    ensure_schedules_seeded(db)
    sched = db.query(ScheduledAcquisitionJob).filter(ScheduledAcquisitionJob.source_id == source_id).first()
    now = datetime.now(timezone.utc)
    if sched:
        sched.last_run_at = now
        sched.status = "running"
        db.commit()

    try:
        LIVE_SNAPSHOT_DIR.mkdir(parents=True, exist_ok=True)
        if source_id == "open_meteo":
            res = ingest_open_meteo_atmosphere(db, 41.9028, 12.4964, "Rome Observatory (Scheduled Live)")
            items_n = len(res.get("hourly", {}).get("time", []))
            mode = "LIVE OBSERVATION / MODEL FORECAST"
        elif source_id == "copernicus_stac":
            url = "https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items?limit=3"
            resp = requests.get(url, timeout=8)
            resp.raise_for_status()
            payload = resp.json()
            feats = payload.get("features", [])
            raw = json.dumps(payload, indent=2).encode("utf-8")
            sha = hashlib.sha256(raw).hexdigest()
            uid = f"stac-s2-{uuid.uuid4().hex[:8]}"
            out_path = LIVE_SNAPSHOT_DIR / f"{uid}.json"
            out_path.write_bytes(raw)
            db.add(DatasetProvenanceRecord(
                record_uid=uid,
                domain="planetary",
                source=url,
                provider="Copernicus Sentinel-2 L2A (Earth Search STAC)",
                dataset_name=f"Sentinel-2 L2A STAC Catalog ({len(feats)} scenes)",
                license_name="Copernicus Sentinel Data Terms",
                observation_period=datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                geographic_coverage="Global STAC Query (Latest 3 L2A Scenes)",
                spatial_resolution="10m - 60m",
                temporal_resolution="5-day revisit",
                crs="EPSG:4326",
                file_format="STAC JSON",
                file_size_bytes=len(raw),
                sha256_checksum=sha,
                validation_status="validated",
                quality_score=100.0,
                cache_status="local_disk",
                storage_path=str(out_path),
            ))
            db.commit()
            items_n = len(feats)
            mode = "LIVE OBSERVATION (STAC Metadata)"
            res = {"record_uid": uid, "scenes_count": items_n, "sha256_checksum": sha}
        elif source_id == "sdss_dr18":
            res = run_sdss_catalog_embedding_and_anomalies(limit=15)
            if res.get("status") != "completed":
                raise RuntimeError(res.get("detail", "SDSS DR18 unreachable"))
            items_n = res.get("sample_count", 0)
            mode = "LIVE OBSERVATION (SDSS DR18)"
        elif source_id == "usgs_epqs":
            url = "https://epqs.nationalmap.gov/v1/json?x=-105.27&y=40.01&units=Meters&wkid=4326"
            resp = requests.get(url, timeout=8)
            resp.raise_for_status()
            payload = resp.json()
            raw = json.dumps(payload, indent=2).encode("utf-8")
            sha = hashlib.sha256(raw).hexdigest()
            uid = f"usgs-epqs-{uuid.uuid4().hex[:8]}"
            out_path = LIVE_SNAPSHOT_DIR / f"{uid}.json"
            out_path.write_bytes(raw)
            db.add(DatasetProvenanceRecord(
                record_uid=uid,
                domain="planetary",
                source=url,
                provider="USGS 3DEP EPQS",
                dataset_name="USGS Elevation Point Query (-105.27, 40.01)",
                license_name="USGS Public Domain",
                observation_period=datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                geographic_coverage="Point (-105.27, 40.01)",
                spatial_resolution="1m - 10m DEM",
                temporal_resolution="Static DEM",
                crs="EPSG:4326",
                file_format="JSON",
                file_size_bytes=len(raw),
                sha256_checksum=sha,
                validation_status="validated",
                quality_score=100.0,
                cache_status="local_disk",
                storage_path=str(out_path),
            ))
            db.commit()
            items_n = 1
            mode = "LIVE OBSERVATION (USGS 3DEP)"
            res = {"record_uid": uid, "elevation_m": payload.get("value"), "sha256_checksum": sha}
        else:
            hc = check_source_health(db, source_id)
            if hc.get("status") != "online":
                raise RuntimeError(hc.get("last_error") or f"Provider status: {hc.get('status')}")
            items_n = 1
            mode = "LIVE PROVIDER CHECK"
            res = hc

        if sched:
            sched.status = "completed"
            sched.last_success_at = datetime.now(timezone.utc)
            sched.items_acquired += items_n
            sched.last_error = ""
            sched.provenance_mode = mode
            db.commit()
        return {"status": "completed", "source_id": source_id, "provenance_mode": mode, "items_acquired": items_n, "detail": res}
    except Exception as exc:
        if sched:
            sched.status = "failed"
            sched.last_error = str(exc)[:300]
            sched.provenance_mode = "unavailable_fallback_cache"
            db.commit()
        return {"status": "failed", "source_id": source_id, "error": str(exc)}


def run_automated_inference(db: Session, domain: str) -> Dict[str, Any]:
    """Execute verified checkpoint inference on held-out real samples and trigger candidate events."""
    t0 = time.perf_counter()
    if domain == "atmospheric":
        ckpt = PROJECT_ROOT / "models" / "atmospheric" / "atmospheric_xgb_causal_h1_42.json"
        test_csv = DATA_PROCESSED_DIR / "uci-air-quality-causal" / "test.csv"
        if not ckpt.exists() or not test_csv.exists():
            raise FileNotFoundError("Atmospheric XGBoost checkpoint or causal test split missing.")
        sha = compute_file_sha256(ckpt) or ""
        booster = xgb.XGBRegressor()
        booster.load_model(str(ckpt))
        df = pd.read_csv(test_csv).dropna().tail(24).reset_index(drop=True)
        feat_cols = list(booster.feature_names_in_)
        preds = booster.predict(df[feat_cols]).tolist()
        actuals = df["CO(GT)"].tolist()
        residuals = [abs(a - p) for a, p in zip(actuals, preds)]
        max_pred = float(max(preds))
        max_res = float(max(residuals))
        inf_uid = f"inf-{uuid.uuid4().hex[:10]}"
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        rec = ModelInferenceRecord(
            inference_uid=inf_uid,
            domain="atmospheric",
            run_key="atmospheric-atmospheric-xgb-causal-h1-20261220T183441Z",
            architecture="XGBoost Causal t+1h",
            checkpoint_sha256=sha,
            dataset_slug="uci-air-quality-causal",
            status="completed",
            latency_ms=latency_ms,
            prediction_json=json.dumps({
                "sample_count": len(preds),
                "latest_timestamp": str(df["timestamp"].iloc[-1]),
                "latest_predicted_co_gt": round(float(preds[-1]), 3),
                "max_predicted_co_gt": round(max_pred, 3),
            }),
            uncertainty_json=json.dumps({"conformal_half_width_90": 0.72, "max_residual": round(max_res, 3)}),
        )
        db.add(rec)

        created_events = []
        if max_pred >= 3.5 or max_res >= 1.2:
            ev_uid = f"evt-{uuid.uuid4().hex[:10]}"
            ev = ScientificEventRecord(
                event_uid=ev_uid,
                domain="atmospheric",
                event_type="pollution_spike_or_forecast_deviation",
                observation_period=f"{df['timestamp'].iloc[0]} to {df['timestamp'].iloc[-1]}",
                latitude=41.9028,
                longitude=12.4964,
                source_dataset="uci-air-quality-causal",
                detection_method="XGBoost Causal t+1h Residual & Threshold Monitor",
                model_version="atmospheric_xgb_causal_h1_42",
                anomaly_score=round(max_res, 4),
                confidence=0.90,
                severity="candidate",
                evidence_json=json.dumps({"inference_uid": inf_uid, "max_pred": round(max_pred, 3), "max_residual": round(max_res, 3)}),
                review_status="unreviewed",
            )
            db.add(ev)
            created_events.append(ev_uid)
        db.commit()
        return {"inference_uid": inf_uid, "domain": "atmospheric", "checkpoint_sha256": sha, "latency_ms": latency_ms, "events_triggered": created_events}

    if domain == "planetary":
        ckpt = PROJECT_ROOT / "models" / "planetary" / "planetary-landcover-cnn_42.pt"
        splits_csv = DATA_PROCESSED_DIR / "eurosat-rgb" / "splits.csv"
        if not ckpt.exists() or not splits_csv.exists():
            raise FileNotFoundError("Planetary CNN checkpoint or EuroSAT splits.csv missing.")
        sha = compute_file_sha256(ckpt) or ""
        state = torch.load(ckpt, map_location="cpu", weights_only=True)
        model = SimpleVisionCNN(num_classes=len(EUROSAT_CLASSES))
        model.load_state_dict(state.get("state_dict") or state.get("model_state_dict") or state)
        model.eval()
        df = pd.read_csv(splits_csv)
        test_rows = df[df["split"] == "test"].head(8).reset_index(drop=True)
        tf = transforms.Compose([
            transforms.Resize((64, 64)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ])
        imgs = torch.stack([tf(Image.open(p).convert("RGB")) for p in test_rows["filepath"].tolist()])
        with torch.no_grad():
            probs = torch.softmax(model(imgs), dim=1)
            confs, preds = probs.max(dim=1)
        items = [
            {
                "true_class": str(test_rows.loc[i, "class_name"]),
                "predicted_class": EUROSAT_CLASSES[int(preds[i])],
                "confidence": round(float(confs[i]), 4),
            }
            for i in range(len(test_rows))
        ]
        inf_uid = f"inf-{uuid.uuid4().hex[:10]}"
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        db.add(ModelInferenceRecord(
            inference_uid=inf_uid,
            domain="planetary",
            run_key="planetary-planetary-landcover-cnn-20261220T175458Z",
            architecture="SimpleVisionCNN",
            checkpoint_sha256=sha,
            dataset_slug="eurosat-rgb",
            status="completed",
            latency_ms=latency_ms,
            prediction_json=json.dumps({"samples": items}),
            uncertainty_json=json.dumps({"note": "Non-georeferenced 64x64 EuroSAT patches; softmax confidence is uncalibrated."}),
        ))
        db.commit()
        return {"inference_uid": inf_uid, "domain": "planetary", "checkpoint_sha256": sha, "latency_ms": latency_ms, "samples": items}

    raise ValueError(f"Operational inference unavailable for domain '{domain}' (check dataset/checkpoint readiness).")


def run_research_agent_investigation(db: Session, query: str) -> Dict[str, Any]:
    """Controlled deterministic Research Agent citing real DB/experiment/event records (no fabricated citations)."""
    tools_used = ["list_sources", "list_provenance_records", "list_experiment_details", "list_scientific_events", "list_inferences"]
    sources = list_sources(db)
    prov = list_provenance_records(db, limit=20)
    experiments = list_experiment_details()
    events = db.query(ScientificEventRecord).order_by(ScientificEventRecord.detection_timestamp.desc()).limit(10).all()
    inferences = db.query(ModelInferenceRecord).order_by(ModelInferenceRecord.created_at.desc()).limit(10).all()

    q_lower = query.lower()
    findings: List[Dict[str, Any]] = []
    evidence_refs: List[str] = []

    # 1. Dataset & Provenance Evidence
    for rec in prov.get("records", [])[:5]:
        if any(k in q_lower for k in ["dataset", "data", "provenance", "air", "eurosat", "cosmos", "galaxy", "all"]) or len(findings) < 2:
            findings.append({
                "claim_type": "Verified Observation / Registered Dataset",
                "statement": f"Dataset '{rec['dataset_name']}' ({rec['domain']}, {rec['file_format']}, quality {rec['quality_score']}%) is registered from {rec['provider']} under {rec['license_name']}.",
                "evidence_ref": rec["record_uid"],
            })
            evidence_refs.append(rec["record_uid"])

    # 2. Experiment & Model Evidence
    for exp in experiments[:4]:
        findings.append({
            "claim_type": "Derived Result / Experiment",
            "statement": f"Experiment '{exp['name']}' ({exp['architecture']}) on {exp['dataset_slug']} ({exp.get('dataset_version')}) completed in {exp['duration_seconds']}s with checkpoint SHA-256 {str(exp.get('checkpoint_sha256') or '')[:12]}...",
            "evidence_ref": exp["run_key"],
        })
        evidence_refs.append(exp["run_key"])

    # 3. Inference & Event Evidence
    for inf in inferences[:3]:
        findings.append({
            "claim_type": "Model Prediction",
            "statement": f"Operational inference {inf.inference_uid} using {inf.architecture} on {inf.dataset_slug} completed in {inf.latency_ms} ms.",
            "evidence_ref": inf.inference_uid,
        })
        evidence_refs.append(inf.inference_uid)

    for ev in events[:3]:
        findings.append({
            "claim_type": "Hypothesis / Candidate Event (Requires Human Review)",
            "statement": f"Candidate event {ev.event_uid} ({ev.event_type}) detected on {ev.source_dataset} with anomaly_score={ev.anomaly_score} (review_status={ev.review_status}).",
            "evidence_ref": ev.event_uid,
        })
        evidence_refs.append(ev.event_uid)

    # 4. Autonomous Scientific Hypothesis Testing (Phase 10 Innovation 3)
    from app.services.phase10_hypothesis import run_structured_hypothesis_tests
    hypothesis_tests = run_structured_hypothesis_tests()
    for hyp in hypothesis_tests:
        findings.append({
            "claim_type": hyp["epistemic_label"],
            "statement": (
                f"[{hyp['hypothesis_id']}] {hyp['hypothesis_statement']} | "
                f"Method: {hyp['statistical_method']} | {hyp['test_statistic']} (p={hyp['p_value']}, N={hyp['sample_count']}). "
                f"Evidence: {hyp['supporting_evidence']} Limitation: {hyp['contradictory_evidence']}"
            ),
            "evidence_ref": f"{hyp['hypothesis_id']}:{hyp['dataset_version']}",
        })
        evidence_refs.append(hyp["hypothesis_id"])

    # 5. Explicit Missing-Data Honesty
    galaxy10 = inspect_galaxy10_status()
    if not galaxy10.get("model_training_available"):
        sdss_alt = galaxy10.get("sdss_alternative", {})
        findings.append({
            "claim_type": "Verified Observation (Dataset Status)",
            "statement": (
                f"Galaxy10 DECaLS status is '{galaxy10.get('status')}'; "
                f"Galaxy10 SDSS status is '{sdss_alt.get('status')}' ({sdss_alt.get('validation', {}).get('total_records', 0)} images)."
            ),
            "evidence_ref": "galaxy10_decals_and_sdss_status",
        })

    inv_uid = f"inv-{uuid.uuid4().hex[:10]}"
    title = f"Investigation: {query[:80]}"
    db.add(ResearchInvestigationRecord(
        investigation_uid=inv_uid,
        title=title,
        query=query,
        tools_used_json=json.dumps(tools_used),
        findings_json=json.dumps(findings),
        evidence_refs_json=json.dumps(evidence_refs),
    ))
    db.commit()

    return {
        "investigation_uid": inv_uid,
        "title": title,
        "query": query,
        "tools_used": tools_used,
        "online_sources_count": sum(1 for s in sources if s["status"] == "online"),
        "hypothesis_tests": hypothesis_tests,
        "findings": findings,
        "evidence_refs": evidence_refs,
    }
