import aiosqlite
from pathlib import Path
from hashlib import sha256
from datetime import datetime, timezone
from app.core.config import settings

DB_PATH = settings.DATABASE_URL.replace("sqlite+aiosqlite:///", "")


def hash_password(password: str) -> str:
    return sha256(password.encode("utf-8")).hexdigest()


async def seed_default_users(db):
    now = datetime.now(timezone.utc).isoformat()
    seed_users = [
        {
            "id": "seed-doctor-1",
            "username": "dokter",
            "password": "dokter123",
            "full_name": "Dr. MindCare",
            "role": "doctor",
        },
        {
            "id": "seed-admin-1",
            "username": "admin",
            "password": "admin123",
            "full_name": "Admin Klinik",
            "role": "clinic_admin",
        },
    ]

    for user in seed_users:
        await db.execute(
            """
            INSERT OR IGNORE INTO users (id, username, password_hash, full_name, role, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                user["id"],
                user["username"],
                hash_password(user["password"]),
                user["full_name"],
                user["role"],
                now,
            ),
        )


async def seed_clinic_data(db):
    now = datetime.now(timezone.utc).isoformat()
    doctors = [
        ("doc-1", "Dr. MindCare", "Psychiatrist", "active", 12, now),
        ("doc-2", "Dr. Intan Sari", "Clinical Psychologist", "active", 9, now),
        ("doc-3", "Dr. Raka Pratama", "General Practitioner", "on_leave", 0, now),
    ]
    patients = [
        ("pat-1", "Alya Putri", 24, "Female", "Anxiety", "2026-03-10", "doc-1", "active", now),
        ("pat-2", "Raka Mahesa", 31, "Male", "Sleep issue", "2026-03-09", "doc-2", "follow_up", now),
        ("pat-3", "Tari Salsabila", 28, "Female", "Burnout", "2026-03-08", "doc-1", "priority", now),
        ("pat-4", "Bima Nugraha", 35, "Male", "Medication review", "2026-03-06", "doc-2", "active", now),
    ]
    appointments = [
        ("apt-1", "pat-1", "doc-1", "2026-03-12T09:00:00+00:00", "Follow-up anxiety", "scheduled", "urgent", now),
        ("apt-2", "pat-2", "doc-2", "2026-03-12T10:30:00+00:00", "Sleep assessment", "scheduled", "normal", now),
        ("apt-3", "pat-3", "doc-1", "2026-03-12T13:00:00+00:00", "Burnout consultation", "in_progress", "urgent", now),
        ("apt-4", "pat-4", "doc-2", "2026-03-13T08:30:00+00:00", "Medication review", "scheduled", "follow_up", now),
    ]

    for doctor in doctors:
        await db.execute(
            """
            INSERT OR IGNORE INTO doctors (id, full_name, specialty, status, today_patient_count, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            doctor,
        )

    for patient in patients:
        await db.execute(
            """
            INSERT OR IGNORE INTO patients
            (id, full_name, age, gender, primary_issue, last_visit, doctor_id, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            patient,
        )

    for appointment in appointments:
        await db.execute(
            """
            INSERT OR IGNORE INTO appointments
            (id, patient_id, doctor_id, starts_at, reason, status, priority, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            appointment,
        )


async def get_db():
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    return await aiosqlite.connect(DB_PATH)


async def init_db():
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                username TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                full_name TEXT NOT NULL,
                role TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS sessions (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                patient_name TEXT,
                model TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS messages (
                id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                sources TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY,
                filename TEXT NOT NULL,
                file_type TEXT NOT NULL,
                file_size INTEGER NOT NULL,
                chunk_count INTEGER NOT NULL DEFAULT 0,
                uploaded_at TEXT NOT NULL
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS doctors (
                id TEXT PRIMARY KEY,
                full_name TEXT NOT NULL,
                specialty TEXT NOT NULL,
                status TEXT NOT NULL,
                today_patient_count INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS patients (
                id TEXT PRIMARY KEY,
                full_name TEXT NOT NULL,
                age INTEGER NOT NULL,
                gender TEXT NOT NULL,
                primary_issue TEXT NOT NULL,
                last_visit TEXT,
                doctor_id TEXT,
                status TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (doctor_id) REFERENCES doctors(id)
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS appointments (
                id TEXT PRIMARY KEY,
                patient_id TEXT NOT NULL,
                doctor_id TEXT NOT NULL,
                starts_at TEXT NOT NULL,
                reason TEXT NOT NULL,
                status TEXT NOT NULL,
                priority TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (patient_id) REFERENCES patients(id),
                FOREIGN KEY (doctor_id) REFERENCES doctors(id)
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS consultations (
                id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL UNIQUE,
                patient_id TEXT,
                status TEXT NOT NULL,
                primary_diagnosis TEXT,
                secondary_diagnosis TEXT,
                doctor_notes TEXT,
                vitals_json TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                completed_at TEXT,
                FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
                FOREIGN KEY (patient_id) REFERENCES patients(id)
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS medical_records (
                id TEXT PRIMARY KEY,
                consultation_id TEXT NOT NULL UNIQUE,
                session_id TEXT NOT NULL,
                patient_id TEXT NOT NULL,
                primary_diagnosis TEXT,
                secondary_diagnosis TEXT,
                doctor_notes TEXT,
                vitals_json TEXT,
                record_type TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (consultation_id) REFERENCES consultations(id) ON DELETE CASCADE,
                FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
                FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
            )
        """)
        await seed_default_users(db)
        await seed_clinic_data(db)
        await db.commit()
