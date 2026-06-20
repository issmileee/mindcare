from fastapi import APIRouter, Depends
import psutil
import platform
from app.core.database import get_db
from app.services.rag_service import get_chroma
from app.services.llm_service import list_models
from app.core.config import settings
from app.core.security import require_admin

router = APIRouter(dependencies=[Depends(require_admin)])


@router.get("/stats")
async def get_stats():
    # System info
    mem = psutil.virtual_memory()
    cpu_percent = psutil.cpu_percent(interval=0.1)

    # GPU info via torch (optional)
    gpu_info = None
    try:
        import torch
        if torch.cuda.is_available():
            gpu_info = {
                "name": torch.cuda.get_device_name(0),
                "vram_total_gb": round(torch.cuda.get_device_properties(0).total_memory / 1e9, 1),
                "vram_used_gb": round(torch.cuda.memory_allocated(0) / 1e9, 2),
                "vram_reserved_gb": round(torch.cuda.memory_reserved(0) / 1e9, 2),
            }
    except Exception:
        pass

    # DB stats
    db = await get_db()
    try:
        async with db.execute("SELECT COUNT(*) FROM sessions") as c:
            session_count = (await c.fetchone())[0]
        async with db.execute("SELECT COUNT(*) FROM messages") as c:
            message_count = (await c.fetchone())[0]
        async with db.execute("SELECT COUNT(*) FROM documents") as c:
            doc_count = (await c.fetchone())[0]
        async with db.execute("SELECT COUNT(*) FROM patients") as c:
            patient_count = (await c.fetchone())[0]
        async with db.execute("SELECT COUNT(*) FROM doctors") as c:
            doctor_count = (await c.fetchone())[0]
        async with db.execute("SELECT COUNT(*) FROM appointments") as c:
            appointment_count = (await c.fetchone())[0]
    finally:
        await db.close()

    # ChromaDB chunk count
    chroma_count = 0
    try:
        collection = get_chroma()
        chroma_count = collection.count()
    except Exception:
        pass

    # Available Ollama models
    models = await list_models()

    return {
        "system": {
            "platform": platform.system(),
            "cpu_percent": cpu_percent,
            "ram_total_gb": round(mem.total / 1e9, 1),
            "ram_used_gb": round(mem.used / 1e9, 1),
            "ram_percent": mem.percent,
        },
        "gpu": gpu_info,
        "database": {
            "sessions": session_count,
            "messages": message_count,
            "documents": doc_count,
            "chunks": chroma_count,
            "patients": patient_count,
            "doctors": doctor_count,
            "appointments": appointment_count,
        },
        "config": {
            "default_model": settings.OLLAMA_DEFAULT_MODEL,
            "whisper_model": settings.WHISPER_MODEL,
            "rag_chunk_size": settings.RAG_CHUNK_SIZE,
            "rag_top_k": settings.RAG_TOP_K,
            "embedding_model": settings.EMBEDDING_MODEL,
        },
        "models": models,
    }
