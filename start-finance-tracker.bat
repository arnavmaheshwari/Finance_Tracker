@echo off
cd /d "%~dp0"
where corepack.cmd >nul 2>nul
if errorlevel 1 (
    echo Corepack was not found. Install Node.js 18 or newer, then reopen this file.
    pause
    exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -NoExit -File "%~dp0start-finance-tracker.ps1"
