# One-command launcher for unified Kathmandu Crisis Command (Frontend + Backend on port 8000)
$ErrorActionPreference = "Stop"

Write-Host "Building frontend-app..." -ForegroundColor Cyan
Push-Location "$PSScriptRoot\frontend-app"
npm.cmd run build
Pop-Location

Write-Host "Starting unified CRISIS-X server at http://localhost:8000 ..." -ForegroundColor Green
Push-Location "$PSScriptRoot\backend"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
Pop-Location
