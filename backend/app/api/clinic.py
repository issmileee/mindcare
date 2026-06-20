from datetime import datetime, timezone
import uuid

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel

from app.core.database import get_db
from app.core.security import require_any, require_admin

router = APIRouter(dependencies=[Depends(require_any)])


class DoctorPayload(BaseModel):
    full_name: str
    specialty: str
    status: str
    today_patient_count: int = 0


class PatientPayload(BaseModel):
    full_name: str
    age: int
    gender: str
    primary_issue: str
    last_visit: str | None = None
    doctor_id: str | None = None
    status: str


class AppointmentPayload(BaseModel):
    patient_id: str
    doctor_id: str
    starts_at: str
    reason: str
    status: str
    priority: str


async def ensure_doctor_exists(db, doctor_id: str | None):
    if not doctor_id:
        return
    async with db.execute("SELECT id FROM doctors WHERE id = ?", (doctor_id,)) as cursor:
        row = await cursor.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Doctor not found")


async def ensure_patient_exists(db, patient_id: str):
    async with db.execute("SELECT id FROM patients WHERE id = ?", (patient_id,)) as cursor:
        row = await cursor.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Patient not found")


async def check_conflict(db, payload: AppointmentPayload, exclude_id: str = None):
    """Validate that the appointment does not clash with existing ones."""
    # Doctor conflict
    query = "SELECT id FROM appointments WHERE doctor_id = ? AND starts_at = ?"
    params = [payload.doctor_id, payload.starts_at]
    if exclude_id:
        query += " AND id != ?"
        params.append(exclude_id)
    
    async with db.execute(query, tuple(params)) as cursor:
        if await cursor.fetchone():
            raise HTTPException(status_code=409, detail="Doctor has another appointment at this time")

    # Patient conflict
    query = "SELECT id FROM appointments WHERE patient_id = ? AND starts_at = ?"
    params = [payload.patient_id, payload.starts_at]
    if exclude_id:
        query += " AND id != ?"
        params.append(exclude_id)

    async with db.execute(query, tuple(params)) as cursor:
        if await cursor.fetchone():
            raise HTTPException(status_code=409, detail="Patient has another appointment at this time")


@router.get("/patients")
async def list_patients():
    db = await get_db()
    try:
        async with db.execute(
            """
            SELECT p.id, p.full_name, p.age, p.gender, p.primary_issue, p.last_visit, p.status, p.doctor_id, d.full_name
            FROM patients p
            LEFT JOIN doctors d ON d.id = p.doctor_id
            ORDER BY p.full_name ASC
            """
        ) as cursor:
            rows = await cursor.fetchall()

        return [
            {
                "id": row[0],
                "full_name": row[1],
                "age": row[2],
                "gender": row[3],
                "primary_issue": row[4],
                "last_visit": row[5],
                "status": row[6],
                "doctor_id": row[7],
                "doctor_name": row[8],
            }
            for row in rows
        ]
    finally:
        await db.close()


@router.get("/medical-records")
async def list_medical_records():
    db = await get_db()
    try:
        async with db.execute(
            """
            SELECT mr.id, mr.primary_diagnosis, mr.secondary_diagnosis, mr.doctor_notes, mr.record_type, mr.created_at, mr.updated_at,
                   p.full_name, s.title
            FROM medical_records mr
            JOIN patients p ON p.id = mr.patient_id
            JOIN sessions s ON s.id = mr.session_id
            ORDER BY mr.updated_at DESC
            """
        ) as cursor:
            rows = await cursor.fetchall()

        return [
            {
                "id": row[0],
                "primary_diagnosis": row[1] or "",
                "secondary_diagnosis": row[2] or "",
                "doctor_notes": row[3] or "",
                "record_type": row[4],
                "created_at": row[5],
                "updated_at": row[6],
                "patient_name": row[7],
                "session_title": row[8],
            }
            for row in rows
        ]
    finally:
        await db.close()


