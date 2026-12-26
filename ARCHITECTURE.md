# Autonomous Crisis Resource Allocation Engine — System Architecture

> **Problem Statement:** Formulate an AI decision engine that optimizes **medical supply, water, and power** distribution across isolated survivor sectors under constrained logistics and shifting threat perimeters.

---

## 1. High-Level System Architecture

```
+-------------------------------------------------------------------+
|                  Frontend (React + Vite + Tailwind + Leaflet)     |
|  - Tactical Map (Sectors, Depots, Threat Polygons, Live Units)    |
|  - Chaos / "What-If" Event Injector                               |
|  - Resource Rationing & Criticality Telemetry                     |
|  - Explainable Decision Log                                       |
+---------------------------------+---------------------------------+
                                  | REST (Control/Scenarios) + WebSocket (Live Ticks)
+---------------------------------v---------------------------------+
|                    Backend (Python + FastAPI)                     |
|                                                                   |
|  +-----------------------+     +-------------------------------+  |
|  |  Simulation Engine    |     |  OR-Tools Optimization Engine |  |
|  |  - Tick Clock (1Hz)   |---->|  Stage 1: Rationing (MILP)    |  |
|  |  - Resource Burn Rate |     |  Stage 2: Routing (VRP/CVRP)  |  |
|  |  - Threat Expansion   |<----|  - Threat-Aware Graph Weights |  |
|  |  - Unit Movement      |     |  - Drone vs. UGV Constraints  |  |
|  +-----------+-----------+     +---------------+---------------+  |
|              |                                 |                  |
|  +-----------v---------------------------------v---------------+  |
|  |              Explainable Decision & State Store             |  |
|  |  - In-Memory World State (Pydantic Models)                  |  |
|  |  - Delta / Rationale Generator (Why allocations shifted)    |  |
|  +-------------------------------------------------------------+  |
+-------------------------------------------------------------------+
```

---

## 2. Tech Stack

### Backend
- **Framework:** FastAPI + Uvicorn (async REST + WebSocket streaming)
- **Optimization:** `ortools` (Linear/MIP Solver `pywraplp` for rationing; `routing` / `pywrapcp` for vehicle routing)
- **Graph & Geometry:** `networkx` (tactical road/airspace graph & shortest-path precomputation) + `shapely` (2D threat polygon intersection checks)
- **Validation & State:** Pydantic v2
- **Testing:** `pytest` + `httpx`

### Frontend (for Phase 2)
- **Framework:** React + TypeScript + Vite
- **Styling:** Tailwind CSS
- **Map:** Leaflet (`react-leaflet`) with a simulated 2D tactical grid/coordinate space (`L.CRS.Simple` or bounded lat/lng region)

---

## 3. Core Domain Model (`backend/app/models.py`)

| Entity | Key Attributes | Notes |
| :--- | :--- | :--- |
| **ResourceType** | `MEDICAL`, `WATER`, `POWER` | Three core commodities |
| **SurvivorSector** | `id`, `name`, `x`, `y`, `population`, `critical_casualties`, `stock{M,W,P}`, `burn_rate{M,W,P}`, `isolation_level`, `priority_score` | `priority_score` dynamically computed from casualties, time-to-zero stock, and isolation |
| **SupplyDepot** | `id`, `name`, `x`, `y`, `inventory{M,W,P}`, `active` | Source nodes; can be disabled by threat events |
| **AutonomousUnit** | `id`, `type` (`DRONE` \| `UGV`), `x`, `y`, `capacity_kg`, `range_km`, `speed_kph`, `battery_pct`, `status`, `assigned_route`, `cargo{M,W,P}` | **Drones:** fast, fly over roadblocks/floods, low payload.<br>**UGVs:** high payload (water/generators), restricted to intact roads outside threat zones. |
| **ThreatZone** | `id`, `type` (`FLOOD` \| `FIRE` \| `COLLAPSE` \| `HAZMAT`), `center_x`, `center_y`, `radius`, `severity`, `growth_rate` | Expands over simulation ticks or via Chaos Injector; blocks UGV edges and penalizes Drone risk. |
| **TacticalGraph** | `nodes` (depots, sectors, waypoints), `edges` (road segments with distance, `blocked`, `risk_score`) | Recomputed whenever a ThreatZone moves/expands or a road collapses. |

---

## 4. Two-Stage AI & Optimization Engine

Running a single monolithic solver for both multi-commodity rationing and multi-trip heterogeneous routing can stall under real-time demo constraints. We split it into a fast **2-stage pipeline** (< 300ms target solve time):

### Stage 1: Adaptive Rationing & Priority Allocation (MILP — `ortools.linear_solver`)
- **Inputs:** Current depot inventories, sector stocks, burn rates, casualty counts, and fleet total capacity.
- **Objective Function:** Maximize weighted survival utility while minimizing unmet critical demand and starvation time:
  $$\max \sum_{s \in S} \sum_{r \in R} w_{s,r} \cdot x_{s,r} - \lambda \sum_{s \in S} \text{shortfall}_{s,r}$$
  where $w_{s,r}$ scales with `critical_casualties`, `1 / time_to_depletion`, and `isolation_level`.
