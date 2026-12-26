import sys
from pathlib import Path

# Ensure backend/ is on sys.path for imports
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient

from app.graph import build_road_graph, shortest_path_for_unit, update_edge_threat_status
from app.main import app
from app.models import ChaosEventRequest, ChaosEventType, UnitStatus, UnitType
from app.optimizer import compute_sector_priorities, run_optimization_pipeline, solve_rationing_milp
from app.scenarios import create_default_scenario
from app.simulator import CrisisSimulator


def test_rationing_respects_supply_and_capacity():
    state = create_default_scenario()
    update_edge_threat_status(state)
    compute_sector_priorities(state)

    allocations = solve_rationing_milp(state)
    assert len(allocations) == len(state.sectors)

    total_med = sum(b.medical for b in allocations.values())
    total_wat = sum(b.water for b in allocations.values())
    total_pow = sum(b.power for b in allocations.values())
    total_weight = sum(b.total_weight_kg() for b in allocations.values())

    assert total_med <= sum(d.inventory.medical for d in state.depots)
    assert total_wat <= sum(d.inventory.water for d in state.depots)
    assert total_pow <= sum(d.inventory.power for d in state.depots)
    assert total_weight <= sum(u.capacity_kg for u in state.units) + 1e-6
    assert total_weight > 0


def test_threat_blocks_ugv_but_not_drone():
    state = create_default_scenario()
    update_edge_threat_status(state)
    road_graph = build_road_graph(state)

    # Confirm at least one edge is blocked by initial threat zones
    assert any(e.blocked_by_threat for e in state.edges)

    # Drone can reach any sector directly from TIA Hub
    dist_drone, route_drone = shortest_path_for_unit(
        state, UnitType.DRONE, 85.3592, 27.6966, "sector-1", road_graph
    )
    assert dist_drone > 0 and len(route_drone) == 1

    # UGV can still route around threats via alternate Kathmandu roads
    dist_ugv, route_ugv = shortest_path_for_unit(
        state, UnitType.UGV, 85.3592, 27.6966, "sector-6", road_graph
    )
    assert dist_ugv > 0 and len(route_ugv) >= 1


def test_full_optimization_pipeline_dispatches_units():
    state = create_default_scenario()
    allocations, logs, solve_ms = run_optimization_pipeline(state)

    assert solve_ms < 2000.0
    assert len(logs) > 0
    en_route = [u for u in state.units if u.status == UnitStatus.EN_ROUTE]
    assert len(en_route) > 0
    for u in en_route:
        assert u.cargo.total_units() > 0
        assert len(u.assigned_route) > 0


def test_chaos_events_and_simulation_ticks():
    sim = CrisisSimulator()
    sim.optimize_now()

    initial_tick = sim.state.tick
    sim.step_tick()
    assert sim.state.tick == initial_tick + 1

    # Expand threat
    sim.inject_chaos(ChaosEventRequest(event_type=ChaosEventType.EXPAND_THREAT))
    assert any("Threat" in log.message for log in sim.state.decision_logs)

    # Road collapse
    sim.inject_chaos(ChaosEventRequest(event_type=ChaosEventType.ROAD_COLLAPSE))
    assert any(e.blocked_by_collapse for e in sim.state.edges)

    # Casualty surge
    sim.inject_chaos(ChaosEventRequest(event_type=ChaosEventType.CASUALTY_SURGE, target_id="sector-1"))
    sec1 = next(s for s in sim.state.sectors if s.id == "sector-1")
    assert sec1.critical_casualties >= 60

    # Unit failure
    sim.inject_chaos(ChaosEventRequest(event_type=ChaosEventType.UNIT_FAILURE, target_id="drone-1"))
    d1 = next(u for u in sim.state.units if u.id == "drone-1")
    assert d1.status == UnitStatus.DISABLED


def test_fastapi_endpoints():
    client = TestClient(app)

    r_health = client.get("/api/health")
    assert r_health.status_code == 200
    assert r_health.json()["status"] == "ok"

    r_state = client.get("/api/state")
    assert r_state.status_code == 200
    data = r_state.json()
    assert len(data["sectors"]) == 9
    assert len(data["units"]) == 10

    r_opt = client.post("/api/optimize")
    assert r_opt.status_code == 200
    assert r_opt.json()["kpis"]["last_solve_ms"] >= 0

    r_chaos = client.post("/api/chaos", json={"event_type": "ROAD_COLLAPSE"})
    assert r_chaos.status_code == 200
    assert r_chaos.json()["kpis"]["blocked_roads"] >= 1

    r_reset = client.post("/api/simulation/reset")
    assert r_reset.status_code == 200
    assert r_reset.json()["tick"] == 0
