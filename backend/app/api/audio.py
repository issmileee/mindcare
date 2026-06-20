from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from app.services import audio_service
from app.core.config import settings
from app.core.security import require_any

router = APIRouter(dependencies=[Depends(require_any)])


@router.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):
    content_type = file.content_type or "audio/webm"
    data = await file.read()
    if not data:
        raise HTTPException(400, "Empty audio file")

    try:
        result = await audio_service.transcribe_audio(data, content_type)
    except Exception as e:
        raise HTTPException(500, f"Transcription failed: {str(e)}")

    return result


@router.get("/diarization-status")
async def diarization_status():
    """Check if diarization is configured and ready."""
    enabled = settings.DIARIZATION_ENABLED
    has_token = bool(settings.HF_TOKEN)
    return {
        "enabled": enabled,
        "hf_token_set": has_token,
        "ready": enabled and has_token,
        "message": (
            "Siap" if (enabled and has_token)
            else "HF_TOKEN belum diset di .env" if enabled
            else "Diarization dinonaktifkan"
        )
    }
