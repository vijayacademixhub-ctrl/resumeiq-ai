@echo off
rem Starts ResumeIQ at http://localhost:3000 (reads your key from .env).
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Run setup.bat first.
  pause
  exit /b 1
)
if not exist .env (
  echo No .env found. Run setup.bat first.
  pause
  exit /b 1
)
start "" http://localhost:3000
node server.js
pause