@router.post("/patients")
async def create_patient(payload: PatientPayload):
    db = await get_db()
    try:
        await ensure_doctor_exists(db, payload.doctor_id)
        patient_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        await db.execute(
            """
            INSERT INTO patients (id, full_name, age, gender, primary_issue, last_visit, doctor_id, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                patient_id,
                payload.full_name,
                payload.age,
                payload.gender,
                payload.primary_issue,
                payload.last_visit,
                payload.doctor_id,
                payload.status,
                now,
            ),
        )
        await db.commit()
        return {"id": patient_id, **payload.model_dump()}
    finally:
        await db.close()


@router.put("/patients/{patient_id}")
async def update_patient(patient_id: str, payload: PatientPayload):
    db = await get_db()
    try:
        await ensure_patient_exists(db, patient_id)
        await ensure_doctor_exists(db, payload.doctor_id)
        await db.execute(
            """
            UPDATE patients
            SET full_name = ?, age = ?, gender = ?, primary_issue = ?, last_visit = ?, doctor_id = ?, status = ?
            WHERE id = ?
            """,
            (
                payload.full_name,
                payload.age,
                payload.gender,
                payload.primary_issue,
                payload.last_visit,
                payload.doctor_id,
                payload.status,
                patient_id,
            ),
        )
        await db.commit()
        return {"id": patient_id, **payload.model_dump()}
    finally:
        await db.close()


@router.delete("/patients/{patient_id}")
async def delete_patient(patient_id: str):
    db = await get_db()
    try:
        await ensure_patient_exists(db, patient_id)
        await db.execute("DELETE FROM appointments WHERE patient_id = ?", (patient_id,))
        await db.execute("DELETE FROM patients WHERE id = ?", (patient_id,))
        await db.commit()
        return {"status": "deleted"}
    finally:
        await db.close()


@router.get("/appointments")
async def list_appointments():
    db = await get_db()
    try:
        async with db.execute(
            """
            SELECT a.id, a.starts_at, a.reason, a.status, a.priority, a.patient_id, a.doctor_id, p.full_name, d.full_name
            FROM appointments a
            JOIN patients p ON p.id = a.patient_id
            JOIN doctors d ON d.id = a.doctor_id
            ORDER BY a.starts_at ASC
            """
        ) as cursor:
            rows = await cursor.fetchall()

        return [
            {
                "id": row[0],
                "starts_at": row[1],
                "reason": row[2],
                "status": row[3],
                "priority": row[4],
                "patient_id": row[5],
                "doctor_id": row[6],
                "patient_name": row[7],
                "doctor_name": row[8],
            }
            for row in rows
        ]
    finally:
        await db.close()


@router.post("/appointments")
async def create_appointment(payload: AppointmentPayload):
    db = await get_db()
    try:
        await ensure_patient_exists(db, payload.patient_id)
        await ensure_doctor_exists(db, payload.doctor_id)
        await check_conflict(db, payload)
        appointment_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        await db.execute(
            """
            INSERT INTO appointments (id, patient_id, doctor_id, starts_at, reason, status, priority, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                appointment_id,
                payload.patient_id,
                payload.doctor_id,
                payload.starts_at,
                payload.reason,
                payload.status,
                payload.priority,
                now,
            ),
        )
        await db.commit()
        return {"id": appointment_id, **payload.model_dump()}
    finally:
        await db.close()


@router.put("/appointments/{appointment_id}")
async def update_appointment(appointment_id: str, payload: AppointmentPayload):
    db = await get_db()
    try:
        async with db.execute("SELECT id FROM appointments WHERE id = ?", (appointment_id,)) as cursor:
            row = await cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Appointment not found")

        await ensure_patient_exists(db, payload.patient_id)
        await ensure_doctor_exists(db, payload.doctor_id)
        await check_conflict(db, payload, exclude_id=appointment_id)
        await db.execute(
            """
            UPDATE appointments
            SET patient_id = ?, doctor_id = ?, starts_at = ?, reason = ?, status = ?, priority = ?
            WHERE id = ?
            """,
            (
                payload.patient_id,
                payload.doctor_id,
                payload.starts_at,
                payload.reason,
                payload.status,
                payload.priority,
                appointment_id,
            ),
        )
        await db.commit()
        return {"id": appointment_id, **payload.model_dump()}
    finally:
        await db.close()


@router.delete("/appointments/{appointment_id}")
async def delete_appointment(appointment_id: str):
    db = await get_db()
    try:
        async with db.execute("SELECT id FROM appointments WHERE id = ?", (appointment_id,)) as cursor:
            row = await cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Appointment not found")

        await db.execute("DELETE FROM appointments WHERE id = ?", (appointment_id,))
        await db.commit()
        return {"status": "deleted"}
    finally:
        await db.close()


