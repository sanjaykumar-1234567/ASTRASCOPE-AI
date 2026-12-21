from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import router as api_router
from app.api.phase2_routes import router as phase2_router
from app.api.phase3_routes import router as phase3_router
from app.api.phase4_routes import router as phase4_router
from app.api.phase5_routes import router as phase5_router
from app.api.phase6_routes import router as phase6_router
from app.api.phase7_routes import router as phase7_router
from app.api.phase8_routes import router as phase8_router
from app.api.phase9_routes import router as phase9_router
from app.api.telemetry import telemetry_ws_router
from app.core.config import get_settings
from app.database.seed import init_db
from app.database.session import SessionLocal


@asynccontextmanager
async def lifespan(_: FastAPI):
    db = SessionLocal()
    try:
        init_db(db)
    finally:
        db.close()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        description=settings.app_tagline,
        version=settings.app_version,
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_: Request, exc: Exception) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content={"detail": "Internal server error", "error": str(exc)},
        )

    app.include_router(api_router)
    app.include_router(phase2_router)
    app.include_router(phase3_router)
    app.include_router(phase4_router)
    app.include_router(phase5_router)
    app.include_router(phase6_router)
    app.include_router(phase7_router)
    app.include_router(phase8_router)
    app.include_router(phase9_router)
    app.include_router(telemetry_ws_router)
    return app


app = create_app()
