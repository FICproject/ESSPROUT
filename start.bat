@echo off
setlocal
cd /d "%~dp0"

echo ==================================================
echo   ESSPROUT Platform Launcher
echo ==================================================

if not exist "node_modules" (
  echo Installing workspace dependencies...
  call npm install
  if errorlevel 1 (
    echo Failed to install dependencies.
    pause
    exit /b 1
  )
)

if not exist "backend\.env" (
  if exist ".env.example" (
    echo Creating backend\.env from .env.example...
    copy ".env.example" "backend\.env" >nul
    echo Note: Update MONGODB_URI and secrets in backend\.env before production use.
  )
)

echo Starting Backend API (http://localhost:5000)...
start "ESSPROUT Backend API" cmd /k "npm run dev -w @essprout/api"

echo Starting Candidate Portal (http://localhost:3000)...
start "ESSPROUT Candidate Portal (3000)" cmd /k "npm run dev -w @essprout/web-candidate"

echo Starting Company / Employer Portal (http://localhost:3001)...
start "ESSPROUT Company Portal (3001)" cmd /k "npm run dev -w @essprout/web-employer"

echo Starting Super Admin Portal (http://localhost:3003)...
start "ESSPROUT Super Admin Portal (3003)" cmd /k "npm run dev -w @essprout/web-super-admin"

echo.
echo All ESSPROUT services launched in separate windows:
echo   Backend API:        http://localhost:5000/health
echo   API Docs (OpenAPI): http://localhost:5000/api/v1/docs
echo   Candidate Portal:   http://localhost:3000
echo   Company Portal:     http://localhost:3001
echo   Super Admin Portal: http://localhost:3003
echo.
endlocal
