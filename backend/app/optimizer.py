from __future__ import annotations

import math
import time
from typing import Dict, List, Tuple

try:
    from ortools.constraint_solver import pywrapcp, routing_enums_pb2
    from ortools.linear_solver import pywraplp
    ORTOOLS_AVAILABLE = True
except (ImportError, OSError):
    pywrapcp = None  # type: ignore[assignment]
    routing_enums_pb2 = None  # type: ignore[assignment]
    pywraplp = None  # type: ignore[assignment]
    ORTOOLS_AVAILABLE = False

from app.graph import (
    build_road_graph,
    is_sector_reachable,
    shortest_path_for_unit,
    update_edge_threat_status,
)
from app.models import (
    AutonomousUnit,
    RESOURCE_WEIGHT_KG,
    ResourceBundle,
    ResourceType,
    RouteStep,
    SurvivorSector,
    UnitStatus,
    UnitType,
    WorldState,
)


def compute_sector_priorities(state: WorldState) -> None:
    """Update priority_score and time_to_critical_min for every survivor sector."""
    for s in state.sectors:
        med_time = s.stock.medical / max(s.burn_rate.medical, 0.1)
        wat_time = s.stock.water / max(s.burn_rate.water, 0.1)
        pow_time = s.stock.power / max(s.burn_rate.power, 0.1)

        min_ticks = min(med_time, wat_time, pow_time)
        s.time_to_critical_min = round(min_ticks * 2.0, 1)  # 1 tick = 2 simulated minutes

        urgency = 100.0 / (min_ticks + 1.0)
        casualty_factor = s.critical_casualties * 2.5
        pop_factor = s.population * 0.05
        s.priority_score = round((urgency + casualty_factor + pop_factor) * (1.0 + 0.15 * s.isolation_level), 2)


def _compute_sector_demand(sector: SurvivorSector, horizon_ticks: float = 12.0) -> ResourceBundle:
    """Target replenishment needed to sustain a sector over the planning horizon."""
    med_need = max(0.0, sector.burn_rate.medical * horizon_ticks + sector.critical_casualties * 0.6 - sector.stock.medical)
    wat_need = max(0.0, sector.burn_rate.water * horizon_ticks + sector.population * 0.03 - sector.stock.water)
    pow_need = max(0.0, sector.burn_rate.power * horizon_ticks - sector.stock.power)
    return ResourceBundle(
        medical=round(med_need),
        water=round(wat_need),
        power=round(pow_need),
    )


def _solve_rationing_fallback(state: WorldState) -> Dict[str, ResourceBundle]:
    """Pure-Python marginal-utility rationing fallback when OR-Tools DLLs are blocked."""
    road_graph = build_road_graph(state)
    rem_med = sum(d.inventory.medical for d in state.depots if d.active)
    rem_wat = sum(d.inventory.water for d in state.depots if d.active)
    rem_pow = sum(d.inventory.power for d in state.depots if d.active)
    rem_cap = sum(u.capacity_kg for u in state.units if u.status != UnitStatus.DISABLED)

    demands = {s.id: _compute_sector_demand(s) for s in state.sectors}
    allocations: Dict[str, ResourceBundle] = {s.id: ResourceBundle() for s in state.sectors}

    # Allocate in priority order, starting with critical medical, then water, then power
    for s in sorted(state.sectors, key=lambda sec: sec.priority_score, reverse=True):
        if not is_sector_reachable(state, s.id, road_graph) or rem_cap <= 0:
            continue
        d = demands[s.id]

        med_take = min(d.medical, rem_med, math.floor(rem_cap / RESOURCE_WEIGHT_KG[ResourceType.MEDICAL]))
        rem_med -= med_take
        rem_cap -= med_take * RESOURCE_WEIGHT_KG[ResourceType.MEDICAL]

        wat_take = min(d.water, rem_wat, math.floor(rem_cap / RESOURCE_WEIGHT_KG[ResourceType.WATER]))
        rem_wat -= wat_take
        rem_cap -= wat_take * RESOURCE_WEIGHT_KG[ResourceType.WATER]

        pow_take = min(d.power, rem_pow, math.floor(rem_cap / RESOURCE_WEIGHT_KG[ResourceType.POWER]))
        rem_pow -= pow_take
        rem_cap -= pow_take * RESOURCE_WEIGHT_KG[ResourceType.POWER]

        allocations[s.id] = ResourceBundle(medical=med_take, water=wat_take, power=pow_take)

    return allocations


