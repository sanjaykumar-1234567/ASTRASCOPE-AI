from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import Boolean, DateTime, Float, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class DatasetRecord(Base):
    """Registered dataset metadata for Cosmic, Planetary, and Atmospheric domains."""

    __tablename__ = "datasets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    domain: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    source_type: Mapped[str] = mapped_column(String(50), nullable=False, default="sample")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="cataloged")
    description: Mapped[str] = mapped_column(Text, nullable=False)
    file_path: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ModelRegistration(Base):
    """Model registry entry. Phase 1 entries are architectural scaffolds without trained weights."""

    __tablename__ = "models"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    domain: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    framework: Mapped[str] = mapped_column(String(50), nullable=False)
    task_type: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="untrained_scaffold")
    description: Mapped[str] = mapped_column(Text, nullable=False)
    artifact_path: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ExperimentRun(Base):
    """Experiment tracking scaffold for future ML/DL training runs."""

    __tablename__ = "experiment_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    run_key: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    domain: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    model_slug: Mapped[str] = mapped_column(String(100), nullable=False)
    dataset_slug: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="planned")
    parameters_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PredictionRecord(Base):
    """Prediction audit log for future inference pipelines."""

    __tablename__ = "predictions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    domain: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    model_slug: Mapped[str] = mapped_column(String(100), nullable=False)
    input_summary_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    output_summary_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    is_simulated: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class SimulationConfig(Base):
    """Configuration for 3D visualization and scientific simulation modules."""

    __tablename__ = "simulation_configs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    visualization_type: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    config_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    is_illustrative: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ScientificAsset(Base):
    """Uploaded or generated 3D scientific asset metadata in the Asset Library."""

    __tablename__ = "scientific_assets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    asset_uid: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    format: Mapped[str] = mapped_column(String(16), nullable=False)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_path: Mapped[str] = mapped_column(String(400), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    source: Mapped[str] = mapped_column(String(200), nullable=False, default="User Upload")
    license_name: Mapped[str] = mapped_column(String(150), nullable=False, default="Unspecified")
    attribution: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    validation_status: Mapped[str] = mapped_column(String(40), nullable=False, default="valid")
    validation_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class SceneConfiguration(Base):
    """Saved 3D Model Studio scene configuration."""

    __tablename__ = "scene_configurations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    scene_uid: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    config_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ProceduralModelConfig(Base):
    """Saved procedural 3D generator configuration."""

    __tablename__ = "procedural_model_configs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    config_uid: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    generator_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    seed: Mapped[int] = mapped_column(Integer, nullable=False, default=42)
    parameters_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class DataSourceStatusRecord(Base):
    """Phase 6 scientific data source registry health and availability record."""

    __tablename__ = "data_source_status_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    source_id: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    domain: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    provider: Mapped[str] = mapped_column(String(160), nullable=False)
    endpoint_url: Mapped[str] = mapped_column(String(500), nullable=False)
    license_name: Mapped[str] = mapped_column(String(160), nullable=False)
    attribution: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="unverified")
    last_checked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    latency_ms: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    last_error: Mapped[str] = mapped_column(Text, nullable=False, default="")
    metadata_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")


class DatasetProvenanceRecord(Base):
    """Phase 6 Data Provenance Observatory record for real & ingested datasets/rasters/assets."""

    __tablename__ = "dataset_provenance_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    record_uid: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    domain: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    source: Mapped[str] = mapped_column(String(160), nullable=False)
    provider: Mapped[str] = mapped_column(String(160), nullable=False)
    dataset_name: Mapped[str] = mapped_column(String(220), nullable=False)
    license_name: Mapped[str] = mapped_column(String(160), nullable=False)
    acquisition_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    observation_period: Mapped[str] = mapped_column(String(160), nullable=False, default="Unspecified")
    geographic_coverage: Mapped[str] = mapped_column(String(200), nullable=False, default="Global / Non-georeferenced")
    spatial_resolution: Mapped[str] = mapped_column(String(120), nullable=False, default="N/A")
    temporal_resolution: Mapped[str] = mapped_column(String(120), nullable=False, default="N/A")
    crs: Mapped[str] = mapped_column(String(80), nullable=False, default="N/A")
    file_format: Mapped[str] = mapped_column(String(40), nullable=False, default="Unknown")
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    sha256_checksum: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    validation_status: Mapped[str] = mapped_column(String(40), nullable=False, default="pending")
    missing_data_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    quality_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    cache_status: Mapped[str] = mapped_column(String(40), nullable=False, default="cached")
    storage_path: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    processing_history_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")


class DigitalTwinConfig(Base):
    """Phase 6 Unified Scientific Digital Twin dataset-to-scene binding configuration."""

    __tablename__ = "digital_twin_configs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    twin_uid: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    target_module: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    config_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class IngestionJobRecord(Base):
    """Phase 6 background ingestion and validation job tracker."""

    __tablename__ = "ingestion_job_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    job_uid: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    job_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    source_id: Mapped[str] = mapped_column(String(80), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="queued")
    detail: Mapped[str] = mapped_column(Text, nullable=False, default="")
    result_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ResearchTrainingJob(Base):
    """Phase 7 background ML/DL training job tracker."""

    __tablename__ = "research_training_jobs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    job_uid: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    domain: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    task_name: Mapped[str] = mapped_column(String(80), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="queued")
    hyperparameters_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    result_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    error_message: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ModelPromotionRecord(Base):
    """Phase 7 Model Registry promotion state (candidate / staging / production)."""

    __tablename__ = "model_promotion_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    run_key: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    stage: Mapped[str] = mapped_column(String(32), nullable=False, default="candidate")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ScheduledAcquisitionJob(Base):
    """Phase 9 scheduled & manual live scientific data acquisition tracker."""

    __tablename__ = "scheduled_acquisition_jobs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    schedule_uid: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    source_id: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    interval_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="idle")
    last_run_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_success_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    items_acquired: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_error: Mapped[str] = mapped_column(Text, nullable=False, default="")
    provenance_mode: Mapped[str] = mapped_column(String(40), nullable=False, default="unverified")


class ModelInferenceRecord(Base):
    """Phase 9 automated AI inference execution log & persisted prediction."""

    __tablename__ = "model_inference_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    inference_uid: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    domain: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    run_key: Mapped[str] = mapped_column(String(120), nullable=False)
    architecture: Mapped[str] = mapped_column(String(120), nullable=False)
    checkpoint_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    dataset_slug: Mapped[str] = mapped_column(String(80), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="completed")
    latency_ms: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    prediction_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    uncertainty_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ScientificEventRecord(Base):
    """Phase 9 unified scientific event detection & review record."""

    __tablename__ = "scientific_event_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    event_uid: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    domain: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    event_type: Mapped[str] = mapped_column(String(80), nullable=False)
    detection_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    observation_period: Mapped[str] = mapped_column(String(160), nullable=False, default="Unspecified")
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    source_dataset: Mapped[str] = mapped_column(String(120), nullable=False)
    detection_method: Mapped[str] = mapped_column(String(120), nullable=False)
    model_version: Mapped[str] = mapped_column(String(120), nullable=False)
    anomaly_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    severity: Mapped[str] = mapped_column(String(32), nullable=False, default="candidate")
    evidence_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    review_status: Mapped[str] = mapped_column(String(32), nullable=False, default="unreviewed")


class ResearchInvestigationRecord(Base):
    """Phase 9 Scientific AI Research Agent traceable investigation report."""

    __tablename__ = "research_investigation_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    investigation_uid: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    query: Mapped[str] = mapped_column(Text, nullable=False)
    tools_used_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    findings_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    evidence_refs_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
