# AGENTS.md

This file provides guidance to agents when working with code in this repository.

---

## Build & Test Commands

### Backend (FastAPI + Python)
```bash
cd backend
python3 -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend (Vite + React)
```bash
cd frontend
npm install
npm run dev  # http://localhost:5173
npm run build
```

### Single Test (pytest)
```bash
cd backend && source venv/bin/activate && pytest tests/test_file.py -v -k "test_name"
```

---

## Architecture Gotchas

### Singleton Services (Critical!)
- `rag_service.py`: `_chroma_client`, `_collection`, `_embedder` are **global singletons**
- `llm_service.py`: Ollama client is also a singleton
- **Never** import these modules twice in parallel without proper cleanup
- Always call `await db.close()` after database operations (see `chat.py`)

### Hash-Based Authentication
- Passwords use **SHA256 only** (`sha256(password.encode("utf-8"))`)
- **No salt, no pepper, no bcrypt** - this is a security limitation
- Default credentials in `database.py`:
  - `dokter` / `dokter123` (doctor role)
  - `admin` / `admin123` (clinic_admin role)

### ChromaDB Persistence
- ChromaDB stores at `./backend/data/chroma/` (configurable via `CHROMA_PERSIST_DIR`)
- Collection name is fixed: `mindcare_docs`
- Documents are chunked with IDs like `{doc_id}__chunk_{i}`
- Deleting documents requires calling `collection.delete(where={"doc_id": doc_id})`

---

## Frontend Routing (Non-Standard)
- **No router library** - uses URL hash routing via `window.location.hash`
- Page changes via `window.location.hash = 'page-name'`
- `App.jsx` reads hash on mount and navigates to appropriate page
- **No SPA refresh protection** - hash changes trigger navigation

---

## State Management
- Uses **Zustand** (`zustand` package)
- Single store: `frontend/src/stores/appStore.js`
- No Redux, no Context API for global state

---

## File Upload & Processing
- Max file size: **50MB** (`MAX_FILE_SIZE_MB`)
- Supported: PDF, DOCX, TXT
- Text extraction uses `PyMuPDF` (fitz) for PDFs, `python-docx` for DOCX
- Empty text extraction raises `ValueError("No text could be extracted from document")`

---

## RAG Configuration
- Chunk size: 512 tokens, overlap: 64 tokens
- Embedding model: `all-MiniLM-L6-v2` (SentenceTransformer)
- Top-K retrieval: 5 chunks per query
- All local - no external API calls except Ollama

---

## Speaker Diarization
- Enabled by default (`DIARIZATION_ENABLED: True`)
- Uses `pyannote.audio` with Hugging Face token (optional)
- Configurable speaker count: 1-2 speakers (`DIARIZATION_MIN/SPEAKERS`)
