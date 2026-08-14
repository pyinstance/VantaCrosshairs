@echo off
setlocal
cd /d "%~dp0"
set VITE_CONFIG_NATIVE_IGNORE_WARNING=true

if not exist node_modules call npm install
call npm run dist
if errorlevel 1 pause & exit /b 1
echo.
echo Installer created in the release folder.
pause
endlocal
