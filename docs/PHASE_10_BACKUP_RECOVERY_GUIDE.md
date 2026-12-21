# ASTRASCOPE AI — Phase 10 Backup & Recovery Guide

## 1. SQLite Database Backup (Online Safe Copy)
Verified via `test_sqlite_backup_and_restore_integrity()` using Python `sqlite3.Connection.backup()`:
```powershell
cd backend
.\.venv\Scripts\python.exe -c "import sqlite3; src=sqlite3.connect('astrascope.db'); dst=sqlite3.connect('astrascope_backup.db'); src.backup(dst); dst.close(); src.close()"
```

## 2. Critical Directories to Back Up
- `backend/astrascope.db` (all Phase 1–9 metadata, provenance, schedules, inferences, events, investigations)
- `models/` (all trained `.pt` and `.json` checkpoints)
- `experiments/runs/` (all immutable JSON experiment manifests)
- `data/` (raw, processed, geospatial, live acquisitions, and 3D assets)

## 3. Recovery
Stop the FastAPI server, restore `astrascope.db` and `models/` + `experiments/runs/`, restart `uvicorn`, and run `GET /api/v7/workbench/overview` to confirm checkpoint SHA-256 verification.
