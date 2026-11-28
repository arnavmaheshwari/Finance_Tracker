@echo off
cd /d "%~dp0"
where corepack.cmd >nul 2>nul
if errorlevel 1 goto missing_corepack

corepack pnpm --dir apps/api auth:recover-admin
if errorlevel 1 goto failed

echo.
echo Recovery completed. Sign in with the temporary password and change it.
pause
exit /b 0

:missing_corepack
echo Corepack was not found. Install Node.js 18 or newer, then reopen this file.
pause
exit /b 1

:failed
echo.
echo Recovery did not complete. Read the message above and try again.
pause
exit /b 1
