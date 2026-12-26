from __future__ import annotations

import math
from typing import Dict, List, Tuple

import networkx as nx
from shapely.geometry import LineString, Point

from app.models import RouteStep, TacticalNode, UnitType, WorldState


def update_edge_threat_status(state: WorldState) -> None:
    """Recompute which tactical road edges are blocked by active threat zones."""
    node_map: Dict[str, TacticalNode] = {n.id: n for n in state.nodes}
    threat_polys = [
        (t, Point(t.center_x, t.center_y).buffer(t.radius))
        for t in state.threats
    ]

    for edge in state.edges:
        u = node_map[edge.source]
        v = node_map[edge.target]
        seg = LineString([(u.x, u.y), (v.x, v.y)])

        blocked = False
        risk = 0.0
        for threat, poly in threat_polys:
            if seg.intersects(poly):
                blocked = True
                risk += threat.severity

        edge.blocked_by_threat = blocked
        edge.risk_score = round(risk, 2)


def build_road_graph(state: WorldState) -> nx.Graph:
    """Build a NetworkX graph containing only unblocked road edges for UGVs."""
    g = nx.Graph()
    for node in state.nodes:
        g.add_node(node.id, x=node.x, y=node.y)

    for edge in state.edges:
        if not edge.is_blocked:
            g.add_edge(edge.source, edge.target, weight=edge.distance_km, edge_id=edge.id)
    return g


def find_nearest_node(state: WorldState, x: float, y: float) -> TacticalNode:
    """Return the tactical node closest to (x, y)."""
    return min(state.nodes, key=lambda n: math.hypot(n.x - x, n.y - y))


def shortest_path_for_unit(
    state: WorldState,
    unit_type: UnitType,
    start_x: float,
    start_y: float,
    target_node_id: str,
    road_graph: nx.Graph | None = None,
) -> Tuple[float, List[RouteStep]]:
    """Compute distance (km) and waypoints from (start_x, start_y) to target_node_id."""
    node_map: Dict[str, TacticalNode] = {n.id: n for n in state.nodes}
    target = node_map[target_node_id]

    if unit_type == UnitType.DRONE:
        dist = round(math.hypot(target.x - start_x, target.y - start_y), 2)
        return dist, [RouteStep(node_id=target.id, x=target.x, y=target.y)]

    # UGV must travel along unblocked road network
    g = road_graph if road_graph is not None else build_road_graph(state)
    start_node = find_nearest_node(state, start_x, start_y)

    if start_node.id not in g or target_node_id not in g:
        return math.inf, []

    try:
        path_ids: List[str] = nx.shortest_path(g, start_node.id, target_node_id, weight="weight")
        path_dist = float(nx.shortest_path_length(g, start_node.id, target_node_id, weight="weight"))
        approach_dist = math.hypot(start_node.x - start_x, start_y - start_y)
        total_dist = round(path_dist + approach_dist, 2)

        steps: List[RouteStep] = []
        for nid in path_ids:
            n = node_map[nid]
            # Skip start_node if we're already standing right on it
            if nid == path_ids[0] and math.hypot(n.x - start_x, n.y - start_y) < 0.5 and len(path_ids) > 1:
                continue
            steps.append(RouteStep(node_id=n.id, x=n.x, y=n.y))
        return total_dist, steps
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
