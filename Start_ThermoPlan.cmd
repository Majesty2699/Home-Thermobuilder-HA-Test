@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js ist nicht im PATH. Bitte Node.js LTS installieren oder direkt index.html verwenden.
  pause
  exit /b 1
)
where git >nul 2>nul
if errorlevel 1 (
  for /d %%G in ("%LOCALAPPDATA%\GitHubDesktop\app-*") do if exist "%%~fG\resources\app\git\cmd\git.exe" set "THERMOPLAN_GIT=%%~fG\resources\app\git\cmd\git.exe"
)
node startup-update.mjs
if errorlevel 10 exit /b 0
set "THERMOPLAN_RESTART_MANAGED=1"
:runserver
node server.mjs
if "%errorlevel%"=="75" (
  set "THERMOPLAN_NO_OPEN=1"
  goto runserver
)
pause
