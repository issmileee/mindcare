# Debug Mode Rules

## Database Connection Leaks
- `get_db()` returns async context - **always** call `await db.close()` in `finally` blocks
- Connection leaks exhaust SQLite pool silently

## ChromaDB Persistence Location
- ChromaDB stores at `./backend/data/chroma/` (configurable via `CHROMA_PERSIST_DIR`)
- Collection name is fixed: `mindcare_docs`
- To clear cache: remove `./backend/data/chroma/` folder

## Document Ingestion Error Handling
- `extract_text()` raises `ValueError("No text could be extracted from document")` for empty files
- `ingest_document()` raises `ValueError("Document produced no chunks")` if splitter yields nothing
- Catch these specifically, not generic exceptions

## Speaker Diarization Debugging
- Enabled by default (`DIARIZATION_ENABLED: True`)
- Uses `pyannote.audio` with Hugging Face token (optional)
- To disable: set `DIARIZATION_ENABLED: False` in `.env`
- Configurable speaker count: 1-2 speakers (`DIARIZATION_MIN/SPEAKERS`)

## Audio Transcription Flow
- Audio recording captured via browser `MediaRecorder` API → blob sent to `/api/audio/transcribe`
- Whisper runs locally; check `backend/server.out.log` for transcription errors
