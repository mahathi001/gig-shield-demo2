# GigShield — Phase 2

Parametric micro-insurance demo for food-delivery gig workers: Django 5 + DRF backend, React 19 PWA, exclusions engine, premium/actuarial math, Open-Meteo triggers, fraud scoring (rules + IsolationForest), and admin trigger simulator.

## Architecture

```mermaid
flowchart LR
  subgraph client [React PWA]
    WD[Dashboard]
    PP[Purchase]
    CH[Claims]
    AD[Admin]
  end
  subgraph api [Django REST]
    A[Auth JWT]
    P[Policies]
    T[Triggers]
    C[Claims]
  end
  subgraph async [Celery]
    W[Weather task]
  end
  client --> api
  W --> api
```

## Quick start (Windows)

```powershell
cd c:\path\to\gig
.\scripts\setup.ps1
.\scripts\run.ps1
```

- API: http://127.0.0.1:8000  
- App: http://127.0.0.1:5173 (proxies `/api` to Django)

### Manual

```powershell
.\.venv\Scripts\pip install -r backend\requirements.txt
cd backend
..\..\.venv\Scripts\python.exe manage.py migrate
..\..\.venv\Scripts\python.exe manage.py seed_demo
..\..\.venv\Scripts\python.exe manage.py train_fraud_model
..\..\.venv\Scripts\python.exe manage.py runserver
```

```powershell
cd frontend
npm install
npm run dev
```

## Demo credentials (after `seed_demo`)

| User     | Password   | Role   |
|----------|------------|--------|
| `rider`  | `rider123` | Worker |
| `admin`  | `admin123` | Admin  |

## Key API routes

- `POST /api/auth/register/`, `POST /api/auth/login/`, `GET /api/auth/profile/`
- `GET/POST /api/policies/`, `POST /api/policies/purchase/`, `GET /api/policies/preview/`
- `GET /api/exclusions/`, `GET /api/exclusions/check/`
- `GET /api/weather/current/`, `GET /api/weather/forecast/`
- `POST /api/admin/triggers/create/`, `GET /api/admin/dashboard/` (admin JWT)

## Docker

```bash
docker compose up --build
```

Backend runs migrations + seed + train on startup. Add Celery worker/beat services for async weather polling.

## Project layout

- `backend/` — Django project `gigshield`, apps: `workers`, `policies`, `triggers`, `claims`, `payouts`, `admin_panel`, `ml_app`
- `frontend/` — Vite + React + Tailwind (Dark Fintech UI kit)
- `scripts/` — `setup.ps1`, `run.ps1`
- `docs/` — design notes + plan copy

## Celery (optional local)

With Redis running:

```powershell
celery -A gigshield worker -l info
celery -A gigshield beat -l info
```

In **DEBUG**, trigger create and payout receipt run **synchronously** so the demo works without a worker.

## License

Hackathon / demo — not production insurance or legal advice.
