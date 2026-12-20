@echo off
rem One-step local setup for Windows. Creates .env from .env.example (key left empty) and opens it for you.
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS version from https://nodejs.org then run setup.bat again.
  pause
  exit /b 1
)
if exist .env (
  echo .env already exists - leaving it unchanged.
) else (
  copy .env.example .env >nul
  echo Created .env. Paste your NVIDIA key after LLM_API_KEY= and save the file.
)
start notepad .env
echo.
echo Next: double-click start.bat
pause
