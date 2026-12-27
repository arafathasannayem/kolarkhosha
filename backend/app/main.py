import logging
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db
from .middleware import add_security_middleware
from .routers import admin, auth, products, reports, seller, uploads, users

logger = logging.getLogger("kolarkhosha")

FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"


def create_app() -> FastAPI:
    app = FastAPI(title="Kolarkhosha API", version="1.0.0")

    app.add_middleware(GZipMiddleware, minimum_size=500)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type"],
    )
    add_security_middleware(app)

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request, exc: RequestValidationError):
        errors = exc.errors()
        first = errors[0] if errors else {}
        location = ".".join(str(part) for part in first.get("loc", []) if part != "body")
        message = first.get("msg", "Invalid input")
        detail = f"{location}: {message}" if location else message
        return JSONResponse(
            status_code=422,
            content={"detail": detail, "errors": jsonable_encoder(errors)},
        )

    @app.exception_handler(IntegrityError)
    async def integrity_exception_handler(request, exc: IntegrityError):
        logger.warning("Database integrity error: %s", exc)
        return JSONResponse(status_code=409, content={"detail": "Request conflicts with existing data"})

    @app.exception_handler(SQLAlchemyError)
    async def sqlalchemy_exception_handler(request, exc: SQLAlchemyError):
        logger.exception("Database error")
        return JSONResponse(status_code=500, content={"detail": "Internal server error"})

    @app.get("/api/health", tags=["health"])
    def health(db: Session = Depends(get_db)):
        try:
            db.execute(text("SELECT 1"))
        except SQLAlchemyError:
            return JSONResponse(
                status_code=503,
                content={"status": "unhealthy", "detail": "Database unavailable"},
            )
        return {"status": "ok"}

    app.include_router(auth.router, prefix="/api")
    app.include_router(users.router, prefix="/api")
    app.include_router(products.router, prefix="/api")
    app.include_router(reports.router, prefix="/api")
    app.include_router(uploads.router, prefix="/api")
    app.include_router(seller.router, prefix="/api")
    app.include_router(admin.router, prefix="/api")

    if FRONTEND_DIST.exists():
        assets_dir = FRONTEND_DIST / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa_fallback(full_path: str):
        if full_path.startswith("api"):
            raise HTTPException(status_code=404, detail="Not found")
        dist_root = FRONTEND_DIST.resolve()
        if full_path:
            candidate = (dist_root / full_path).resolve()
            if dist_root in candidate.parents and candidate.is_file():
                return FileResponse(candidate)
        index_file = dist_root / "index.html"
        if index_file.is_file():
            return FileResponse(index_file)
        return JSONResponse(status_code=404, content={"detail": "Frontend build not found"})

    return app


app = create_app()
