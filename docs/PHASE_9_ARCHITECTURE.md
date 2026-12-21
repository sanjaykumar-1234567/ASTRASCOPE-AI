# ASTRASCOPE AI — Phase 9 Architecture

Phase 9 operationalizes Phases 1–8 into a unified scientific intelligence platform:
- **Database Entities (`backend/app/models/entities.py`)**: `ScheduledAcquisitionJob`, `ModelInferenceRecord`, `ScientificEventRecord`, `ResearchInvestigationRecord`.
- **Operations Engine (`backend/app/services/phase9_operations.py`)**: Live provider acquisition orchestration, verified-checkpoint inference, candidate event generation & human review, dataset gap auditing, and controlled Research Agent investigations.
- **API Layer (`backend/app/api/phase9_routes.py`, `/api/v9/*`)**: Mounted alongside `/api/v1/*` through `/api/v8/*`.
- **Frontend (32 Total Modules)**: Added `ResearchAgentView.tsx` (31st) and `OperationalCenterView.tsx` (32nd), preserving all 30 existing modules, URL hash routing, lazy loading, and error boundaries.
