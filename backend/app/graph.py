from __future__ import annotations

import math
from typing import Dict, List, Tuple

import networkx as nx
from shapely.geometry import LineString, Point

from app.models import RouteStep, TacticalNode, UnitType, WorldState

# Kathmandu Valley (~27.7°N) degree-to-km conversion constants
KM_PER_DEG_LAT = 110.8
KM_PER_DEG_LNG = 98.1
KM_PER_DEG_AVG = 104.5


def geo_dist_km(lng1: float, lat1: float, lng2: float, lat2: float) -> float:
    """Fast planar-projected distance in km accurate for Kathmandu Valley."""
    dx = (lng2 - lng1) * KM_PER_DEG_LNG
    dy = (lat2 - lat1) * KM_PER_DEG_LAT
    return round(math.hypot(dx, dy), 3)


def update_edge_threat_status(state: WorldState) -> None:
    """Recompute which Kathmandu road edges are blocked by active threat zones."""
    node_map: Dict[str, TacticalNode] = {n.id: n for n in state.nodes}
    threat_polys = [
        (t, Point(t.center_x, t.center_y).buffer(t.radius / KM_PER_DEG_AVG))
        for t in state.threats
    ]

    for edge in state.edges:
        u = node_map[edge.source]
        v = node_map[edge.target]
        pts = [(pt[0], pt[1]) for pt in edge.geometry] if len(edge.geometry) >= 2 else [(u.x, u.y), (v.x, v.y)]
        seg = LineString(pts)

        blocked = False
        risk = 0.0
        for threat, poly in threat_polys:
            if seg.intersects(poly):
                blocked = True
                risk += threat.severity

        edge.blocked_by_threat = blocked
        edge.risk_score = round(risk, 2)


def build_road_graph(state: WorldState) -> nx.Graph:
    """Build a NetworkX graph containing only unblocked heavy-load road edges for UGVs."""
    g = nx.Graph()
    for node in state.nodes:
        g.add_node(node.id, x=node.x, y=node.y)

    for edge in state.edges:
        if not edge.is_blocked:
            g.add_edge(edge.source, edge.target, weight=edge.distance_km, edge_id=edge.id)
    return g


def find_nearest_node(state: WorldState, x: float, y: float) -> TacticalNode:
    """Return the tactical node closest to (lng=x, lat=y)."""
    return min(state.nodes, key=lambda n: geo_dist_km(n.x, n.y, x, y))


def _path_ids_to_route_steps(state: WorldState, path_ids: List[str]) -> List[RouteStep]:
    """Convert a sequence of tactical node IDs into RouteSteps with OSM edge geometry."""
    node_map: Dict[str, TacticalNode] = {n.id: n for n in state.nodes}
    steps: List[RouteStep] = []
    edge_lookup = {}
    for e in state.edges:
        edge_lookup[(e.source, e.target)] = (e, False)
        edge_lookup[(e.target, e.source)] = (e, True)

    if len(path_ids) == 1:
        n = node_map[path_ids[0]]
        steps.append(RouteStep(node_id=n.id, x=n.x, y=n.y))
        return steps

    for i in range(len(path_ids) - 1):
        u_id, v_id = path_ids[i], path_ids[i + 1]
        entry = edge_lookup.get((u_id, v_id))
        if entry and len(entry[0].geometry) >= 2:
            edge_obj, rev = entry
            pts = list(reversed(edge_obj.geometry)) if rev else edge_obj.geometry
            # Downsample dense OSM points slightly (keep every 2nd + endpoints) for crisp fast animation
            for idx_pt, pt in enumerate(pts):
                if idx_pt == 0 and steps:
                    continue
                if idx_pt % 2 == 0 or idx_pt == len(pts) - 1:
                    steps.append(RouteStep(node_id=v_id if idx_pt == len(pts) - 1 else u_id, x=pt[0], y=pt[1]))
        else:
            n = node_map[v_id]
            steps.append(RouteStep(node_id=n.id, x=n.x, y=n.y))
    return steps


