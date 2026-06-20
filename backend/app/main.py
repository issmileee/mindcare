from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from app.api import admin, audio, auth, chat, clinic, documents, sessions
from app.core.config import settings
from app.core.database import init_db

app = FastAPI(
    title="MindCare RAG API",
    description="Mental Health Clinic - Local AI Assistant",
    version="1.0.0"
)

_origins_raw = settings.ALLOWED_ORIGINS.strip()
_origins = ["*"] if _origins_raw == "*" else [o.strip() for o in _origins_raw.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=_origins_raw != "*",
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup_event():
    await init_db()


app.include_router(chat.router, prefix="/api/chat", tags=["Chat"])
app.include_router(documents.router, prefix="/api/documents", tags=["Documents"])
app.include_router(audio.router, prefix="/api/audio", tags=["Audio"])
app.include_router(sessions.router, prefix="/api/sessions", tags=["Sessions"])
app.include_router(admin.router, prefix="/api/admin", tags=["Admin"])
app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])
app.include_router(clinic.router, prefix="/api/clinic", tags=["Clinic"])


@app.get("/health")
async def health():
    return {"status": "ok"}


# ── Serve built React frontend ────────────────────────────────────────────────
_DIST = Path(__file__).parent.parent.parent / "frontend" / "dist"

if _DIST.exists():
    _assets = _DIST / "assets"
    if _assets.exists():
        app.mount("/assets", StaticFiles(directory=str(_assets)), name="static-assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str):
        # Serve the file directly if it exists (favicon, etc.)
        requested = _DIST / full_path
        if requested.exists() and requested.is_file():
            return FileResponse(str(requested))
        return FileResponse(str(_DIST / "index.html"))
