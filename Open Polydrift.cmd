@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Node.js is required.& pause & exit /b 1)
if /i "%~1"=="--print-url" goto :print_url
set "POLYDRIFT_URL="
for /f "delims=" %%U in ('node tools\preview.mjs --launch') do set "POLYDRIFT_URL=%%U"
if not defined POLYDRIFT_URL (
  echo Polydrift could not find a verified local preview.
  pause
  exit /b 1
)
echo Local-only preview: shared scores and ghosts are unavailable.
start "" "%POLYDRIFT_URL%"
exit /b %errorlevel%

:print_url
node tools\preview.mjs --launch
exit /b %errorlevel%