def shortest_path_for_unit(
    state: WorldState,
    unit_type: UnitType,
    start_x: float,
    start_y: float,
    target_node_id: str,
    road_graph: nx.Graph | None = None,
) -> Tuple[float, List[RouteStep]]:
    """Compute distance (km) and waypoints from (lng, lat) to target_node_id."""
    node_map: Dict[str, TacticalNode] = {n.id: n for n in state.nodes}
    target = node_map[target_node_id]

    if unit_type == UnitType.DRONE:
        dist = geo_dist_km(start_x, start_y, target.x, target.y)
        return dist, [RouteStep(node_id=target.id, x=target.x, y=target.y)]

    # UGV must travel along unblocked heavy-load road network
    g = road_graph if road_graph is not None else build_road_graph(state)
    start_node = find_nearest_node(state, start_x, start_y)

    if start_node.id not in g or target_node_id not in g:
        return math.inf, []

    try:
        path_ids: List[str] = nx.shortest_path(g, start_node.id, target_node_id, weight="weight")
        path_dist = float(nx.shortest_path_length(g, start_node.id, target_node_id, weight="weight"))
        approach_dist = geo_dist_km(start_x, start_y, start_node.x, start_node.y)
        total_dist = round(path_dist + approach_dist, 2)
        return total_dist, _path_ids_to_route_steps(state, path_ids)
    except nx.NetworkXNoPath:
        return math.inf, []


def alternate_path_for_unit(
    state: WorldState,
    unit_type: UnitType,
    start_x: float,
    start_y: float,
    target_node_id: str,
    current_route: List[RouteStep],
    road_graph: nx.Graph | None = None,
) -> Tuple[float, List[RouteStep]]:
    """Compute a slightly modified course for a drone (lateral dogleg) or UGV (alternate road path)."""
    node_map: Dict[str, TacticalNode] = {n.id: n for n in state.nodes}
    target = node_map[target_node_id]

    if unit_type == UnitType.DRONE:
        dx = target.x - start_x
        dy = target.y - start_y
        seg_len = math.hypot(dx, dy)
        if seg_len < 1e-5:
            return 0.0, [RouteStep(node_id=target.id, x=target.x, y=target.y)]

        # Flip lateral side if already on a detour-R/L waypoint
        has_right = any(step.node_id.startswith("detour-R") for step in current_route)
        side = -1.0 if has_right else 1.0
        tag = "detour-L" if has_right else "detour-R"

        perp_x = -dy / seg_len
        perp_y = dx / seg_len
        # Lateral offset (~700m-900m, scaled down for very short hops)
        offset_deg = min(0.0085, max(0.003, seg_len * 0.25))
        detour_x = round((start_x + target.x) * 0.5 + side * perp_x * offset_deg, 6)
        detour_y = round((start_y + target.y) * 0.5 + side * perp_y * offset_deg, 6)

        d1 = geo_dist_km(start_x, start_y, detour_x, detour_y)
        d2 = geo_dist_km(detour_x, detour_y, target.x, target.y)
        return round(d1 + d2, 2), [
            RouteStep(node_id=f"{tag}-{target.id}", x=detour_x, y=detour_y),
            RouteStep(node_id=target.id, x=target.x, y=target.y),
        ]

    # UGV: find an alternate unblocked road path distinct from current_route
    g = road_graph if road_graph is not None else build_road_graph(state)
    start_node = find_nearest_node(state, start_x, start_y)
    if start_node.id not in g or target_node_id not in g:
        return math.inf, []

    current_nodes = [s.node_id for s in current_route]
    try:
        candidates = nx.shortest_simple_paths(g, start_node.id, target_node_id, weight="weight")
        chosen_path: List[str] | None = None
        first_path: List[str] | None = None

        for idx, path_ids in enumerate(candidates):
            if idx == 0:
                first_path = path_ids
            if path_ids != current_nodes and not all(n in current_nodes for n in path_ids[1:-1]):
                chosen_path = path_ids
                break
            if idx >= 4:
                break

        final_path = chosen_path or first_path
        if not final_path:
            return math.inf, []

        path_dist = sum(
            float(g[final_path[i]][final_path[i + 1]]["weight"])
            for i in range(len(final_path) - 1)
        )
        approach_dist = geo_dist_km(start_x, start_y, start_node.x, start_node.y)
        return round(path_dist + approach_dist, 2), _path_ids_to_route_steps(state, final_path)
    except nx.NetworkXNoPath:
        return math.inf, []


def is_sector_reachable(state: WorldState, sector_id: str, road_graph: nx.Graph | None = None) -> bool:
    """Check if at least one active unit can reach the given sector."""
    g = road_graph if road_graph is not None else build_road_graph(state)
    for unit in state.units:
        if unit.status.value == "DISABLED":
            continue
        dist, _ = shortest_path_for_unit(state, unit.type, unit.x, unit.y, sector_id, g)
        if math.isfinite(dist) and dist <= unit.range_km:
            return True
    return False