def solve_rationing_milp(state: WorldState) -> Dict[str, ResourceBundle]:
    """Stage 1: OR-Tools MILP to ration Medical, Water, and Power across sectors."""
    if not ORTOOLS_AVAILABLE:
        return _solve_rationing_fallback(state)

    solver = pywraplp.Solver.CreateSolver("CBC") or pywraplp.Solver.CreateSolver("GLOP")
    if solver is None:
        return _solve_rationing_fallback(state)

    road_graph = build_road_graph(state)
    total_supply = ResourceBundle(
        medical=sum(d.inventory.medical for d in state.depots if d.active),
        water=sum(d.inventory.water for d in state.depots if d.active),
        power=sum(d.inventory.power for d in state.depots if d.active),
    )

    available_units = [u for u in state.units if u.status != UnitStatus.DISABLED]
    fleet_capacity_kg = sum(u.capacity_kg for u in available_units)

    x_vars: Dict[Tuple[str, ResourceType], pywraplp.Variable] = {}
    shortfall_vars: Dict[Tuple[str, ResourceType], pywraplp.Variable] = {}
    objective = solver.Objective()

    demands: Dict[str, ResourceBundle] = {s.id: _compute_sector_demand(s) for s in state.sectors}

    for s in state.sectors:
        reachable = is_sector_reachable(state, s.id, road_graph)
        d = demands[s.id]

        for r_type, r_attr in [
            (ResourceType.MEDICAL, "medical"),
            (ResourceType.WATER, "water"),
            (ResourceType.POWER, "power"),
        ]:
            target_qty = float(getattr(d, r_attr)) if reachable else 0.0
            x = solver.IntVar(0.0, target_qty, f"x_{s.id}_{r_type.value}")
            sf = solver.NumVar(0.0, target_qty, f"sf_{s.id}_{r_type.value}")
            x_vars[(s.id, r_type)] = x
            shortfall_vars[(s.id, r_type)] = sf

            # Link shortfall: x + sf == target_qty
            ct = solver.Constraint(target_qty, target_qty, f"demand_{s.id}_{r_type.value}")
            ct.SetCoefficient(x, 1.0)
            ct.SetCoefficient(sf, 1.0)

            # Weight medical slightly higher when casualties are high
            resource_mult = 1.6 if r_type == ResourceType.MEDICAL else (1.2 if r_type == ResourceType.WATER else 1.0)
            weight = s.priority_score * resource_mult
            objective.SetCoefficient(x, weight)
            objective.SetCoefficient(sf, -weight * 0.5)

    objective.SetMaximization()

    # Supply constraints per resource
    for r_type, r_attr in [
        (ResourceType.MEDICAL, "medical"),
        (ResourceType.WATER, "water"),
        (ResourceType.POWER, "power"),
    ]:
        max_avail = float(getattr(total_supply, r_attr))
        ct_sup = solver.Constraint(0.0, max_avail, f"supply_{r_type.value}")
        for s in state.sectors:
            ct_sup.SetCoefficient(x_vars[(s.id, r_type)], 1.0)

    # Total fleet payload constraint (single-wave dispatch budget)
    if fleet_capacity_kg > 0:
        ct_cap = solver.Constraint(0.0, fleet_capacity_kg, "fleet_capacity")
        for s in state.sectors:
            for r_type in ResourceType:
                ct_cap.SetCoefficient(x_vars[(s.id, r_type)], RESOURCE_WEIGHT_KG[r_type])

    status = solver.Solve()
    allocations: Dict[str, ResourceBundle] = {}
    if status in (pywraplp.Solver.OPTIMAL, pywraplp.Solver.FEASIBLE):
        for s in state.sectors:
            allocations[s.id] = ResourceBundle(
                medical=round(x_vars[(s.id, ResourceType.MEDICAL)].solution_value()),
                water=round(x_vars[(s.id, ResourceType.WATER)].solution_value()),
                power=round(x_vars[(s.id, ResourceType.POWER)].solution_value()),
            )
    return allocations


class _DeliveryTask:
    def __init__(self, sector_id: str, cargo: ResourceBundle):
        self.sector_id = sector_id
        self.cargo = cargo
        self.weight_kg = int(math.ceil(cargo.total_weight_kg()))


