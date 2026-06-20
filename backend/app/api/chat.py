from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional
import json
import uuid
from datetime import datetime, timezone
from app.services import rag_service, llm_service
from app.core.database import get_db
from app.core.security import require_any

router = APIRouter(dependencies=[Depends(require_any)])


class ChatRequest(BaseModel):
    session_id: str
    message: str
    model: Optional[str] = None
    use_rag: bool = True


async def event_stream(session_id: str, message: str, model: str, use_rag: bool):
    db = await get_db()
    try:
        # Save user message
        user_msg_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        await db.execute(
            "INSERT INTO messages (id, session_id, role, content, sources, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (user_msg_id, session_id, "user", message, None, now)
        )
        await db.commit()

        # Load conversation history (last 10 turns)
        async with db.execute(
            "SELECT role, content FROM messages WHERE session_id = ? ORDER BY created_at DESC LIMIT 20",
            (session_id,)
        ) as cursor:
            rows = await cursor.fetchall()
        history = [{"role": r[0], "content": r[1]} for r in reversed(rows)]

        # RAG retrieval
        sources = []
        if use_rag:
            sources = await rag_service.query_rag(message)

        # Send sources event first
        yield f"data: {json.dumps({'type': 'sources', 'sources': sources})}\n\n"

        # Stream LLM response
        full_response = ""
        async for chunk in llm_service.stream_ollama(history, model=model, context_docs=sources if use_rag else None):
            full_response += chunk
            yield f"data: {json.dumps({'type': 'chunk', 'content': chunk})}\n\n"

        # Save assistant message
        asst_msg_id = str(uuid.uuid4())
        now2 = datetime.now(timezone.utc).isoformat()
        await db.execute(
            "INSERT INTO messages (id, session_id, role, content, sources, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (asst_msg_id, session_id, "assistant", full_response, json.dumps(sources), now2)
        )
        # Update session title if first exchange
        async with db.execute(
            "SELECT COUNT(*) FROM messages WHERE session_id = ?", (session_id,)
        ) as cur:
            count = (await cur.fetchone())[0]
        if count <= 2:
            title = message[:50] + ("..." if len(message) > 50 else "")
            await db.execute(
                "UPDATE sessions SET title = ?, updated_at = ? WHERE id = ?",
                (title, now2, session_id)
            )
        else:
            await db.execute(
                "UPDATE sessions SET updated_at = ? WHERE id = ?", (now2, session_id)
            )
        await db.commit()

        yield f"data: {json.dumps({'type': 'done', 'message_id': asst_msg_id})}\n\n"

    except Exception as e:
        yield f"data: {json.dumps({'type': 'error', 'message': str(e)})}\n\n"
    finally:
        await db.close()


@router.post("/stream")
async def chat_stream(req: ChatRequest):
    return StreamingResponse(
        event_stream(req.session_id, req.message, req.model or None, req.use_rag),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        }
    )
