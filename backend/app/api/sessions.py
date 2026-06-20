from datetime import datetime, timezone
import json
import uuid
from typing import Optional

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel

from app.core.config import settings
from app.core.database import get_db
from app.core.security import require_any

router = APIRouter(dependencies=[Depends(require_any)])


class CreateSessionRequest(BaseModel):
    patient_name: Optional[str] = None
    model: Optional[str] = None


class ConsultationPayload(BaseModel):
    patient_id: Optional[str] = None
    status: str = "draft"
    primary_diagnosis: Optional[str] = None
    secondary_diagnosis: Optional[str] = None
    doctor_notes: Optional[str] = None
    vitals: dict = {}


@router.post("")
async def create_session(req: CreateSessionRequest):
    db = await get_db()
    try:
        session_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        model = req.model or settings.OLLAMA_DEFAULT_MODEL
        title = f"Sesi {now[:10]}"
        await db.execute(
            "INSERT INTO sessions (id, title, patient_name, model, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
            (session_id, title, req.patient_name, model, now, now),
        )
        await db.commit()
        return {"id": session_id, "title": title, "patient_name": req.patient_name, "model": model, "created_at": now}
    finally:
        await db.close()


@router.get("")
async def list_sessions():
    db = await get_db()
    try:
        async with db.execute(
            "SELECT id, title, patient_name, model, created_at, updated_at FROM sessions ORDER BY updated_at DESC"
        ) as cursor:
            rows = await cursor.fetchall()
        return [
            {"id": r[0], "title": r[1], "patient_name": r[2], "model": r[3], "created_at": r[4], "updated_at": r[5]}
            for r in rows
        ]
    finally:
        await db.close()


@router.get("/{session_id}/messages")
async def get_messages(session_id: str):
    db = await get_db()
    try:
        async with db.execute(
            "SELECT id, role, content, sources, created_at FROM messages WHERE session_id = ? ORDER BY created_at ASC",
            (session_id,),
        ) as cursor:
            rows = await cursor.fetchall()
        return [
            {
                "id": r[0],
                "role": r[1],
                "content": r[2],
                "sources": json.loads(r[3]) if r[3] else [],
                "created_at": r[4],
            }
            for r in rows
        ]
    finally:
        await db.close()


@router.get("/{session_id}/consultation")
async def get_consultation(session_id: str):
    db = await get_db()
    try:
        async with db.execute(
            """
            SELECT id, session_id, patient_id, status, primary_diagnosis, secondary_diagnosis, doctor_notes, vitals_json, created_at, updated_at, completed_at
            FROM consultations
            WHERE session_id = ?
            """,
            (session_id,),
        ) as cursor:
            row = await cursor.fetchone()

        if not row:
            return {
                "id": None,
                "session_id": session_id,
                "patient_id": None,
                "status": "draft",
                "primary_diagnosis": "",
                "secondary_diagnosis": "",
                "doctor_notes": "",
                "vitals": {},
                "created_at": None,
                "updated_at": None,
                "completed_at": None,
            }

        return {
            "id": row[0],
            "session_id": row[1],
            "patient_id": row[2],
            "status": row[3],
            "primary_diagnosis": row[4] or "",
            "secondary_diagnosis": row[5] or "",
            "doctor_notes": row[6] or "",
            "vitals": json.loads(row[7]) if row[7] else {},
            "created_at": row[8],
            "updated_at": row[9],
            "completed_at": row[10],
        }
    finally:
        await db.close()


