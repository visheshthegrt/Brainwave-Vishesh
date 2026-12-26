# CRISIS-X // Autonomous Crisis Resource Allocation Engine

An AI-powered disaster response and autonomous logistics command center built for the **Kathmandu Valley** crisis scenario. It optimizes **Medical**, **Water**, and **Power** distribution across isolated survivor sectors using **Google OR-Tools**, threat-aware street routing, and real-time WebSocket telemetry.

---

## Key Features

- **2-Stage Optimization Engine (`backend/app/optimizer.py`):**
  - **Stage 1 (MILP Rationing):** Allocates Medical, Water, and Power across survivor sectors by urgency (`time_to_critical_min`, `critical_casualties`, `population`, `isolation_level`), depot inventory, and fleet payload capacity.
  - **Stage 2 (Heterogeneous VRP Routing):** Routes **Aerial Drones** (direct flight, fast, bypass roadblocks) and **Heavy-Load UGVs** (high payload, constrained to intact Kathmandu roads) around active threat zones.
- **Actual Kathmandu Street Routing (`backend/app/graph.py`, `backend/app/kathmandu_roads.json`):**
  - Uses real OpenStreetMap road geometries (Ring Road, Araniko Highway, and arterial corridors) with Shapely threat-polygon intersection detection.
- **Live Command-Center UI (`frontend-app/`):**
  - Interactive Leaflet tactical map of Kathmandu Valley with **Light/Dark liquid-glass HUD**, `1x/2x/3x` simulation speed control, sector & fleet inspectors, **Active Deliveries**, **Suggested Response Plan**, and **AI Decision Log**.
- **Chaos ("What-If") Injector:**
  - Trigger `EXPAND_THREAT`, `ROAD_COLLAPSE`, `CASUALTY_SURGE`, or `UNIT_FAILURE` mid-simulation and watch the engine re-optimize and reroute units in real time.

---

## Tech Stack

- **Backend:** Python 3.12, FastAPI, Uvicorn, Google OR-Tools, NetworkX, Shapely, Pydantic, WebSockets
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Leaflet, Lucide Icons

---

## Quick Start (Local)

### One-Command Unified Launch (Windows PowerShell)
Builds `frontend-app/` and serves both the UI and FastAPI/WebSocket backend at `http://localhost:8000`:

```powershell
.\start.ps1
```

### Manual Setup

**Backend (`http://localhost:8000`):**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

**Frontend Dev (`http://localhost:5174`):**
```powershell
cd frontend-app
npm install
npm run dev
```

**Run Backend Tests:**
```powershell
backend\.venv\Scripts\pytest.exe backend\tests\test_optimizer.py -v
```

---

## Deployment

- **Frontend (`frontend-app/`):** Ready for **Vercel** via `frontend-app/vercel.json`. Set `VITE_API_URL` to your deployed backend URL.
- **Backend (`backend/`):** Ready for **Render** (`render.yaml`), **Railway**, or **Docker** (`backend/Dockerfile`).
