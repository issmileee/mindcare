from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from app.core.database import get_db, hash_password
from app.core.security import create_access_token, get_current_user

router = APIRouter()


class LoginRequest(BaseModel):
    username: str
    password: str


@router.post("/login")
async def login(req: LoginRequest):
    db = await get_db()
    try:
        async with db.execute(
            """
            SELECT id, username, full_name, role, password_hash
            FROM users
            WHERE username = ?
            """,
            (req.username.strip(),),
        ) as cursor:
            row = await cursor.fetchone()

        if not row or row[4] != hash_password(req.password):
            raise HTTPException(status_code=401, detail="Username atau password salah")

        user_data = {
            "id": row[0],
            "username": row[1],
            "full_name": row[2],
            "role": row[3],
        }

        access_token = create_access_token(data={"sub": row[0], "role": row[3]})

        return {
            **user_data,
            "access_token": access_token,
            "token_type": "bearer",
        }
    finally:
        await db.close()


@router.get("/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    """Endpoint untuk verifikasi token dan mendapatkan data user saat ini."""
    return current_user


