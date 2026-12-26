from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Set

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.models import (
    ChaosEventRequest,
    DispatchRequest,
    DispatchResponse,
    RerouteRequest,
    SpeedRequest,
    WorldState,
)
from app.simulator import CrisisSimulator

simulator = CrisisSimulator()
ws_clients: Set[WebSocket] = set()


async def _broadcast_state() -> None:
    if not ws_clients:
        return
    payload = simulator.state.model_dump_json()
    dead: Set[WebSocket] = set()
    for ws in list(ws_clients):
        try:
            await ws.send_text(payload)
        except Exception:
            dead.add(ws)
    ws_clients.difference_update(dead)


async def _simulation_loop() -> None:
    while True:
        await asyncio.sleep(1.0)
        if simulator.state.running:
            simulator.step_tick()
            await _broadcast_state()


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(_simulation_loop())
    try:
        yield
    finally:
        task.cancel()


app = FastAPI(
    title="Autonomous Crisis Resource Allocation Engine",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> dict:
    return {
        "status": "ok",
        "tick": simulator.state.tick,
        "running": simulator.state.running,
    }


@app.get("/api/state", response_model=WorldState)
def get_state() -> WorldState:
    return simulator.state


@app.post("/api/simulation/start", response_model=WorldState)
async def start_simulation() -> WorldState:
    if not simulator.state.running:
        simulator.state.running = True
        simulator.optimize_now()
        await _broadcast_state()
    return simulator.state


@app.post("/api/simulation/pause", response_model=WorldState)
async def pause_simulation() -> WorldState:
    simulator.state.running = False
    await _broadcast_state()
    return simulator.state


@app.post("/api/simulation/reset", response_model=WorldState)
async def reset_simulation() -> WorldState:
    simulator.reset()
    await _broadcast_state()
    return simulator.state


@app.post("/api/simulation/speed", response_model=WorldState)
async def set_simulation_speed(req: SpeedRequest) -> WorldState:
    simulator.set_speed(req.speed)
    await _broadcast_state()
    return simulator.state


@app.post("/api/optimize", response_model=WorldState)
async def trigger_optimize() -> WorldState:
    simulator.optimize_now()
    await _broadcast_state()
    return simulator.state


@app.post("/api/dispatch", response_model=DispatchResponse)
async def dispatch_fleet_unit(req: DispatchRequest) -> DispatchResponse:
    result = simulator.dispatch_one(req.sector_id)
    if result.dispatched:
        await _broadcast_state()
    return result


@app.post("/api/reroute", response_model=WorldState)
async def reroute_unit(req: RerouteRequest) -> WorldState:
    simulator.reroute_unit(req.unit_id)
    await _broadcast_state()
    return simulator.state


@app.post("/api/chaos", response_model=WorldState)
async def inject_chaos(req: ChaosEventRequest) -> WorldState:
    simulator.inject_chaos(req)
    await _broadcast_state()
    return simulator.state


@app.websocket("/ws/telemetry")
async def telemetry_ws(websocket: WebSocket) -> None:
    await websocket.accept()
    ws_clients.add(websocket)
    try:
        await websocket.send_text(simulator.state.model_dump_json())
        while True:
            # Keep connection alive; ignore client pings
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_clients.discard(websocket)
    except Exception:
        ws_clients.discard(websocket)


FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend-app" / "dist"
if (FRONTEND_DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")


@app.get("/{full_path:path}")
def serve_frontend(full_path: str):
    """Serve the built React frontend (SPA) when frontend-app/dist exists."""
    index_file = FRONTEND_DIST / "index.html"
    if not index_file.exists():
        return {"message": "Frontend not built yet. Run 'npm run build' in frontend-app/."}
    candidate = FRONTEND_DIST / full_path
    if full_path and candidate.is_file():
        return FileResponse(str(candidate))
    return FileResponse(str(index_file))
