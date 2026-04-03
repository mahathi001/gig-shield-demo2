# Run backend (8000) and frontend (5173) — open two terminals or use jobs
$root = Split-Path $PSScriptRoot -Parent
$py = Join-Path $root ".venv\Scripts\python.exe"

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; & '$py' manage.py runserver"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm run dev"

Write-Host "Started Django on http://127.0.0.1:8000 and Vite on http://127.0.0.1:5173"
