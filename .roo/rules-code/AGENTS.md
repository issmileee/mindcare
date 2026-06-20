# Code Mode Rules

## Critical Singleton Pattern
- `rag_service.py` exports `_chroma_client`, `_collection`, `_embedder` as module-level singletons
- `llm_service.py` Ollama client is also a singleton
- **Never** import `rag_service` or `llm_service` twice in parallel code paths
- If parallel imports needed, call `rag_service._chroma_client = None` to force re-initialization

## Database Connection Handling
- `get_db()` from `app/core/database.py` returns async context
- **Always** call `await db.close()` in `finally` blocks (see `chat.py` line 85)
- Connection leaks will exhaust SQLite pool

## Document Ingestion Errors
- `extract_text()` raises `ValueError("No text could be extracted from document")` for empty files
- `ingest_document()` raises `ValueError("Document produced no chunks")` if splitter yields nothing
- Catch these specifically, not generic exceptions

## ChromaDB Collection Constraints
- Collection name is hardcoded: `mindcare_docs`
- Documents MUST use chunk ID format: `{doc_id}__chunk_{i}`
- Metadata MUST include `doc_id`, `filename`, `chunk_index`
- Deleting requires exact `doc_id` match in `where` clause

## File Type Detection
- PDF: `fitz.open()` from PyMuPDF
- DOCX: `docx.Document()` from python-docx
- Other: Plain text read with `errors="ignore"`
- Type detection checks extension AND MIME type for PDFs
