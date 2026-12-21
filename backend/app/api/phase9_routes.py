import json
from typing import Any, Dict, Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.entities import (
    DatasetProvenanceRecord,
    ModelInferenceRecord,
    ResearchInvestigationRecord,
    ScheduledAcquisitionJob,
    ScientificEventRecord,
)
from app.services.phase9_operations import (
    audit_all_datasets_and_gaps,
    ensure_schedules_seeded,
    run_automated_inference,
    run_live_acquisition,
    run_research_agent_investigation,
)
from app.services.source_registry import list_sources

router = APIRouter(prefix="/api/v9", tags=["astrascope-v9-phase9"])


class InferenceRequest(BaseModel):
    domain: Literal["atmospheric", "planetary", "cosmic"]


class EventReviewRequest(BaseModel):
    review_status: Literal["acknowledged", "false_positive", "confirmed", "unreviewed"]


class AgentQueryRequest(BaseModel):
    query: str = Field(..., min_length=3, max_length=500)


@router.get("/datasets/audit")
def get_datasets_audit() -> Dict[str, Any]:
    return audit_all_datasets_and_gaps()


@router.get("/operations/overview")
def get_operations_overview(db: Session = Depends(get_db)) -> Dict[str, Any]:
    ensure_schedules_seeded(db)
    sources = list_sources(db)
    schedules = db.query(ScheduledAcquisitionJob).order_by(ScheduledAcquisitionJob.source_id).all()
    inferences = db.query(ModelInferenceRecord).order_by(ModelInferenceRecord.created_at.desc()).limit(20).all()
    events = db.query(ScientificEventRecord).order_by(ScientificEventRecord.detection_timestamp.desc()).limit(30).all()
    prov_rows = db.query(DatasetProvenanceRecord).all()
    total_storage = sum(int(r.file_size_bytes or 0) for r in prov_rows)

    return {
        "sources": sources,
        "schedules": [
            {
                "schedule_uid": s.schedule_uid,
                "source_id": s.source_id,
                "interval_minutes": s.interval_minutes,
                "enabled": s.enabled,
                "status": s.status,
                "last_run_at": s.last_run_at.isoformat() if s.last_run_at else None,
                "last_success_at": s.last_success_at.isoformat() if s.last_success_at else None,
                "items_acquired": s.items_acquired,
                "last_error": s.last_error,
                "provenance_mode": s.provenance_mode,
            }
            for s in schedules
        ],
        "inference_count": db.query(ModelInferenceRecord).count(),
        "recent_inferences": [
            {
                "inference_uid": i.inference_uid,
                "domain": i.domain,
                "architecture": i.architecture,
                "checkpoint_sha256": i.checkpoint_sha256,
                "dataset_slug": i.dataset_slug,
                "status": i.status,
                "latency_ms": i.latency_ms,
                "prediction": json.loads(i.prediction_json or "{}"),
                "created_at": i.created_at.isoformat() if i.created_at else None,
            }
            for i in inferences
        ],
        "event_count": db.query(ScientificEventRecord).count(),
        "events": [
            {
                "event_uid": e.event_uid,
                "domain": e.domain,
                "event_type": e.event_type,
                "detection_timestamp": e.detection_timestamp.isoformat() if e.detection_timestamp else None,
                "observation_period": e.observation_period,
                "latitude": e.latitude,
                "longitude": e.longitude,
                "source_dataset": e.source_dataset,
                "detection_method": e.detection_method,
                "model_version": e.model_version,
                "anomaly_score": e.anomaly_score,
                "confidence": e.confidence,
                "severity": e.severity,
                "review_status": e.review_status,
                "evidence": json.loads(e.evidence_json or "{}"),
            }
            for e in events
        ],
        "total_storage_bytes": total_storage,
    }


@router.post("/schedules/{source_id}/run")
def trigger_scheduled_acquisition(source_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    return run_live_acquisition(db, source_id)


@router.post("/inference/run")
def trigger_automated_inference(req: InferenceRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    try:
        return run_automated_inference(db, req.domain)
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/events/{event_uid}/review")
def review_scientific_event(
    event_uid: str,
    req: EventReviewRequest,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    ev = db.query(ScientificEventRecord).filter(ScientificEventRecord.event_uid == event_uid).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")
    ev.review_status = req.review_status
    db.commit()
    return {"event_uid": ev.event_uid, "review_status": ev.review_status}


@router.post("/agent/investigate")
def investigate_with_agent(req: AgentQueryRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    return run_research_agent_investigation(db, req.query)


@router.get("/agent/investigations")
def list_agent_investigations(db: Session = Depends(get_db)) -> Dict[str, Any]:
    rows = db.query(ResearchInvestigationRecord).order_by(ResearchInvestigationRecord.created_at.desc()).limit(20).all()
    return {
        "total": len(rows),
        "investigations": [
            {
                "investigation_uid": r.investigation_uid,
                "title": r.title,
                "query": r.query,
                "tools_used": json.loads(r.tools_used_json or "[]"),
                "findings": json.loads(r.findings_json or "[]"),
                "evidence_refs": json.loads(r.evidence_refs_json or "[]"),
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ],
    }
