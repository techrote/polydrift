@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Node.js is required.& pause & exit /b 1)
set "POLYDRIFT_PORT=41728"
powershell -NoProfile -Command "$u='http://127.0.0.1:41728/'; try {$ok=(Invoke-WebRequest $u -TimeoutSec 1).Content.Contains('POLYDRIFT / Cloudline')}catch{$ok=$false}; if(!$ok){Start-Process node -ArgumentList 'tools/preview.mjs' -WorkingDirectory (Get-Location).Path -WindowStyle Hidden; for($i=0;$i -lt 20 -and !$ok;$i++){Start-Sleep -Milliseconds 250;try{$ok=(Invoke-WebRequest $u -TimeoutSec 1).Content.Contains('POLYDRIFT / Cloudline')}catch{}}}; if(!$ok){throw 'Polydrift could not start on port 41728'}; Start-Process $u"
if errorlevel 1 pause

