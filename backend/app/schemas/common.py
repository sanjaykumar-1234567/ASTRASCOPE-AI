from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    database_connected: bool
    timestamp: datetime


class DomainSummary(BaseModel):
    id: str
    name: str
    description: str
    phase_status: str


class MetadataResponse(BaseModel):
    name: str
    tagline: str
    version: str
    phase: str
    environment: str
    websocket_ready: bool
    websocket_endpoint: str
    domains: List[DomainSummary]


class DatasetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    name: str
    domain: str
    source_type: str
    status: str
    description: str
    file_path: Optional[str] = None
    created_at: datetime


class ModelOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    name: str
    domain: str
    framework: str
    task_type: str
    status: str
    description: str
    artifact_path: Optional[str] = None
    created_at: datetime


class ExperimentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    run_key: str
    name: str
    domain: str
    model_slug: str
    dataset_slug: str
    status: str
    parameters: Dict[str, Any]
    notes: str
    created_at: datetime


class VisualizationConfigOut(BaseModel):
    slug: str
    name: str
    visualization_type: str
    is_illustrative: bool
    config: Dict[str, Any]
    updated_at: datetime


class VisualizationConfigCollection(BaseModel):
    items: List[VisualizationConfigOut]
    note: str
