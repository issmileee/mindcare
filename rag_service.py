import chromadb
from chromadb.config import Settings as ChromaSettings
from sentence_transformers import SentenceTransformer
from langchain.text_splitter import RecursiveCharacterTextSplitter
import fitz  # PyMuPDF
import docx
import json
from pathlib import Path
from app.core.config import settings
import logging

logger = logging.getLogger(__name__)

# Singleton instances
_chroma_client = None
_collection = None
_embedder = None

def get_embedder():
    global _embedder
    if _embedder is None:
        logger.info(f"Loading embedding model: {settings.EMBEDDING_MODEL}")
        _embedder = SentenceTransformer(settings.EMBEDDING_MODEL)
    return _embedder

def get_chroma():
    global _chroma_client, _collection
    if _chroma_client is None:
        Path(settings.CHROMA_PERSIST_DIR).mkdir(parents=True, exist_ok=True)
        _chroma_client = chromadb.PersistentClient(
            path=settings.CHROMA_PERSIST_DIR,
            settings=ChromaSettings(anonymized_telemetry=False)
        )
        _collection = _chroma_client.get_or_create_collection(
            name=settings.CHROMA_COLLECTION_NAME,
            metadata={"hnsw:space": "cosine"}
        )
    return _collection

def extract_text(file_path: str, file_type: str) -> str:
    """Extract text from PDF, DOCX, or TXT files."""
    text = ""
    if file_type == "application/pdf" or file_path.endswith(".pdf"):
        doc = fitz.open(file_path)
        for page in doc:
            text += page.get_text()
    elif file_type in ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"] or file_path.endswith(".docx"):
        doc = docx.Document(file_path)
        text = "\n".join([p.text for p in doc.paragraphs])
    else:
        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            text = f.read()
    return text

async def ingest_document(file_path: str, file_type: str, doc_id: str, filename: str) -> int:
    """Chunk and embed a document into ChromaDB. Returns chunk count."""
    text = extract_text(file_path, file_type)
    if not text.strip():
        raise ValueError("No text could be extracted from document")

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=settings.RAG_CHUNK_SIZE,
        chunk_overlap=settings.RAG_CHUNK_OVERLAP,
        separators=["\n\n", "\n", ".", " "]
    )
    chunks = splitter.split_text(text)
    if not chunks:
        raise ValueError("Document produced no chunks")

    embedder = get_embedder()
    embeddings = embedder.encode(chunks, show_progress_bar=False).tolist()

    collection = get_chroma()
    ids = [f"{doc_id}__chunk_{i}" for i in range(len(chunks))]
    metadatas = [{"doc_id": doc_id, "filename": filename, "chunk_index": i} for i in range(len(chunks))]

    collection.add(documents=chunks, embeddings=embeddings, ids=ids, metadatas=metadatas)
    logger.info(f"Ingested {len(chunks)} chunks from {filename}")
    return len(chunks)

async def query_rag(query: str, top_k: int = None) -> list[dict]:
    """Retrieve relevant chunks for a query."""
    if top_k is None:
        top_k = settings.RAG_TOP_K

    embedder = get_embedder()
    query_embedding = embedder.encode([query]).tolist()
    collection = get_chroma()

    results = collection.query(
        query_embeddings=query_embedding,
        n_results=min(top_k, collection.count() or 1),
        include=["documents", "metadatas", "distances"]
    )

    sources = []
    if results and results["documents"] and results["documents"][0]:
        for i, (doc, meta, dist) in enumerate(zip(
            results["documents"][0],
            results["metadatas"][0],
            results["distances"][0]
        )):
            sources.append({
                "content": doc,
                "filename": meta.get("filename", "Unknown"),
                "doc_id": meta.get("doc_id", ""),
                "chunk_index": meta.get("chunk_index", i),
                "relevance_score": round(1 - dist, 3)
            })
    return sources

async def delete_document_chunks(doc_id: str):
    """Remove all chunks for a document from ChromaDB."""
    collection = get_chroma()
    collection.delete(where={"doc_id": doc_id})
