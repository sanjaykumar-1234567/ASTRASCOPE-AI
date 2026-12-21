import json
from sqlalchemy.orm import Session

from app.database.session import Base, engine
from app.models.entities import (
    DatasetRecord,
    ExperimentRun,
    ModelRegistration,
    SimulationConfig,
)


def init_db(db: Session) -> None:
    """Create database tables and seed initial Phase 1 reference metadata if empty."""
    Base.metadata.create_all(bind=engine)

    if db.query(DatasetRecord).count() == 0:
        db.add_all(
            [
                DatasetRecord(
                    slug="cosmic-sample-ephemeris",
                    name="Illustrative Solar System & Celestial Catalog",
                    domain="cosmic",
                    source_type="sample",
                    status="available_sample",
                    description=(
                        "Scaled illustrative orbital parameters and reference metadata for "
                        "the 3D Celestial Explorer proof of concept."
                    ),
                    file_path="data/samples/celestial_bodies.json",
                ),
                DatasetRecord(
                    slug="planetary-sample-sites",
                    name="Earth Observation Reference Landmarks",
                    domain="planetary",
                    source_type="sample",
                    status="available_sample",
                    description=(
                        "Sample geographic coordinates for observatories, climate stations, "
                        "and environmental monitoring regions."
                    ),
                    file_path="data/samples/earth_sites.json",
                ),
                DatasetRecord(
                    slug="planetary-sample-orbits",
                    name="Sample Satellite Orbital Trajectories",
                    domain="planetary",
                    source_type="sample",
                    status="available_sample",
                    description=(
                        "Synthetic Keplerian/circular orbital sample tracks for Phase 1 "
                        "CesiumJS satellite trajectory visualization."
                    ),
                    file_path="data/samples/sample_orbits.json",
                ),
                DatasetRecord(
                    slug="atmospheric-sample-shells",
                    name="Standard Atmosphere Reference Profile",
                    domain="atmospheric",
                    source_type="sample",
                    status="available_sample",
                    description=(
                        "Reference altitude bands and illustrative wind-field parameters for "
                        "the 3D Atmospheric Visualization."
                    ),
                    file_path="data/samples/atmosphere_layers.json",
                ),
            ]
        )

    if db.query(ModelRegistration).count() == 0:
        db.add_all(
            [
                ModelRegistration(
                    slug="cosmic-morphology-cnn",
                    name="Galaxy Morphology Classifier (Scaffold)",
                    domain="cosmic",
                    framework="pytorch",
                    task_type="image_classification",
                    status="untrained_scaffold",
                    description=(
                        "Architectural placeholder for Phase 2 celestial morphology "
                        "classification. No weights trained in Phase 1."
                    ),
                    artifact_path="models/cosmic/",
                ),
                ModelRegistration(
                    slug="planetary-landcover-unet",
                    name="Land-Cover Change Detector (Scaffold)",
                    domain="planetary",
                    framework="pytorch",
                    task_type="semantic_segmentation",
                    status="untrained_scaffold",
                    description=(
                        "Architectural placeholder for Phase 2 multi-spectral satellite "
                        "land-cover segmentation. No weights trained in Phase 1."
                    ),
                    artifact_path="models/planetary/",
                ),
                ModelRegistration(
                    slug="atmospheric-aqi-xgb",
                    name="Atmospheric AQI & Wind Forecaster (Scaffold)",
                    domain="atmospheric",
                    framework="xgboost",
                    task_type="time_series_regression",
                    status="untrained_scaffold",
                    description=(
                        "Architectural placeholder for Phase 2 air quality and wind "
                        "forecasting. No weights trained in Phase 1."
                    ),
                    artifact_path="models/atmospheric/",
                ),
            ]
        )

    if db.query(ExperimentRun).count() == 0:
        db.add_all(
            [
                ExperimentRun(
                    run_key="phase1-baseline-cosmic-plan",
                    name="Phase 2 Baseline: Celestial Classification Setup",
                    domain="cosmic",
                    model_slug="cosmic-morphology-cnn",
                    dataset_slug="cosmic-sample-ephemeris",
                    status="planned",
                    parameters_json=json.dumps({"target_phase": "phase_2", "epochs": 0}),
                    notes="Planned experiment slot. No training executed in Phase 1.",
                ),
                ExperimentRun(
                    run_key="phase1-baseline-planetary-plan",
                    name="Phase 2 Baseline: Land-Cover Segmentation Setup",
                    domain="planetary",
                    model_slug="planetary-landcover-unet",
                    dataset_slug="planetary-sample-sites",
                    status="planned",
                    parameters_json=json.dumps({"target_phase": "phase_2", "epochs": 0}),
                    notes="Planned experiment slot. No training executed in Phase 1.",
                ),
            ]
        )

    if db.query(SimulationConfig).count() == 0:
        db.add_all(
            [
                SimulationConfig(
                    slug="earth-globe-cesium",
                    name="Interactive 3D Earth (CesiumJS)",
                    visualization_type="earth",
                    is_illustrative=False,
                    config_json=json.dumps(
                        {
                            "engine": "cesiumjs",
                            "default_imagery": "osm",
                            "fallback_imagery": "grid",
                            "requires_api_key": False,
                        }
                    ),
                ),
                SimulationConfig(
                    slug="celestial-explorer-r3f",
                    name="3D Celestial Explorer (React Three Fiber)",
                    visualization_type="celestial",
                    is_illustrative=True,
                    config_json=json.dumps(
                        {
                            "engine": "threejs-r3f-drei",
                            "scale_mode": "illustrative_non_ephemeris",
                            "bodies_count": 7,
                        }
                    ),
                ),
                SimulationConfig(
                    slug="atmospheric-shells-r3f",
                    name="Atmospheric Visualization (React Three Fiber)",
                    visualization_type="atmosphere",
                    is_illustrative=True,
                    config_json=json.dumps(
                        {
                            "engine": "threejs-r3f",
                            "layers": ["troposphere", "stratosphere", "mesosphere", "thermosphere"],
                            "particle_mode": "illustrative_wind_stream",
                        }
                    ),
                ),
                SimulationConfig(
                    slug="satellite-orbits-cesium",
                    name="Satellite Orbit Visualization (CesiumJS)",
                    visualization_type="satellite",
                    is_illustrative=True,
                    config_json=json.dumps(
                        {
                            "engine": "cesiumjs",
                            "tracking_mode": "sample_orbital_trajectories",
                            "live_tle_enabled": False,
                        }
                    ),
                ),
            ]
        )

    # Reconcile verified trained Cosmic Galaxy10 SDSS checkpoints without altering the DECaLS scaffold
    from pathlib import Path
    repo_root = Path(__file__).resolve().parents[3]
    existing_slugs = {m.slug for m in db.query(ModelRegistration).all()}
    reconcile_models = [
        (
            "cosmic-vit-sdss",
            "CosmicViTBaseline (Galaxy10 SDSS)",
            "image_classification",
            "trained_baseline",
            "ViT-3L-4H trained on real Galaxy10 SDSS (21,785 images; 1,600 train / 400 test baseline: 35.75% acc, 0.1181 macro F1).",
            str(repo_root / "models" / "cosmic" / "cosmic_vit_sdss_42.pt"),
        ),
        (
            "cosmic-convae-sdss",
            "CosmicConvAutoencoder (Galaxy10 SDSS)",
            "unsupervised_anomaly_detection",
            "trained_unsupervised",
            "Convolutional Autoencoder (32-dim latent) trained on real Galaxy10 SDSS (mean MSE 0.01032, p95=0.02328).",
            str(repo_root / "models" / "cosmic" / "cosmic_convae_sdss_42.pt"),
        ),
    ]
    for slug, name, task_type, status, desc, ckpt_path in reconcile_models:
        if slug not in existing_slugs and Path(ckpt_path).exists():
            db.add(
                ModelRegistration(
                    slug=slug,
                    name=name,
                    domain="cosmic",
                    framework="pytorch",
                    task_type=task_type,
                    status=status,
                    description=desc,
                    artifact_path=ckpt_path,
                )
            )

    db.commit()
