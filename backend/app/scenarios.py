from __future__ import annotations

import math
from typing import Dict, List, Tuple

from app.models import (
    AutonomousUnit,
    NodeType,
    ResourceBundle,
    SupplyDepot,
    SurvivorSector,
    TacticalEdge,
    TacticalNode,
    ThreatType,
    ThreatZone,
    UnitType,
    WorldState,
)


def _dist(a: Tuple[float, float], b: Tuple[float, float]) -> float:
    return round(math.hypot(a[0] - b[0], a[1] - b[1]), 2)


def create_default_scenario() -> WorldState:
    """Build the default 100x100km crisis response scenario."""
    depots: List[SupplyDepot] = [
        SupplyDepot(
            id="depot-alpha",
            name="Alpha Central Hub",
            x=15.0,
            y=52.0,
            inventory=ResourceBundle(medical=260, water=420, power=160),
        ),
        SupplyDepot(
            id="depot-beta",
            name="Beta Forward Base",
            x=85.0,
            y=82.0,
            inventory=ResourceBundle(medical=160, water=260, power=110),
        ),
    ]

    sectors: List[SurvivorSector] = [
        SurvivorSector(
            id="sector-1",
            name="North Ridge Hospital",
            x=32.0,
            y=84.0,
            population=420,
            critical_casualties=38,
            stock=ResourceBundle(medical=18, water=45, power=24),
            burn_rate=ResourceBundle(medical=2.4, water=3.0, power=1.6),
            isolation_level=3.0,
        ),
        SurvivorSector(
            id="sector-2",
            name="East Harbor Shelter",
            x=78.0,
            y=54.0,
            population=680,
            critical_casualties=22,
            stock=ResourceBundle(medical=35, water=26, power=30),
            burn_rate=ResourceBundle(medical=1.8, water=4.5, power=1.8),
            isolation_level=2.2,
        ),
        SurvivorSector(
            id="sector-3",
            name="Central Metro Station",
            x=52.0,
            y=50.0,
            population=510,
            critical_casualties=19,
            stock=ResourceBundle(medical=40, water=55, power=32),
            burn_rate=ResourceBundle(medical=1.5, water=3.2, power=1.4),
            isolation_level=1.5,
        ),
        SurvivorSector(
            id="sector-4",
            name="South Industrial Ward",
            x=36.0,
            y=20.0,
            population=340,
            critical_casualties=14,
            stock=ResourceBundle(medical=28, water=48, power=10),
            burn_rate=ResourceBundle(medical=1.2, water=2.4, power=2.2),
            isolation_level=2.5,
        ),
        SurvivorSector(
            id="sector-5",
            name="Valley Outpost",
            x=72.0,
            y=22.0,
            population=260,
            critical_casualties=29,
            stock=ResourceBundle(medical=14, water=22, power=16),
            burn_rate=ResourceBundle(medical=1.9, water=2.5, power=1.2),
            isolation_level=4.2,
        ),
        SurvivorSector(
            id="sector-6",
            name="West Quarry Camp",
            x=18.0,
            y=24.0,
            population=290,
            critical_casualties=25,
            stock=ResourceBundle(medical=12, water=38, power=20),
            burn_rate=ResourceBundle(medical=2.1, water=2.2, power=1.1),
            isolation_level=3.4,
        ),
    ]

    waypoints: List[TacticalNode] = [
        TacticalNode(id="wp-north", label="North Bridge", x=55.0, y=82.0, node_type=NodeType.WAYPOINT),
        TacticalNode(id="wp-west", label="West Junction", x=30.0, y=52.0, node_type=NodeType.WAYPOINT),
        TacticalNode(id="wp-south", label="South Bypass", x=54.0, y=22.0, node_type=NodeType.WAYPOINT),
        TacticalNode(id="wp-east", label="East Causeway", x=76.0, y=38.0, node_type=NodeType.WAYPOINT),
    ]

    nodes: List[TacticalNode] = (
        [TacticalNode(id=d.id, label=d.name, x=d.x, y=d.y, node_type=NodeType.DEPOT) for d in depots]
        + [TacticalNode(id=s.id, label=s.name, x=s.x, y=s.y, node_type=NodeType.SECTOR) for s in sectors]
        + waypoints
    )

    coords: Dict[str, Tuple[float, float]] = {n.id: (n.x, n.y) for n in nodes}

    raw_links = [
        ("depot-alpha", "wp-west"),
        ("depot-alpha", "sector-1"),
        ("depot-alpha", "sector-6"),
        ("wp-west", "sector-1"),
        ("wp-west", "sector-3"),
        ("wp-west", "sector-4"),
        ("wp-west", "sector-6"),
        ("sector-1", "wp-north"),
        ("wp-north", "depot-beta"),
        ("wp-north", "sector-3"),
        ("depot-beta", "sector-2"),
        ("sector-3", "sector-2"),
        ("sector-3", "wp-south"),
        ("sector-6", "sector-4"),
        ("sector-4", "wp-south"),
        ("wp-south", "sector-5"),
        ("sector-5", "wp-east"),
        ("wp-east", "sector-2"),
    ]

    edges: List[TacticalEdge] = [
        TacticalEdge(
            id=f"edge-{u}-{v}",
            source=u,
            target=v,
            distance_km=_dist(coords[u], coords[v]),
        )
        for u, v in raw_links
    ]

    units: List[AutonomousUnit] = [
        AutonomousUnit(
            id="drone-1",
            name="AeroMed-1",
            type=UnitType.DRONE,
            depot_id="depot-alpha",
            x=15.0,
            y=52.0,
            capacity_kg=55.0,
            range_km=180.0,
            speed_kph=65.0,
        ),
        AutonomousUnit(
            id="drone-2",
            name="AeroMed-2",
            type=UnitType.DRONE,
            depot_id="depot-beta",
            x=85.0,
            y=82.0,
            capacity_kg=55.0,
            range_km=180.0,
            speed_kph=65.0,
        ),
        AutonomousUnit(
            id="drone-3",
            name="SwiftRelay-3",
            type=UnitType.DRONE,
            depot_id="depot-alpha",
            x=15.0,
            y=52.0,
            capacity_kg=60.0,
            range_km=200.0,
            speed_kph=70.0,
        ),
        AutonomousUnit(
            id="ugv-1",
            name="TitanUGV-1",
            type=UnitType.UGV,
            depot_id="depot-alpha",
            x=15.0,
            y=52.0,
            capacity_kg=260.0,
            range_km=240.0,
            speed_kph=28.0,
        ),
        AutonomousUnit(
            id="ugv-2",
            name="TitanUGV-2",
            type=UnitType.UGV,
            depot_id="depot-beta",
            x=85.0,
            y=82.0,
            capacity_kg=260.0,
            range_km=240.0,
            speed_kph=28.0,
        ),
        AutonomousUnit(
            id="ugv-3",
            name="AtlasUGV-3",
            type=UnitType.UGV,
            depot_id="depot-alpha",
            x=15.0,
            y=52.0,
            capacity_kg=300.0,
            range_km=260.0,
            speed_kph=24.0,
        ),
    ]

    threats: List[ThreatZone] = [
        ThreatZone(
            id="threat-1",
            name="River Basin Flood",
            type=ThreatType.FLOOD,
            center_x=44.0,
            center_y=68.0,
            radius=9.0,
            severity=3.0,
            growth_rate=0.12,
        ),
        ThreatZone(
            id="threat-2",
            name="Refinery Fire",
            type=ThreatType.FIRE,
            center_x=60.0,
            center_y=36.0,
            radius=7.5,
            severity=3.5,
            growth_rate=0.08,
        ),
    ]

    return WorldState(
        tick=0,
        running=False,
        scenario_name="Coastal Earthquake & Flood",
        sectors=sectors,
        depots=depots,
        units=units,
        threats=threats,
        nodes=nodes,
        edges=edges,
    )
