@echo off
title MindCare - Development Mode

echo ============================================
echo  MindCare - Development Mode (Auto-Reload)
echo ============================================
echo.
echo  This mode provides HOT RELOAD for frontend.
echo  No rebuild needed - just save and refresh!
echo.
echo  Default login:
echo    Doctor  : dokter / dokter123
echo    Admin   : admin / admin123
echo.
echo  Press Ctrl+C in each window to stop.
echo ============================================
echo.

REM ── 1. Start Backend with auto-reload ──
echo [1/2] Starting Backend (auto-reload enabled)...
echo.
start "MindCare Backend" cmd /k "cd backend && venv\Scripts\activate.bat && uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"
timeout /t 2 /nobreak >NUL

REM ── 2. Start Frontend Dev Server ──
echo [2/2] Starting Frontend Dev Server (hot-reload enabled)...
echo.
start "MindCare Frontend" cmd /k "cd frontend && npm run dev"

echo.
echo ============================================
echo  Both servers started in separate windows!
echo ============================================
echo.
echo  Frontend: http://localhost:5173
echo  Backend:  http://localhost:8000
echo.
echo  Just SAVE your files - changes auto-apply!
echo ============================================
echo.
pause