def _split_allocations_into_tasks(allocations: Dict[str, ResourceBundle]) -> List[_DeliveryTask]:
    """Split sector allocations into balanced multi-commodity parcels (Drone <= 50kg, UGV <= 180kg)."""
    tasks: List[_DeliveryTask] = []
    for sector_id, bundle in allocations.items():
        if bundle.total_units() <= 0:
            continue

        med_rem = bundle.medical
        wat_rem = bundle.water
        pow_rem = bundle.power

        # First parcel: balanced Drone-sized emergency kit (Med + Water + Power <= 50 kg)
        if med_rem + wat_rem + pow_rem > 0:
            m1 = min(med_rem, 15.0)
            w1 = min(wat_rem, 9.0)
            p1 = min(pow_rem, 4.0)
            if m1 + w1 + p1 > 0:
                tasks.append(_DeliveryTask(sector_id, ResourceBundle(medical=m1, water=w1, power=p1)))
                med_rem -= m1
                wat_rem -= w1
                pow_rem -= p1

        # Remaining bulk parcels (<= 180 kg)
        while med_rem > 0 or wat_rem > 0 or pow_rem > 0:
            m_chunk = min(med_rem, 25.0)
            w_chunk = min(wat_rem, 45.0)
            p_chunk = min(pow_rem, 16.0)
            if m_chunk + w_chunk + p_chunk > 0:
                tasks.append(_DeliveryTask(sector_id, ResourceBundle(medical=m_chunk, water=w_chunk, power=p_chunk)))
            med_rem -= m_chunk
            wat_rem -= w_chunk
            pow_rem -= p_chunk

    return tasks


def _solve_routing_fallback(
    state: WorldState,
    tasks: List[_DeliveryTask],
    available_units: List[AutonomousUnit],
    road_graph,
) -> List[Tuple[str, str, ResourceBundle, List[RouteStep]]]:
    """Nearest-feasible heterogeneous routing fallback when OR-Tools DLLs are blocked."""
    assignments: List[Tuple[str, str, ResourceBundle, List[RouteStep]]] = []
    remaining_tasks = list(tasks)

    for unit in available_units:
        cap_left = unit.capacity_kg
        cur_x, cur_y = unit.x, unit.y
        combined_cargo = ResourceBundle()
        combined_route: List[RouteStep] = []
        first_sector: str | None = None

        while remaining_tasks:
            best_idx = -1
            best_dist = math.inf
            best_steps: List[RouteStep] = []
            for idx, task in enumerate(remaining_tasks):
                if task.weight_kg > cap_left:
                    continue
                dist, steps = shortest_path_for_unit(state, unit.type, cur_x, cur_y, task.sector_id, road_graph)
                if math.isfinite(dist) and dist < best_dist:
                    best_dist = dist
                    best_idx = idx
                    best_steps = steps

            if best_idx == -1:
                break

            chosen = remaining_tasks.pop(best_idx)
            cap_left -= chosen.weight_kg
            if first_sector is None:
                first_sector = chosen.sector_id
            combined_cargo.medical += chosen.cargo.medical
            combined_cargo.water += chosen.cargo.water
            combined_cargo.power += chosen.cargo.power
            combined_route.extend(best_steps)
            cur_x, cur_y = best_steps[-1].x, best_steps[-1].y

        if first_sector is not None and combined_route:
            assignments.append((unit.id, first_sector, combined_cargo, combined_route))

    return assignments


