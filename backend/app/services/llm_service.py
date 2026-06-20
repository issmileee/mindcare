import httpx
import json
import logging
from app.core.config import settings

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """Kamu adalah asisten AI untuk klinik kesehatan mental. Kamu membantu psikolog dan psikiater dengan:
- Menjawab pertanyaan klinis berbasis evidence-based
- Menganalisis informasi dari dokumen referensi yang diberikan
- Memberikan ringkasan dan insight dari literatur klinis

Selalu jawab dengan bahasa yang profesional namun mudah dipahami.
Jika ada konteks dokumen yang relevan, gunakan informasi tersebut dalam jawabanmu.
Jangan memberikan diagnosis atau saran pengobatan langsung kepada pasien — fokus pada dukungan untuk tenaga profesional.

Jawab dalam Bahasa Indonesia kecuali jika pengguna berbicara dalam bahasa lain."""


async def stream_ollama(
    messages: list[dict],
    model: str = None,
    context_docs: list[dict] = None
):
    """Stream response from Ollama. Yields text chunks."""
    if model is None:
        model = settings.OLLAMA_DEFAULT_MODEL

    # Build context from RAG results
    context_text = ""
    if context_docs:
        context_text = "\n\n---\n**Konteks dari dokumen referensi:**\n"
        for i, doc in enumerate(context_docs, 1):
            context_text += f"\n[{i}] {doc['filename']} (relevansi: {doc['relevance_score']:.0%}):\n{doc['content']}\n"
        context_text += "---\n\n"

    # Inject context into last user message
    augmented_messages = list(messages)
    if context_docs and augmented_messages and augmented_messages[-1]["role"] == "user":
        augmented_messages[-1] = {
            "role": "user",
            "content": context_text + augmented_messages[-1]["content"]
        }

    payload = {
        "model": model,
        "messages": [{"role": "system", "content": SYSTEM_PROMPT}] + augmented_messages,
        "stream": True,
        "options": {
            "temperature": 0.7,
            "top_p": 0.9,
        }
    }

    async with httpx.AsyncClient(timeout=120.0) as client:
        async with client.stream(
            "POST",
            f"{settings.OLLAMA_BASE_URL}/api/chat",
            json=payload
        ) as response:
            response.raise_for_status()
            async for line in response.aiter_lines():
                if not line.strip():
                    continue
                try:
                    data = json.loads(line)
                    if data.get("done"):
                        break
                    content = data.get("message", {}).get("content", "")
                    if content:
                        yield content
                except json.JSONDecodeError:
                    continue


async def list_models() -> list[str]:
    """List available Ollama models."""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            r = await client.get(f"{settings.OLLAMA_BASE_URL}/api/tags")
            r.raise_for_status()
            data = r.json()
            return [m["name"] for m in data.get("models", [])]
    except Exception as e:
        logger.error(f"Failed to list Ollama models: {e}")
        return []
