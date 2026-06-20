# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

## Architecture Overview

MindCare is a local AI-powered mental health clinic assistant using **RAG (Retrieval-Augmented Generation)** architecture:

### Backend Structure (`/backend/app/`)
- **FastAPI** server exposing REST/SSE endpoints for chat, document management, audio transcription, sessions history, and admin dashboard
- **Core modules**:
  - `core/config.py`: Settings loaded from `.env`
  - `core/database.py`: SQLite session storage using `aiosqlite`
- **API routes** (`api/`):
  - `chat.py`: SSE streaming chat endpoint with RAG retrieval
  - `documents.py`: PDF/DOCX/TXT upload & ChromaDB ingestion
  - `audio.py`: Whisper transcription for audio recordings
  - `sessions.py`: SQLite conversation history management
  - `admin.py`: System stats dashboard
- **Services** (`services/`):
  - `rag_service.py`: Singleton-based ChromaDB client + SentenceTransformer embeddings + recursive text chunking
  - `llm_service.py`: Ollama streaming integration (gemma3:12b / qwen2.5:7b)
  - `audio_service.py`: Whisper local transcription service

### Frontend Structure (`/frontend/src/`)
- **React** SPA with Zustand state management
- Main components:
  - `ChatPage.jsx`: Streaming chat UI with RAG source citations + audio recorder toggle
  - `DocumentsPage.jsx`: Knowledge base upload interface
  - `AdminPage.jsx`: System stats dashboard
- Shared components in `/components/`

### Data Flow
1. User uploads documents → `rag_service.py` chunks text → embeddings via `SentenceTransformer` → stores to **ChromaDB** (local)
2. Chat query → embeds question → retrieves top-K similar chunks from ChromaDB → sends to Ollama via `/api/generate`
3. Ollama streams response back via SSE (`response: ...\n\ndata:...`) → Frontend renders markdown with sources
4. Audio recording captured via browser `MediaRecorder` API → blob sent to `/api/audio/transcribe` → Whisper transcribes locally

---

## Development Commands

### Backend (WSL2)
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev  # Opens http://localhost:5173
```

### Ollama Setup (Windows)
```bash
ollama pull gemma3:12b
ollama pull qwen2.5:7b
# Run locally to serve on localhost:11434
```

### Testing Single Test
```bash
cd backend && source venv/bin/activate && pytest tests/test_file.py -v -k "test_name"
```

---

## Key Configuration Files

### `.env` (backend/app/core/config.py)
- `OLLAMA_BASE_URL`: Ollama server URL (default: http://localhost:11434)
- `OLLAMA_DEFAULT_MODEL`: Primary LLM model
- `WHISPER_MODEL`: tiny|base|small|medium for Whisper transcription
- `RAG_CHUNK_SIZE`: Text chunk size for document splitting
- `RAG_TOP_K`: Number of retrieved chunks per query
- `CHROMA_PERSIST_DIR`: Path to ChromaDB persistence folder

### Project Structure Summary
```
mindcare/
├── backend/app/
│   ├── main.py              # FastAPI entrypoint with routers
│   ├── api/                 # Chat, documents, audio, sessions, admin routes
│   └── services/            # RAG, LLM, audio services
└── frontend/src/
    ├── pages/               # ChatPage, DocumentsPage, AdminPage
    └── components/          # Reusable UI components
```

---

## Important Notes for Development

- **All data is local**: SQLite + ChromaDB stored locally; no external server calls except Ollama
- **CUDA on WSL2**: Install PyTorch with CUDA 12.1 first (`pip install torch --index-url https://download.pytorch.org/whl/cu121`)
- **VRAM Management** (8GB RTX 5070): Run only one model at a time via Ollama
- **Audio transcription**: Whisper runs locally; blob sent to `/api/audio/transcribe`

---

## API Endpoints Overview

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/chat/stream` | POST | SSE chat with RAG retrieval |
| `/api/documents/upload` | POST | Upload PDF/DOCX/TXT files |
| `/api/documents/list` | GET | List uploaded documents |
| `/api/sessions` | GET/POST | Create/list conversation history |
| `/api/admin/stats` | GET | System metrics (GPU, memory) |

---

## Common Tasks

### Clear ChromaDB cache and restart:
```bash
cd backend && source venv/bin/activate
# Remove ChromaDB persistence folder if needed
rm -rf ~/.cache/chroma/*  # or custom CHROMA_PERSIST_DIR
uvicorn app.main:app --reload
```

### Add new document to knowledge base:
1. Upload via `/api/documents/upload` POST request
2. Service automatically chunks text and creates embeddings
3. Available for RAG queries immediately
