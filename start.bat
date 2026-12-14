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

if not exist ".env" (
  if exist ".env.example" (
    echo Creating .env from .env.example...
    copy ".env.example" ".env" >nul
    echo Note: Update MONGODB_URI and secrets in .env before production use.
  )
)

echo Starting Backend API (http://localhost:5000)...
start "ESSPROUT Backend API" cmd /k "npm run dev -w @essprout/api"

echo Starting Candidate Portal (http://localhost:3000)...
start "ESSPROUT Web Candidate (3000)" cmd /k "npm run dev -w @essprout/web-candidate"

echo Starting Employer Portal (http://localhost:3001)...
start "ESSPROUT Web Employer (3001)" cmd /k "npm run dev -w @essprout/web-employer"

echo Starting Internal HR Portal (http://localhost:3002)...
start "ESSPROUT Web Internal HR (3002)" cmd /k "npm run dev -w @essprout/web-internal"

echo Starting Super Admin Portal (http://localhost:3003)...
start "ESSPROUT Web Super Admin (3003)" cmd /k "npm run dev -w @essprout/web-super-admin"

echo.
echo All ESSPROUT services launched in separate windows:
echo   Backend API:        http://localhost:5000/health
echo   API Docs (OpenAPI): http://localhost:5000/api/v1/docs
echo   Candidate Portal:   http://localhost:3000
echo   Employer Portal:    http://localhost:3001
echo   Internal HR Portal: http://localhost:3002
echo   Super Admin Portal: http://localhost:3003
echo.
endlocal
