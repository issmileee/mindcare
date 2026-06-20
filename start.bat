@echo off
title MindCare Server

echo ============================================
echo  MindCare - Mental Health Clinic Assistant
echo ============================================
echo.

REM ── 1. Build frontend (skip if dist already exists and is up-to-date) ──────
echo [1/3] Checking frontend build...
if not exist "frontend\dist\index.html" (
    echo Building frontend...
    cd frontend
    call npm install --silent
    call npm run build
    cd ..
    echo Frontend build complete.
) else (
    echo Frontend build found — skipping rebuild.
    echo   TIP: Delete frontend\dist to force a rebuild.
)
echo.

REM ── 2. Start Ollama (if not already running) ─────────────────────────────
echo [2/3] Starting Ollama...
tasklist /FI "IMAGENAME eq ollama.exe" 2>NUL | find /I /N "ollama.exe" >NUL
if "%ERRORLEVEL%"=="1" (
    start "" "ollama" serve
    timeout /t 3 /nobreak >NUL
    echo Ollama started.
) else (
    echo Ollama already running.
)
echo.

REM ── 3. Start FastAPI backend ──────────────────────────────────────────────
echo [3/3] Starting MindCare backend...
echo.
cd backend

REM Get local IP for convenience
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /C:"IPv4 Address"') do (
    set LOCAL_IP=%%a
    goto :found_ip
)
:found_ip
set LOCAL_IP=%LOCAL_IP: =%

echo  Access MindCare at:
echo    Local   : http://localhost:8000
echo    Network : http://%LOCAL_IP%:8000
echo.
echo  Default login:
echo    Doctor  : dokter / dokter123
echo    Admin   : admin / admin123
echo.
echo  Press Ctrl+C to stop the server.
echo ============================================
echo.

call venv\Scripts\activate.bat
uvicorn app.main:app --host 0.0.0.0 --port 8000

pause