def solve_routing_vrp(
    state: WorldState,
    allocations: Dict[str, ResourceBundle],
) -> List[Tuple[str, str, ResourceBundle, List[RouteStep]]]:
    """Stage 2: OR-Tools VRP assigning active units to delivery tasks under threat constraints.

    Returns list of (unit_id, target_sector_id, cargo, route_steps).
    """
    tasks = _split_allocations_into_tasks(allocations)
    available_units: List[AutonomousUnit] = [
        u for u in state.units if u.status in (UnitStatus.IDLE, UnitStatus.RETURNING)
    ]
    if not tasks or not available_units:
        return []

    road_graph = build_road_graph(state)

    if not ORTOOLS_AVAILABLE:
        return _solve_routing_fallback(state, tasks, available_units, road_graph)

    # Nodes in VRP: [0..U-1] = unit start positions, [U..U+T-1] = task sector nodes
    num_units = len(available_units)
    num_tasks = len(tasks)
    total_nodes = num_units + num_tasks

    starts = list(range(num_units))
    ends = list(range(num_units))

    manager = pywrapcp.RoutingIndexManager(total_nodes, num_units, starts, ends)
    routing = pywrapcp.RoutingModel(manager)

    node_coords: List[Tuple[float, float, str]] = []
    for u in available_units:
        node_coords.append((u.x, u.y, u.depot_id))
    sector_map = {s.id: s for s in state.sectors}
    for t in tasks:
        sec = sector_map[t.sector_id]
        node_coords.append((sec.x, sec.y, sec.id))

    INF_COST = 10_000_000

    # Precompute per-vehicle transit callbacks (Drone vs UGV)
    for v_idx, unit in enumerate(available_units):
        def make_cost_cb(u_type: UnitType):
            def cost_cb(from_index: int, to_index: int) -> int:
                fn = manager.IndexToNode(from_index)
                tn = manager.IndexToNode(to_index)
                if fn == tn or tn < num_units:
                    return 0
                fx, fy, _ = node_coords[fn]
                _, _, target_id = node_coords[tn]
                dist, _ = shortest_path_for_unit(state, u_type, fx, fy, target_id, road_graph)
                if not math.isfinite(dist):
                    return INF_COST
                return int(round(dist * 100))
            return cost_cb

        cb_idx = routing.RegisterTransitCallback(make_cost_cb(unit.type))
        routing.SetArcCostEvaluatorOfVehicle(cb_idx, v_idx)

    # Capacity dimension
    def demand_cb(from_index: int) -> int:
        node = manager.IndexToNode(from_index)
        if node < num_units:
            return 0
        return tasks[node - num_units].weight_kg

    demand_cb_idx = routing.RegisterUnaryTransitCallback(demand_cb)
    routing.AddDimensionWithVehicleCapacity(
        demand_cb_idx,
        0,
        [int(u.capacity_kg) for u in available_units],
        True,
        "Capacity",
    )

    # Allow dropping tasks with high penalty if fleet/roads cannot cover all
    for task_idx in range(num_tasks):
        routing.AddDisjunction([manager.NodeToIndex(num_units + task_idx)], 500_000)

    search_params = pywrapcp.DefaultRoutingSearchParameters()
    search_params.first_solution_strategy = routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
    search_params.time_limit.FromMilliseconds(250)

    solution = routing.SolveWithParameters(search_params)
    assignments: List[Tuple[str, str, ResourceBundle, List[RouteStep]]] = []

    if solution:
        for v_idx, unit in enumerate(available_units):
            idx = routing.Start(v_idx)
            combined_cargo = ResourceBundle()
            combined_route: List[RouteStep] = []
            first_sector: str | None = None
            cur_x, cur_y = unit.x, unit.y

            while not routing.IsEnd(idx):
                next_idx = solution.Value(routing.NextVar(idx))
                node = manager.IndexToNode(next_idx)
                if node >= num_units:
                    task = tasks[node - num_units]
                    dist, steps = shortest_path_for_unit(
                        state, unit.type, cur_x, cur_y, task.sector_id, road_graph
                    )
                    if math.isfinite(dist) and steps:
                        if first_sector is None:
                            first_sector = task.sector_id
                        combined_cargo.medical += task.cargo.medical
                        combined_cargo.water += task.cargo.water
                        combined_cargo.power += task.cargo.power
                        combined_route.extend(steps)
                        cur_x, cur_y = steps[-1].x, steps[-1].y
                idx = next_idx

            if first_sector is not None and combined_route:
                assignments.append((unit.id, first_sector, combined_cargo, combined_route))

    return assignments


def run_optimization_pipeline(state: WorldState) -> Tuple[Dict[str, ResourceBundle], List[str], float]:
    """Run full Threat Update -> Priority -> Stage 1 MILP -> Stage 2 VRP pipeline."""
    t0 = time.perf_counter()

    update_edge_threat_status(state)
    compute_sector_priorities(state)
    allocations = solve_rationing_milp(state)
    assignments = solve_routing_vrp(state, allocations)

    unit_map = {u.id: u for u in state.units}
    sector_map = {s.id: s for s in state.sectors}
    depot_map = {d.id: d for d in state.depots}

    logs: List[str] = []
    for unit_id, target_sector_id, cargo, route in assignments:
        unit = unit_map[unit_id]
        depot = depot_map.get(unit.depot_id)
        if depot and depot.active:
            # Deduct dispatched cargo from depot (clamped at 0)
            cargo.medical = min(cargo.medical, depot.inventory.medical)
            cargo.water = min(cargo.water, depot.inventory.water)
            cargo.power = min(cargo.power, depot.inventory.power)
            depot.inventory.medical -= cargo.medical
            depot.inventory.water -= cargo.water
            depot.inventory.power -= cargo.power

        if cargo.total_units() <= 0:
            continue

        unit.cargo = cargo
        unit.assigned_route = route
        unit.target_sector_id = target_sector_id
        unit.status = UnitStatus.EN_ROUTE

        sec_name = sector_map[target_sector_id].name
        logs.append(
            f"Dispatched {unit.name} ({unit.type.value}) -> {sec_name} "
            f"[Med:{int(cargo.medical)} Wat:{int(cargo.water)} Pow:{int(cargo.power)}]"
        )

    solve_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    state.kpis.last_solve_ms = solve_ms
    return allocations, logs, solve_ms
