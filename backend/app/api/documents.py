from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from pathlib import Path
import uuid
import os
from datetime import datetime, timezone
from app.core.config import settings
from app.core.database import get_db
from app.services import rag_service
from app.core.security import require_any

router = APIRouter(dependencies=[Depends(require_any)])

ALLOWED_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
}


@router.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    # Validate file type
    content_type = file.content_type or ""
    filename = file.filename or ""
    if not (content_type in ALLOWED_TYPES or filename.endswith((".pdf", ".docx", ".txt"))):
        raise HTTPException(400, "Only PDF, DOCX, and TXT files are supported")

    # Read & validate size
    data = await file.read()
    max_bytes = settings.MAX_FILE_SIZE_MB * 1024 * 1024
    if len(data) > max_bytes:
        raise HTTPException(413, f"File too large. Max {settings.MAX_FILE_SIZE_MB}MB")

    # Save to disk
    upload_dir = Path(settings.UPLOAD_DIR)
    upload_dir.mkdir(parents=True, exist_ok=True)
    doc_id = str(uuid.uuid4())
    suffix = Path(filename).suffix
    file_path = str(upload_dir / f"{doc_id}{suffix}")
    with open(file_path, "wb") as f:
        f.write(data)

    # Ingest into ChromaDB
    try:
        chunk_count = await rag_service.ingest_document(file_path, content_type, doc_id, filename)
    except Exception as e:
        os.unlink(file_path)
        raise HTTPException(500, f"Failed to process document: {str(e)}")

    # Save metadata to DB
    db = await get_db()
    try:
        now = datetime.now(timezone.utc).isoformat()
        await db.execute(
            "INSERT INTO documents (id, filename, file_type, file_size, chunk_count, uploaded_at) VALUES (?, ?, ?, ?, ?, ?)",
            (doc_id, filename, content_type, len(data), chunk_count, now)
        )
        await db.commit()
    finally:
        await db.close()

    return {
        "id": doc_id,
        "filename": filename,
        "file_size": len(data),
        "chunk_count": chunk_count,
        "uploaded_at": now
    }


@router.get("/list")
async def list_documents():
    db = await get_db()
    try:
        async with db.execute(
            "SELECT id, filename, file_type, file_size, chunk_count, uploaded_at FROM documents ORDER BY uploaded_at DESC"
        ) as cursor:
            rows = await cursor.fetchall()
        return [
            {"id": r[0], "filename": r[1], "file_type": r[2], "file_size": r[3], "chunk_count": r[4], "uploaded_at": r[5]}
            for r in rows
        ]
    finally:
        await db.close()


@router.delete("/{doc_id}")
async def delete_document(doc_id: str):
    db = await get_db()
    try:
        async with db.execute("SELECT id FROM documents WHERE id = ?", (doc_id,)) as cursor:
            row = await cursor.fetchone()
        if not row:
            raise HTTPException(404, "Document not found")

        await rag_service.delete_document_chunks(doc_id)
        await db.execute("DELETE FROM documents WHERE id = ?", (doc_id,))
        await db.commit()
        return {"status": "deleted"}
    finally:
        await db.close()
