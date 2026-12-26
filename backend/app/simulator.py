from __future__ import annotations

from datetime import datetime, timezone
import math
from typing import List, Optional
import uuid

from app.graph import (
    alternate_path_for_unit,
    build_road_graph,
    geo_dist_km,
    shortest_path_for_unit,
    update_edge_threat_status,
)
from app.models import (
    AutonomousUnit,
    ChaosEventRequest,
    ChaosEventType,
    DecisionLogEntry,
    DispatchResponse,
    ResourceBundle,
    RouteStep,
    UnitStatus,
    UnitType,
    WorldState,
)
from app.optimizer import compute_sector_priorities, run_optimization_pipeline
from app.scenarios import create_default_scenario


class CrisisSimulator:
    """Manages world state, 1Hz simulation ticks, unit movement, and chaos events."""

    def __init__(self) -> None:
        self.state: WorldState = create_default_scenario()
        update_edge_threat_status(self.state)
        compute_sector_priorities(self.state)
        self._update_kpis()

    def set_speed(self, speed: float) -> WorldState:
        """Set simulation speed multiplier (1x, 2x, or 3x)."""
        allowed = (1.0, 2.0, 3.0)
        chosen = min(allowed, key=lambda v: abs(v - speed))
        self.state.speed_multiplier = chosen
        return self.state

    def reset(self) -> WorldState:
        self.state = create_default_scenario()
        update_edge_threat_status(self.state)
        compute_sector_priorities(self.state)
        self._update_kpis()
        self._add_log("SYSTEM", "Simulation reset to initial crisis scenario.")
        return self.state

    def _add_log(self, category: str, message: str, details: dict | None = None) -> None:
        entry = DecisionLogEntry(
            id=str(uuid.uuid4())[:8],
            tick=self.state.tick,
            timestamp=datetime.now(timezone.utc).isoformat(),
            category=category,
            message=message,
            details=details or {},
        )
        self.state.decision_logs.insert(0, entry)
        # Keep most recent 60 logs
        self.state.decision_logs = self.state.decision_logs[:60]

    def optimize_now(self) -> WorldState:
        _, logs, solve_ms = run_optimization_pipeline(self.state)
        if logs:
            for msg in logs:
                self._add_log("OPTIMIZATION", msg, {"solve_ms": solve_ms})
        else:
            self._add_log(
                "OPTIMIZATION",
                f"Re-optimization complete in {solve_ms}ms (no new dispatches needed).",
                {"solve_ms": solve_ms},
            )
        self._update_kpis()
        return self.state

    def step_tick(self) -> WorldState:
        self.state.tick += 1

        # 1. Burn sector resources
        for s in self.state.sectors:
            s.stock.medical = round(max(0.0, s.stock.medical - s.burn_rate.medical), 2)
            s.stock.water = round(max(0.0, s.stock.water - s.burn_rate.water), 2)
            s.stock.power = round(max(0.0, s.stock.power - s.burn_rate.power), 2)

        # 2. Expand threat zones (radius in km)
        for t in self.state.threats:
            if t.growth_rate > 0:
                t.radius = round(min(3.5, t.radius + t.growth_rate), 3)

        update_edge_threat_status(self.state)
        compute_sector_priorities(self.state)

        # 3. Move autonomous units
        road_graph = build_road_graph(self.state)
        sector_map = {s.id: s for s in self.state.sectors}
        depot_map = {d.id: d for d in self.state.depots}

        for unit in self.state.units:
            if unit.status in (UnitStatus.IDLE, UnitStatus.DISABLED) or not unit.assigned_route:
                continue

            step_dist_km = unit.speed_kph * (1.0 / 60.0) * 0.28 * self.state.speed_multiplier
            self._advance_unit(unit, step_dist_km)

            if not unit.assigned_route:
                if unit.status == UnitStatus.EN_ROUTE and unit.target_sector_id:
                    sec = sector_map.get(unit.target_sector_id)
                    if sec:
                        sec.stock.medical = round(sec.stock.medical + unit.cargo.medical, 2)
                        sec.stock.water = round(sec.stock.water + unit.cargo.water, 2)
                        sec.stock.power = round(sec.stock.power + unit.cargo.power, 2)
                        unit.total_delivered.medical += unit.cargo.medical
                        unit.total_delivered.water += unit.cargo.water
                        unit.total_delivered.power += unit.cargo.power
                        self._add_log(
                            "DELIVERY",
                            f"{unit.name} delivered [Med:{int(unit.cargo.medical)} Wat:{int(unit.cargo.water)} Pow:{int(unit.cargo.power)}] to {sec.name}.",
                        )
                        self._mitigate_threats_near(sec.x, sec.y)
                    unit.cargo = ResourceBundle()
                    unit.target_sector_id = None

                    # Plan return to depot
                    depot = depot_map.get(unit.depot_id)
                    if depot:
                        dist, ret_route = shortest_path_for_unit(
                            self.state, unit.type, unit.x, unit.y, depot.id, road_graph
                        )
                        if math.isfinite(dist) and ret_route:
                            unit.assigned_route = ret_route
                            unit.status = UnitStatus.RETURNING
                        else:
                            unit.status = UnitStatus.IDLE
                    else:
                        unit.status = UnitStatus.IDLE

                elif unit.status == UnitStatus.RETURNING:
                    unit.status = UnitStatus.IDLE
                    unit.battery_pct = 100.0

        # 4. Autonomous dispatch: deploy idle drones & trucks on their own when risk, threats, or casualties surge
        has_idle = any(u.status == UnitStatus.IDLE for u in self.state.units)
        needs_help = any(
            s.time_to_critical_min < 35.0 or s.critical_casualties >= 18 or s.priority_score >= 45.0
            for s in self.state.sectors
        )
        high_risk_threat = any(t.severity >= 2.5 for t in self.state.threats)
        if has_idle and (needs_help or high_risk_threat):
            self.optimize_now()
        else:
            self._update_kpis()

        return self.state

    def _mitigate_threats_near(self, sx: float, sy: float) -> None:
        """Reduce threat severity as rescue units tend to survivors; nullify when severity <= 0.15."""
        if not self.state.threats:
            return

        nearest = min(
            self.state.threats,
            key=lambda t: geo_dist_km(t.center_x, t.center_y, sx, sy),
        )

        surviving = []
        nullified_names = []
        for t in self.state.threats:
            decay = 0.55 if t.id == nearest.id else 0.20
            t.severity = round(max(0.0, t.severity - decay), 2)
            t.radius = round(max(0.30, t.radius - (0.06 if t.id == nearest.id else 0.02)), 2)
            if t.severity <= 0.15:
                nullified_names.append(t.name)
            else:
                surviving.append(t)

        if nullified_names:
            self.state.threats = surviving
            update_edge_threat_status(self.state)
            for name in nullified_names:
                self._add_log("DELIVERY", f"Threat '{name}' NULLIFIED! Corridor reopened for heavy UGVs.")

    def _advance_unit(self, unit: AutonomousUnit, budget_km: float) -> None:
        while budget_km > 0 and unit.assigned_route:
            nxt: RouteStep = unit.assigned_route[0]
            dist = geo_dist_km(unit.x, unit.y, nxt.x, nxt.y)
            if dist <= budget_km or dist < 1e-6:
                unit.x = nxt.x
                unit.y = nxt.y
                budget_km -= dist
                unit.battery_pct = round(max(10.0, unit.battery_pct - dist * 1.2), 1)
                unit.assigned_route.pop(0)
            else:
                ratio = budget_km / dist
                unit.x = round(unit.x + (nxt.x - unit.x) * ratio, 6)
                unit.y = round(unit.y + (nxt.y - unit.y) * ratio, 6)
                unit.battery_pct = round(max(10.0, unit.battery_pct - budget_km * 1.2), 1)
                budget_km = 0.0

    def inject_chaos(self, req: ChaosEventRequest) -> WorldState:
        if req.event_type == ChaosEventType.EXPAND_THREAT:
            target = next((t for t in self.state.threats if t.id == req.target_id), None)
            if target is None and self.state.threats:
                target = self.state.threats[0]
            if target:
                delta = float(req.params.get("radius_delta", 0.55))
                target.radius = round(min(4.0, target.radius + delta), 2)
                target.severity = round(min(5.0, target.severity + 1.2), 2)
                self._add_log("CHAOS", f"Threat '{target.name}' escalated (severity {target.severity}, radius {target.radius}km)!")
            else:
                # Respawn a critical threat if all were nullified
                from app.models import ThreatType, ThreatZone
                new_threat = ThreatZone(
                    id=f"threat-{self.state.tick}",
                    name="Bagmati Flash Flood Resurgence",
                    type=ThreatType.FLOOD,
                    center_x=85.3340,
                    center_y=27.6865,
                    radius=0.95,
                    severity=4.2,
                    growth_rate=0.02,
                )
                self.state.threats.append(new_threat)
                self._add_log("CHAOS", f"New Threat '{new_threat.name}' erupted (severity {new_threat.severity})!")

        elif req.event_type == ChaosEventType.ROAD_COLLAPSE:
            edge = next((e for e in self.state.edges if e.id == req.target_id), None)
            if edge is None:
                edge = next((e for e in self.state.edges if not e.is_blocked), None)
            if edge:
                edge.blocked_by_collapse = True
                self._add_log("CHAOS", f"Road corridor {edge.source} <-> {edge.target} collapsed! Rerouting UGVs.")

            # Only reroute trucks (UGVs); drones remain completely unaffected
            road_graph = build_road_graph(self.state)
            for unit in self.state.units:
                if unit.type != UnitType.UGV:
                    continue
                if unit.status not in (UnitStatus.EN_ROUTE, UnitStatus.RETURNING):
                    continue
                dest_id = unit.target_sector_id if unit.status == UnitStatus.EN_ROUTE else unit.depot_id
                if not dest_id:
                    continue
                dist, steps = shortest_path_for_unit(
                    self.state, UnitType.UGV, unit.x, unit.y, dest_id, road_graph
                )
                if math.isfinite(dist) and steps:
                    unit.assigned_route = steps
                    self._add_log(
                        "OPTIMIZATION",
                        f"Rerouted {unit.name} (UGV) around collapsed road ({dist} km).",
                        {"unit_id": unit.id, "target_id": dest_id},
                    )
                else:
                    unit.assigned_route = []
                    self._add_log(
                        "ALERT",
                        f"{unit.name} (UGV) blocked by collapsed road; no ground path to {dest_id}.",
                        {"unit_id": unit.id, "target_id": dest_id},
                    )

            self._update_kpis()
            return self.state

        elif req.event_type == ChaosEventType.CASUALTY_SURGE:
            sector = next((s for s in self.state.sectors if s.id == req.target_id), None)
            if sector is None and self.state.sectors:
                sector = max(self.state.sectors, key=lambda s: s.population)
            if sector:
                added = int(req.params.get("casualties", 22))
                sector.critical_casualties += added
                sector.stock.medical = round(sector.stock.medical * 0.5, 2)
                sector.stock.water = round(sector.stock.water * 0.6, 2)
                self._add_log("CHAOS", f"Casualty surge (+{added}) reported at {sector.name}! Critical priority escalated.")

        elif req.event_type == ChaosEventType.UNIT_FAILURE:
            unit = next((u for u in self.state.units if u.id == req.target_id), None)
            if unit is None:
                unit = next((u for u in self.state.units if u.status != UnitStatus.DISABLED), None)
            if unit:
                unit.status = UnitStatus.DISABLED
                unit.assigned_route = []
                self._add_log("CHAOS", f"Unit {unit.name} ({unit.type.value}) went OFFLINE! Re-allocating fleet.")

        return self.optimize_now()

    def dispatch_one(self, sector_id: Optional[str] = None) -> DispatchResponse:
        """Dispatch a single idle unit (drone or UGV), spreading dispatches across needy sectors."""
        update_edge_threat_status(self.state)
        compute_sector_priorities(self.state)
        road_graph = build_road_graph(self.state)

        if not self.state.sectors:
            return DispatchResponse(
                dispatched=False,
                message="No survivor sectors available to dispatch to.",
                state=self.state,
            )

        total_drones = sum(1 for u in self.state.units if u.type == UnitType.DRONE)
        total_ugvs = sum(1 for u in self.state.units if u.type == UnitType.UGV)
        idle_units = [u for u in self.state.units if u.status == UnitStatus.IDLE]

        if not idle_units:
            msg = (
                f"Fleet capacity reached: all {total_drones} drones and "
                f"{total_ugvs} trucks are already deployed or disabled."
            )
            self._add_log("ALERT", msg, {"sector_id": sector_id})
            return DispatchResponse(dispatched=False, message=msg, state=self.state)

        # Count how many units are already en route to each sector so we spread the fleet
        en_route_counts: dict[str, int] = {}
        for u in self.state.units:
            if u.status == UnitStatus.EN_ROUTE and u.target_sector_id:
                en_route_counts[u.target_sector_id] = en_route_counts.get(u.target_sector_id, 0) + 1

        # Build ordered candidate sectors:
        # 1) If explicit sector_id has 0 units en route, try it first
        # 2) Otherwise prioritize sectors with fewest units en route, then urgency
        candidate_sectors = sorted(
            self.state.sectors,
            key=lambda s: (
                en_route_counts.get(s.id, 0),
                0 if (sector_id and s.id == sector_id) else 1,
                s.time_to_critical_min,
                -s.priority_score,
            ),
        )
        if sector_id:
            explicit = next((s for s in self.state.sectors if s.id == sector_id), None)
            if explicit and en_route_counts.get(explicit.id, 0) == 0:
                candidate_sectors = [explicit] + [s for s in candidate_sectors if s.id != explicit.id]

        target_sector = None
        best_unit: Optional[AutonomousUnit] = None
        best_dist = math.inf
        best_steps: List[RouteStep] = []

        for sec in candidate_sectors:
            sec_unit: Optional[AutonomousUnit] = None
            sec_dist = math.inf
            sec_steps: List[RouteStep] = []
            for unit in idle_units:
                dist, steps = shortest_path_for_unit(
                    self.state, unit.type, unit.x, unit.y, sec.id, road_graph
                )
                if math.isfinite(dist) and dist <= unit.range_km and steps and dist < sec_dist:
                    sec_unit = unit
                    sec_dist = dist
                    sec_steps = steps
            if sec_unit is not None:
                target_sector = sec
                best_unit = sec_unit
                best_dist = sec_dist
                best_steps = sec_steps
                break

        if best_unit is None or target_sector is None:
            fallback_name = candidate_sectors[0].name if candidate_sectors else "sectors"
            msg = (
                f"No reachable idle drone or truck can reach {fallback_name} "
                "(roads blocked or out of range)."
            )
            self._add_log("ALERT", msg, {"sector_id": sector_id})
            return DispatchResponse(dispatched=False, message=msg, state=self.state)

        # Build emergency cargo parcel within unit capacity & depot stock
        depot = next((d for d in self.state.depots if d.id == best_unit.depot_id), None)
        med = min(20.0, best_unit.capacity_kg * 0.4)
        wat = min(20.0, best_unit.capacity_kg * 0.4)
        pwr = min(15.0, best_unit.capacity_kg * 0.2)
        if depot and depot.active:
            med = min(med, depot.inventory.medical)
            wat = min(wat, depot.inventory.water)
            pwr = min(pwr, depot.inventory.power)
            depot.inventory.medical = round(depot.inventory.medical - med, 2)
            depot.inventory.water = round(depot.inventory.water - wat, 2)
            depot.inventory.power = round(depot.inventory.power - pwr, 2)

        best_unit.cargo = ResourceBundle(medical=round(med, 1), water=round(wat, 1), power=round(pwr, 1))
        best_unit.assigned_route = best_steps
        best_unit.target_sector_id = target_sector.id
        best_unit.status = UnitStatus.EN_ROUTE

        self._update_kpis()
        msg = f"Dispatched {best_unit.name} ({best_unit.type.value}) -> {target_sector.name}."
        self._add_log(
            "DISPATCH",
            msg,
            {"unit_id": best_unit.id, "sector_id": target_sector.id, "distance_km": best_dist},
        )
        return DispatchResponse(
            dispatched=True,
            unit_id=best_unit.id,
            unit_name=best_unit.name,
            unit_type=best_unit.type,
            message=msg,
            state=self.state,
        )

    def reroute_unit(self, unit_id: str) -> WorldState:
        """Assign a slightly modified course to the selected drone or UGV."""
        unit = next((u for u in self.state.units if u.id == unit_id), None)
        if unit is None or unit.status == UnitStatus.DISABLED:
            if unit is not None:
                self._add_log("ALERT", f"Cannot reroute {unit.name}: unit is DISABLED.")
            return self.state

        update_edge_threat_status(self.state)
        road_graph = build_road_graph(self.state)

        target_id = unit.target_sector_id
        if unit.status == UnitStatus.RETURNING and not target_id:
            target_id = unit.depot_id
        if not target_id and self.state.sectors:
            top_sector = min(self.state.sectors, key=lambda s: s.time_to_critical_min)
            target_id = top_sector.id
            unit.target_sector_id = target_id

        if not target_id:
            return self.state

        dist, alt_steps = alternate_path_for_unit(
            self.state,
            unit.type,
            unit.x,
            unit.y,
            target_id,
            unit.assigned_route,
            road_graph,
        )
        if math.isfinite(dist) and alt_steps:
            unit.assigned_route = alt_steps
            if unit.status == UnitStatus.IDLE:
                unit.status = UnitStatus.EN_ROUTE
            self._add_log(
                "OPTIMIZATION",
                f"Rerouted {unit.name} ({unit.type.value}) onto modified course ({dist} km).",
                {"unit_id": unit.id, "target_id": target_id},
            )
        else:
            self._add_log(
                "ALERT",
                f"No alternate route available for {unit.name} ({unit.type.value}).",
                {"unit_id": unit.id, "target_id": target_id},
            )

        self._update_kpis()
        return self.state

    def _update_kpis(self) -> None:
        total_pop = sum(s.population for s in self.state.sectors)
        total_cas = sum(s.critical_casualties for s in self.state.sectors)

        readiness_scores: List[float] = []
        for s in self.state.sectors:
            # 100% readiness if >= 20 min to critical
            readiness_scores.append(min(100.0, (s.time_to_critical_min / 20.0) * 100.0))

        avg_readiness = round(sum(readiness_scores) / max(len(readiness_scores), 1), 1)
        active_units = sum(1 for u in self.state.units if u.status != UnitStatus.DISABLED)
        blocked_roads = sum(1 for e in self.state.edges if e.is_blocked)

        self.state.kpis.total_population = total_pop
        self.state.kpis.critical_casualties = total_cas
        self.state.kpis.avg_survival_readiness_pct = avg_readiness
        self.state.kpis.unmet_demand_pct = round(max(0.0, 100.0 - avg_readiness), 1)
        self.state.kpis.active_units = active_units
        self.state.kpis.blocked_roads = blocked_roads
