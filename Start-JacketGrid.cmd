@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set NEXT_TELEMETRY_DISABLED=1
rem The previous server can still hold JacketGrid-start.log open.
rem Keep the launch log separate from long-running server output.
set "LOG=%~dp0JacketGrid-launch.log"
set "JACKETGRID_PREVIEW_LOG=%LOG%"
>"%LOG%" echo Starting JacketGrid on %DATE% at %TIME%
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
where.exe node >>"%LOG%" 2>&1 || goto :missing
node -e "console.log(process.version);if(Number(process.versions.node.split('.')[0])<24)process.exit(1)" >>"%LOG%" 2>&1 || goto :missing
echo Checking for an existing JacketGrid server...
set "JACKETGRID_PREVIEW_PORT=4534"
node scripts\local-preview.mjs --check
if errorlevel 2 (
  set "JACKETGRID_PREVIEW_PORT=4535"
  node scripts\local-preview.mjs --check
  if errorlevel 2 goto :busy
)
if not errorlevel 1 exit /b 0
>>"%LOG%" echo Selected http://127.0.0.1:%JACKETGRID_PREVIEW_PORT%/
title JacketGrid - http://127.0.0.1:%JACKETGRID_PREVIEW_PORT%/ - Keep this window open
if not exist "node_modules\next\dist\bin\next" (
  echo Installing local dependencies...
  call npm.cmd ci --include=dev --no-audit --no-fund >>"%LOG%" 2>&1
  if errorlevel 1 goto :failed
)
echo Preparing the JacketGrid catalog...
node node_modules\tsx\dist\cli.mjs scripts\seed.ts >>"%LOG%" 2>&1
if errorlevel 1 goto :failed
if not exist ".next-jacketgrid\BUILD_ID" (
  echo Building JacketGrid for the first time...
  node node_modules\next\dist\bin\next build --webpack >>"%LOG%" 2>&1
  if errorlevel 1 goto :failed
)
if not "%TURN_CATALOG_OFFLINE%"=="1" (
  echo Caching racing photos for the local store in the background.
  start "" /b node node_modules\tsx\dist\cli.mjs scripts\cachePhotos.ts --all > ".store\catalog-photos.log" 2>&1
)
echo Starting JacketGrid on http://127.0.0.1:%JACKETGRID_PREVIEW_PORT%/ - keep this window open.
start "" /b node scripts\local-preview.mjs
node node_modules\next\dist\bin\next start -H 127.0.0.1 -p %JACKETGRID_PREVIEW_PORT%
if errorlevel 1 goto :failed
exit /b 0
:busy
>>"%LOG%" echo Ports 4534 and 4535 are busy. Close the older JacketGrid window and try again.
goto :failed
:missing
>>"%LOG%" echo Install Node.js 24 or later with npm.
:failed
type "%LOG%"
echo JacketGrid could not start. Details are saved in "%LOG%".
pause
exit /b 1