@router.put("/{session_id}/consultation")
async def save_consultation(session_id: str, payload: ConsultationPayload):
    db = await get_db()
    try:
        async with db.execute("SELECT id FROM sessions WHERE id = ?", (session_id,)) as cursor:
            session = await cursor.fetchone()
        if not session:
            raise HTTPException(status_code=404, detail="Session not found")

        if payload.patient_id:
            async with db.execute("SELECT full_name FROM patients WHERE id = ?", (payload.patient_id,)) as cursor:
                patient = await cursor.fetchone()
            if not patient:
                raise HTTPException(status_code=404, detail="Patient not found")
            await db.execute("UPDATE sessions SET patient_name = ? WHERE id = ?", (patient[0], session_id))

        now = datetime.now(timezone.utc).isoformat()
        completed_at = now if payload.status == "completed" else None

        async with db.execute("SELECT id, created_at FROM consultations WHERE session_id = ?", (session_id,)) as cursor:
            existing = await cursor.fetchone()

        if existing:
            consultation_id = existing[0]
            created_at = existing[1]
            await db.execute(
                """
                UPDATE consultations
                SET patient_id = ?, status = ?, primary_diagnosis = ?, secondary_diagnosis = ?, doctor_notes = ?,
                    vitals_json = ?, updated_at = ?, completed_at = ?
                WHERE session_id = ?
                """,
                (
                    payload.patient_id,
                    payload.status,
                    payload.primary_diagnosis,
                    payload.secondary_diagnosis,
                    payload.doctor_notes,
                    json.dumps(payload.vitals),
                    now,
                    completed_at,
                    session_id,
                ),
            )
        else:
            consultation_id = str(uuid.uuid4())
            created_at = now
            await db.execute(
                """
                INSERT INTO consultations
                (id, session_id, patient_id, status, primary_diagnosis, secondary_diagnosis, doctor_notes, vitals_json, created_at, updated_at, completed_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    consultation_id,
                    session_id,
                    payload.patient_id,
                    payload.status,
                    payload.primary_diagnosis,
                    payload.secondary_diagnosis,
                    payload.doctor_notes,
                    json.dumps(payload.vitals),
                    created_at,
                    now,
                    completed_at,
                ),
            )

        await db.execute("UPDATE sessions SET updated_at = ? WHERE id = ?", (now, session_id))

        if payload.status == "completed" and payload.patient_id:
            async with db.execute("SELECT id FROM medical_records WHERE consultation_id = ?", (consultation_id,)) as cursor:
                existing_record = await cursor.fetchone()

            if existing_record:
                await db.execute(
                    """
                    UPDATE medical_records
                    SET primary_diagnosis = ?, secondary_diagnosis = ?, doctor_notes = ?, vitals_json = ?, updated_at = ?
                    WHERE consultation_id = ?
                    """,
                    (
                        payload.primary_diagnosis,
                        payload.secondary_diagnosis,
                        payload.doctor_notes,
                        json.dumps(payload.vitals),
                        now,
                        consultation_id,
                    ),
                )
            else:
                await db.execute(
                    """
                    INSERT INTO medical_records
                    (id, consultation_id, session_id, patient_id, primary_diagnosis, secondary_diagnosis, doctor_notes, vitals_json, record_type, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(uuid.uuid4()),
                        consultation_id,
                        session_id,
                        payload.patient_id,
                        payload.primary_diagnosis,
                        payload.secondary_diagnosis,
                        payload.doctor_notes,
                        json.dumps(payload.vitals),
                        "consultation",
                        now,
                        now,
                    ),
                )

        await db.commit()

        return {
            "id": consultation_id,
            "session_id": session_id,
            "patient_id": payload.patient_id,
            "status": payload.status,
            "primary_diagnosis": payload.primary_diagnosis or "",
            "secondary_diagnosis": payload.secondary_diagnosis or "",
            "doctor_notes": payload.doctor_notes or "",
            "vitals": payload.vitals,
            "created_at": created_at,
            "updated_at": now,
            "completed_at": completed_at,
        }
    finally:
        await db.close()


@router.get("/patient/{patient_id}/consultations")
async def list_patient_consultations(patient_id: str):
    db = await get_db()
    try:
        async with db.execute(
            """
            SELECT c.id, c.status, c.primary_diagnosis, c.updated_at, s.title
            FROM consultations c
            JOIN sessions s ON s.id = c.session_id
            WHERE c.patient_id = ?
            ORDER BY c.updated_at DESC
            """,
            (patient_id,),
        ) as cursor:
            rows = await cursor.fetchall()

        return [
            {
                "id": row[0],
                "status": row[1],
                "primary_diagnosis": row[2] or "-",
                "updated_at": row[3],
                "title": row[4],
            }
            for row in rows
        ]
    finally:
        await db.close()


@router.delete("/{session_id}")
async def delete_session(session_id: str):
    db = await get_db()
    try:
        await db.execute("DELETE FROM consultations WHERE session_id = ?", (session_id,))
        await db.execute("DELETE FROM messages WHERE session_id = ?", (session_id,))
        await db.execute("DELETE FROM sessions WHERE id = ?", (session_id,))
        await db.commit()
        return {"status": "deleted"}
    finally:
        await db.close()
