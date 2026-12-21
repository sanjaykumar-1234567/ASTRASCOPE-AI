# ASTRASCOPE AI — Phase 10 Deployment Guide

## 1. Backend Startup (Local / Single-Node Production)
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
Health check: `GET http://127.0.0.1:8000/api/v1/health`

## 2. Frontend Production Build & Preview
```powershell
cd frontend
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

## 3. Environment Variables
- `ASTRASCOPE_CORS_ORIGINS`: Comma-separated allowed origins (e.g. `http://127.0.0.1:5173`).
- `VITE_API_BASE_URL`: Backend API v1 URL (default `http://127.0.0.1:8000/api/v1`).
- `VITE_CESIUM_ION_TOKEN` (optional): Cesium ion token; platform works keyless via OSM/GIBS fallback.

No cloud deployment was claimed or executed; this guide covers verified local/on-premise execution.
