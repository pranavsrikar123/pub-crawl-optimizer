# Pub Crawl Optimiser

Full-stack app — React (Vite) frontend + FastAPI backend with a Gurobi MIP solver — that builds a London pub crawl from a postcode, time budget, walking preference, and stamina level. Pulls pub data live from OpenStreetMap.

## Local setup

### 1. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # fill in WLS creds if running outside an academic network
uvicorn server:app --reload --port 8000
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env
# edit .env: set VITE_MAPBOX_TOKEN (free at https://account.mapbox.com)
# leave VITE_API_BASE empty for local dev — vite proxies /api -> :8000
npm install
npm run dev
```

Open http://localhost:3000.

## Gurobi licensing

The backend uses `gurobipy`. For local dev with a hostname-bound academic license, no extra setup. For cloud deployment, request a free Academic Web License Service (WLS) license at https://portal.gurobi.com and set three env vars on the host:

```
WLSACCESSID=...
WLSSECRET=...
LICENSEID=...
```

`gurobipy` reads these automatically — no code changes.

## Deploy

- **Backend:** Railway (FastAPI + Gurobi run cleanly in a long-lived container; Vercel functions don't support `gurobipy` because of the C extension and cold-start memory limits). The `railway.json` and `Procfile` are pre-wired. Set `WLSACCESSID`, `WLSSECRET`, `LICENSEID`, and `FRONTEND_ORIGIN` (your Vercel URL) as env vars.
- **Frontend:** Vercel. Set `VITE_MAPBOX_TOKEN` and `VITE_API_BASE` (your Railway URL).

## How it works

Frontend collects postcode + preferences → POST `/api/optimise` → backend queries OSM for nearby pubs, runs a Gurobi MIP that maximises pub count subject to time / walk-budget / stamina constraints, returns the route as JSON. Frontend renders an animated Mapbox map with per-stop fatigue colouring.
