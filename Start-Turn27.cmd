@echo off
setlocal
cd /d "%~dp0"
set NEXT_TELEMETRY_DISABLED=1
where.exe node >nul 2>nul || goto :missing
node -e "if(Number(process.versions.node.split('.')[0])<24)process.exit(1)" || goto :missing
if not exist "node_modules\next\package.json" (
  call npm.cmd ci --include=dev --no-audit --no-fund
  if errorlevel 1 goto :failed
)
call npm.cmd run seed
if errorlevel 1 goto :failed
if not exist ".next-store\BUILD_ID" (
  call npm.cmd run build
  if errorlevel 1 goto :failed
)
echo Open http://127.0.0.1:4532/ when Ready appears. Keep this window open.
call npm.cmd start
if errorlevel 1 goto :failed
exit /b 0
:missing
echo Install Node.js 24 or later with npm.
:failed
echo Turn 27 could not start. Check the error above and whether port 4532 is available.
pause
exit /b 1
