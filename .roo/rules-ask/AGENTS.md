# Ask Mode Rules

## Frontend Routing (Non-Standard)
- **No router library** - uses URL hash routing via `window.location.hash`
- Page changes via `window.location.hash = 'page-name'`
- `App.jsx` reads hash on mount and navigates to appropriate page
- **No SPA refresh protection** - hash changes trigger navigation

## State Management
- Uses **Zustand** (`zustand` package)
- Single store: `frontend/src/stores/appStore.js`
- No Redux, no Context API for global state

## File Upload & Processing
- Max file size: **50MB** (`MAX_FILE_SIZE_MB`)
- Supported: PDF, DOCX, TXT
- Text extraction uses `PyMuPDF` (fitz) for PDFs, `python-docx` for DOCX
- Empty text extraction raises `ValueError("No text could be extracted from document")`

## RAG Configuration
- Chunk size: 512 tokens, overlap: 64 tokens
- Embedding model: `all-MiniLM-L6-v2` (SentenceTransformer)
- Top-K retrieval: 5 chunks per query
- All local - no external API calls except Ollama

## ChromaDB Persistence
- ChromaDB stores at `./backend/data/chroma/` (configurable via `CHROMA_PERSIST_DIR`)
- Collection name is fixed: `mindcare_docs`
- Documents are chunked with IDs like `{doc_id}__chunk_{i}`
- Deleting documents requires calling `collection.delete(where={"doc_id": doc_id})`

## Speaker Diarization
- Enabled by default (`DIARIZATION_ENABLED: True`)
- Uses `pyannote.audio` with Hugging Face token (optional)
- Configurable speaker count: 1-2 speakers (`DIARIZATION_MIN/SPEAKERS`)
