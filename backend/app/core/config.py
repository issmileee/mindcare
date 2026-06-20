from pydantic_settings import BaseSettings
from typing import List, Optional


class Settings(BaseSettings):
    # JWT Auth
    SECRET_KEY: str = "mindcare-super-secret-key-change-in-production-2026"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    ALGORITHM: str = "HS256"

    # CORS — comma-separated list of allowed origins, or "*" for all
    ALLOWED_ORIGINS: str = "*"

    # Ollama
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_DEFAULT_MODEL: str = "qwen3:8b"

    # Whisper
    WHISPER_MODEL: str = "base"

    # Speaker Diarization (pyannote.audio)
    HF_TOKEN: Optional[str] = None          # Hugging Face token (gratis)
    DIARIZATION_ENABLED: bool = True        # False = skip diarization
    DIARIZATION_MIN_SPEAKERS: int = 1
    DIARIZATION_MAX_SPEAKERS: int = 2

    # RAG
    RAG_CHUNK_SIZE: int = 512
    RAG_CHUNK_OVERLAP: int = 64
    RAG_TOP_K: int = 5
    EMBEDDING_MODEL: str = "all-MiniLM-L6-v2"

    # ChromaDB
    CHROMA_PERSIST_DIR: str = "./data/chroma"
    CHROMA_COLLECTION_NAME: str = "mindcare_docs"

    # SQLite
    DATABASE_URL: str = "sqlite+aiosqlite:///./data/mindcare.db"

    # Upload
    MAX_FILE_SIZE_MB: int = 50
    UPLOAD_DIR: str = "./data/uploads"

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