- **Constraints:**
  - Depot supply limits: $\sum_s x_{s,r} \le \text{Inventory}_r$
  - Minimum survival floor for critical sectors (equity/fairness constraint so no sector is completely starved unless unreachable).
  - Total weight/volume of allocated $\{M, W, P\}$ fits within available fleet dispatch capacity.
- **Output:** Target delivery manifest per sector: `AllocationPlan[sector_id] -> {medical, water, power}`.

### Stage 2: Threat-Aware Heterogeneous Routing (VRP — `ortools.constraint_solver`)
- **Inputs:** `AllocationPlan`, active `AutonomousUnit`s (`DRONE` vs. `UGV`), and the `TacticalGraph` distance/risk matrix.
- **Graph Pre-processing:**
  - For **UGVs**: Edges intersecting `ThreatZone` polygons are marked impassable ($\infty$ cost).
  - For **Drones**: Edges over `FIRE`/`HAZMAT` incur a risk/battery penalty, but `FLOOD`/`COLLAPSE` roadblocks are ignored.
- **Constraints:**
  - Heterogeneous vehicle capacities (`capacity_kg`) and max route distance (`range_km`).
  - Commodity compatibility (e.g., heavy mobile power generators require UGVs; urgent medical kits prefer Drones).
- **Output:** Ordered waypoint routes + cargo manifests for every active unit.

### Explainable Decision Layer
Every re-optimization diffs the previous plan against the new plan and emits structured human-readable logs:
- e.g., *"Rerouted UGV-2 away from Bridge B4 (Flood Threat) via North Ridge; dispatched Drone-1 with 40kg Medical to Sector 3 (time-to-depletion < 18 min)."*

---

## 5. Simulation Loop & Chaos ("What-If") Injector

1. **Tick Loop (1 Hz):**
   - Decrement sector `{medical, water, power}` by `burn_rate`.
   - Advance `AutonomousUnit` positions along their active `assigned_route`; deliver cargo upon sector arrival.
   - Expand active `ThreatZone` radii if `growth_rate > 0`.
   - **Auto-Trigger Re-optimization** if:
     - A threat newly intersects an active route,
     - A sector crosses a critical threshold (e.g., < 20% stock), or
     - A user triggers a Chaos Event.
2. **Chaos Events (Demo Triggers):**
   - `EXPAND_THREAT`: Expands a hazard perimeter or spawns a new one.
   - `ROAD_COLLAPSE`: Severs specific tactical graph edges.
   - `CASUALTY_SURGE`: Spikes medical/water demand in a chosen sector.
   - `UNIT_FAILURE`: Disables a Drone or UGV mid-mission, forcing immediate fleet redistribution.

---

## 6. API & WebSocket Contract

### REST Endpoints
- `GET /api/health` — Service & solver health check.
- `GET /api/state` — Full snapshot of sectors, depots, units, threats, graph, and decision logs.
- `POST /api/simulation/start` | `/pause` | `/reset` — Control simulation loop (supports preset scenarios).
- `POST /api/optimize` — Force an immediate Stage 1 + Stage 2 re-optimization.
- `POST /api/chaos` — Inject a `"What-If"` event (`{ "event_type": "...", "target_id": "...", "params": {...} }`).

### WebSocket
- `WS /ws/telemetry` — Pushes live state ticks (unit coordinates, sector stock levels, threat perimeters, and new decision log entries) to the React + Leaflet UI.

---

## 7. Proposed Repository Structure

```
Brainwave-Vishesh/
├── ARCHITECTURE.md
├── backend/
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, REST & WS routes
│   │   ├── models.py            # Pydantic domain models & API schemas
│   │   ├── scenarios.py         # Preset crisis maps (sectors, depots, graph, fleet)
│   │   ├── graph.py             # NetworkX + Shapely threat-aware routing matrix
│   │   ├── optimizer.py         # OR-Tools Stage 1 (MILP) & Stage 2 (VRP)
│   │   └── simulator.py         # Async tick loop, movement, burn rates, chaos events
│   └── tests/
│       └── test_optimizer.py    # Unit tests for rationing, threat rerouting, chaos
└── frontend/                    # (Phase 2: React + Vite + Tailwind + Leaflet)
```

---

## 8. Build Order

1. **Backend Core (Current Phase):** Domain models, preset scenario, threat-aware graph, OR-Tools 2-stage solver, simulation loop, FastAPI endpoints + WebSocket, and `pytest` verification.
2. **Frontend Command Center:** Vite + React + Tailwind + Leaflet map with live unit animation, sector criticality cards, decision log feed, and one-click Chaos Injector buttons.
3. **Demo Polish:** Scenario presets, KPI summary (survival rate, response time, unmet demand %), and rehearsal of the live "What-If" disaster trigger.
