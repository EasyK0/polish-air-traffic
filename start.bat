@echo off
setlocal
cd /d "%~dp0"

REM ==========================================================
REM Flight map
REM   start.bat           - only the map (the days saved in the folder data\)
REM   start.bat export    - first run export.mjs, then open the map
REM For options such as --date=2026-11-03 run node export.mjs itself: a .bat file splits them at "=".
REM API keys: api_key.txt (template: api_key.template.txt)
REM ==========================================================

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is missing. Install it from https://nodejs.org
  pause
  exit /b 1
)

if /i "%~1"=="export" (
  if not exist "api_key.txt" (
    echo api_key.txt is missing. Copy api_key.template.txt to api_key.txt and fill in the keys.
    pause
    exit /b 1
  )
  echo [1/2] Exporting flights...
  node export.mjs %2 %3 %4 %5
  if errorlevel 1 echo The export failed or is incomplete. The map will show the saved days.
) else (
  node export.mjs --index-only
)

REM The server is for this computer only (--bind 127.0.0.1): the folder holds api_key.txt,
REM so nobody else on the same Wi-Fi network can download it.
echo [2/2] Server http://localhost:8000 (this computer only) ...
for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":8000 " ^| findstr "LISTENING"') do taskkill /f /pid %%P >nul 2>nul

where python >nul 2>nul
if errorlevel 1 (
  start "Flight map - server" /min cmd /c "py -m http.server 8000 --bind 127.0.0.1"
) else (
  start "Flight map - server" /min cmd /c "python -m http.server 8000 --bind 127.0.0.1"
)
timeout /t 2 /nobreak >nul
start "" "http://localhost:8000/index.html"
exit /b 0
