@echo off
setlocal
cd /d "%~dp0"
set VITE_CONFIG_NATIVE_IGNORE_WARNING=true

if not exist node_modules call npm install
if exist dist-electron rmdir /s /q dist-electron
call npx tsc -p tsconfig.electron.json
if errorlevel 1 pause & exit /b 1
call npm run dev
endlocal
