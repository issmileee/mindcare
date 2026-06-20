import whisper
import tempfile
import os
import logging
import numpy as np
from app.core.config import settings

logger = logging.getLogger(__name__)

_whisper_model = None
_diarization_pipeline = None


def get_whisper():
    global _whisper_model
    if _whisper_model is None:
        logger.info(f"Loading Whisper model: {settings.WHISPER_MODEL}")
        _whisper_model = whisper.load_model(settings.WHISPER_MODEL)
    return _whisper_model


def get_diarization_pipeline():
    """Load pyannote diarization pipeline (lazy, singleton)."""
    global _diarization_pipeline
    if _diarization_pipeline is None:
        if not settings.HF_TOKEN:
            raise RuntimeError("HF_TOKEN belum diset di .env")
        from pyannote.audio import Pipeline
        import torch
        logger.info("Loading pyannote speaker diarization pipeline...")
        _diarization_pipeline = Pipeline.from_pretrained(
            "pyannote/speaker-diarization-3.1",
            use_auth_token=settings.HF_TOKEN
        )
        if torch.cuda.is_available():
            _diarization_pipeline.to(torch.device("cuda"))
            logger.info("Diarization pipeline loaded on CUDA")
        else:
            logger.info("Diarization pipeline loaded on CPU")
    return _diarization_pipeline


def _save_temp(audio_bytes: bytes, content_type: str) -> str:
    ext = ".webm"
    if "wav" in content_type:
        ext = ".wav"
    elif "mp4" in content_type or "m4a" in content_type:
        ext = ".mp4"
    elif "ogg" in content_type:
        ext = ".ogg"
    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(audio_bytes)
        return tmp.name


async def transcribe_audio(audio_bytes: bytes, content_type: str = "audio/webm") -> dict:
    """
    Transcribe audio. Returns dict:
    {
      "text": str,                     # full transcript
      "has_diarization": bool,
      "segments": [                    # only if diarization succeeded
        {"speaker": "SPEAKER_00", "start": 0.0, "end": 5.2, "text": "..."},
        ...
      ],
      "num_speakers": int
    }
    """
    tmp_path = _save_temp(audio_bytes, content_type)
    try:
        # --- Case 1: Diarization enabled + token available ---
        if settings.DIARIZATION_ENABLED and settings.HF_TOKEN:
            try:
                return await _transcribe_with_diarization(tmp_path)
            except Exception as e:
                logger.warning(f"Diarization failed, falling back to plain transcription: {e}")

        # --- Case 2: Plain Whisper (no speaker labels) ---
        return _transcribe_plain(tmp_path)
    finally:
        os.unlink(tmp_path)


def _transcribe_plain(audio_path: str) -> dict:
    """Whisper only — no speaker labels."""
    model = get_whisper()
    result = model.transcribe(audio_path, language="id", task="transcribe")
    text = result.get("text", "").strip()
    return {
        "text": text,
        "has_diarization": False,
        "segments": [],
        "num_speakers": 1
    }


async def _transcribe_with_diarization(audio_path: str) -> dict:
    """
    1. Run pyannote diarization → get (start, end, speaker) segments
    2. Load full audio as numpy array (Whisper's 16kHz float32)
    3. For each segment, slice audio → transcribe with Whisper
    4. Merge consecutive segments from same speaker
    """
    pipeline = get_diarization_pipeline()
    model = get_whisper()

    # --- Step 1: Diarization ---
    diarization = pipeline(
        audio_path,
        min_speakers=settings.DIARIZATION_MIN_SPEAKERS,
        max_speakers=settings.DIARIZATION_MAX_SPEAKERS
    )

    raw_segments = []
    for turn, _, speaker in diarization.itertracks(yield_label=True):
        raw_segments.append({
            "speaker": speaker,
            "start": round(turn.start, 2),
            "end": round(turn.end, 2)
        })

    if not raw_segments:
        return _transcribe_plain(audio_path)

    # --- Step 2: Load full audio as numpy (16kHz) ---
    full_audio = whisper.load_audio(audio_path)  # float32, 16000 Hz
    sr = 16000

    # --- Step 3: Transcribe each segment ---
    transcribed = []
    for seg in raw_segments:
        start_i = int(seg["start"] * sr)
        end_i = int(seg["end"] * sr)
        chunk = full_audio[start_i:end_i]

        # Skip very short chunks (< 0.5s) — usually noise
        if len(chunk) < sr * 0.5:
            continue

        # Whisper needs float32 array
        result = model.transcribe(chunk, language="id", task="transcribe")
        text = result.get("text", "").strip()
        if text:
            transcribed.append({
                "speaker": seg["speaker"],
                "start": seg["start"],
                "end": seg["end"],
                "text": text
            })

    # --- Step 4: Merge consecutive same-speaker segments ---
    merged = _merge_segments(transcribed)

    # Collect unique speakers
    speakers = list(dict.fromkeys(s["speaker"] for s in merged))
    full_text = "\n".join(f"[{s['speaker']}] {s['text']}" for s in merged)

    return {
        "text": full_text,
        "has_diarization": True,
        "segments": merged,
        "num_speakers": len(speakers)
    }


def _merge_segments(segments: list[dict]) -> list[dict]:
    """Merge consecutive segments from the same speaker."""
    if not segments:
        return []
    merged = [segments[0].copy()]
    for seg in segments[1:]:
        last = merged[-1]
        if seg["speaker"] == last["speaker"] and seg["start"] - last["end"] < 1.5:
            last["end"] = seg["end"]
            last["text"] = last["text"] + " " + seg["text"]
        else:
            merged.append(seg.copy())
    return merged