@router.get("/patients/{patient_id}/detail")
async def get_patient_detail(patient_id: str):
    """Ambil detail lengkap pasien: info dasar + appointments + medical records."""
    db = await get_db()
    try:
        await ensure_patient_exists(db, patient_id)

        # Info dasar pasien + nama dokter
        async with db.execute(
            """
            SELECT p.id, p.full_name, p.age, p.gender, p.primary_issue, p.last_visit, p.status, p.doctor_id, p.created_at, d.full_name
            FROM patients p
            LEFT JOIN doctors d ON d.id = p.doctor_id
            WHERE p.id = ?
            """,
            (patient_id,),
        ) as cursor:
            row = await cursor.fetchone()

        patient = {
            "id": row[0],
            "full_name": row[1],
            "age": row[2],
            "gender": row[3],
            "primary_issue": row[4],
            "last_visit": row[5],
            "status": row[6],
            "doctor_id": row[7],
            "created_at": row[8],
            "doctor_name": row[9],
        }

        # Appointments pasien ini
        async with db.execute(
            """
            SELECT a.id, a.starts_at, a.reason, a.status, a.priority, a.doctor_id, d.full_name
            FROM appointments a
            JOIN doctors d ON d.id = a.doctor_id
            WHERE a.patient_id = ?
            ORDER BY a.starts_at DESC
            """,
            (patient_id,),
        ) as cursor:
            apt_rows = await cursor.fetchall()

        appointments = [
            {
                "id": r[0],
                "starts_at": r[1],
                "reason": r[2],
                "status": r[3],
                "priority": r[4],
                "doctor_id": r[5],
                "doctor_name": r[6],
            }
            for r in apt_rows
        ]

        # Medical records (dari consultations yang completed)
        async with db.execute(
            """
            SELECT mr.id, mr.primary_diagnosis, mr.secondary_diagnosis, mr.doctor_notes,
                   mr.record_type, mr.created_at, mr.updated_at, s.title
            FROM medical_records mr
            JOIN sessions s ON s.id = mr.session_id
            WHERE mr.patient_id = ?
            ORDER BY mr.updated_at DESC
            """,
            (patient_id,),
        ) as cursor:
            rec_rows = await cursor.fetchall()

        records = [
            {
                "id": r[0],
                "primary_diagnosis": r[1] or "",
                "secondary_diagnosis": r[2] or "",
                "doctor_notes": r[3] or "",
                "record_type": r[4],
                "created_at": r[5],
                "updated_at": r[6],
                "session_title": r[7],
            }
            for r in rec_rows
        ]

        return {
            **patient,
            "appointments": appointments,
            "medical_records": records,
        }
    finally:
        await db.close()


@router.get("/doctors")
async def list_doctors():
    db = await get_db()
    try:
        async with db.execute(
            """
            SELECT id, full_name, specialty, status, today_patient_count, created_at
            FROM doctors
            ORDER BY full_name ASC
            """
        ) as cursor:
            rows = await cursor.fetchall()

        return [
            {
                "id": row[0],
                "full_name": row[1],
                "specialty": row[2],
                "status": row[3],
                "today_patient_count": row[4],
                "created_at": row[5],
            }
            for row in rows
        ]
    finally:
        await db.close()


@router.post("/doctors")
async def create_doctor(payload: DoctorPayload):
    db = await get_db()
    try:
        doctor_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        await db.execute(
            """
            INSERT INTO doctors (id, full_name, specialty, status, today_patient_count, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                doctor_id,
                payload.full_name,
                payload.specialty,
                payload.status,
                payload.today_patient_count,
                now,
            ),
        )
        await db.commit()
        return {"id": doctor_id, **payload.model_dump()}
    finally:
        await db.close()


@router.put("/doctors/{doctor_id}")
async def update_doctor(doctor_id: str, payload: DoctorPayload):
    db = await get_db()
    try:
        await ensure_doctor_exists(db, doctor_id)
        await db.execute(
            """
            UPDATE doctors
            SET full_name = ?, specialty = ?, status = ?, today_patient_count = ?
            WHERE id = ?
            """,
            (
                payload.full_name,
                payload.specialty,
                payload.status,
                payload.today_patient_count,
                doctor_id,
            ),
        )
        await db.commit()
        return {"id": doctor_id, **payload.model_dump()}
    finally:
        await db.close()


@router.delete("/doctors/{doctor_id}")
async def delete_doctor(doctor_id: str):
    db = await get_db()
    try:
        await ensure_doctor_exists(db, doctor_id)
        await db.execute("UPDATE patients SET doctor_id = NULL WHERE doctor_id = ?", (doctor_id,))
        await db.execute("DELETE FROM appointments WHERE doctor_id = ?", (doctor_id,))
        await db.execute("DELETE FROM doctors WHERE id = ?", (doctor_id,))
        await db.commit()
        return {"status": "deleted"}
    finally:
        await db.close()
