$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

Write-Host "Starting StoryForge Web Studio at http://127.0.0.1:8000 ..." -ForegroundColor Gray
Start-Process "http://127.0.0.1:8000"
& "$Root\.venv\Scripts\python.exe" -m uvicorn python.web_api:app --host 127.0.0.1 --port 8000
