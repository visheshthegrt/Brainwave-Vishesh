from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List, Tuple

from app.graph import geo_dist_km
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


def create_default_scenario() -> WorldState:
    """Build the Kathmandu Valley Crisis Response scenario with real GPS coordinates & heavy-load roads."""
    # Coordinates: x = longitude (°E), y = latitude (°N)
    depots: List[SupplyDepot] = [
        SupplyDepot(
            id="depot-tia",
            name="TIA Airlift & Heavy Hub",
            x=85.3592,
            y=27.6966,
            inventory=ResourceBundle(medical=280, water=460, power=180),
        ),
        SupplyDepot(
            id="depot-kalanki",
            name="Kalanki Western Staging",
            x=85.2816,
            y=27.6934,
            inventory=ResourceBundle(medical=160, water=300, power=120),
        ),
        SupplyDepot(
            id="depot-satdobato",
            name="Satdobato Southern Hub",
            x=85.3248,
            y=27.6565,
            inventory=ResourceBundle(medical=180, water=320, power=140),
        ),
        SupplyDepot(
            id="depot-budhanilkantha",
            name="Budhanilkantha Northern Base",
            x=85.3578,
            y=27.7652,
            inventory=ResourceBundle(medical=150, water=280, power=130),
        ),
    ]

    sectors: List[SurvivorSector] = [
        SurvivorSector(
            id="sector-1",
            name="Bir Hospital / Ratna Park",
            x=85.3137,
            y=27.7048,
            population=520,
            critical_casualties=42,
            stock=ResourceBundle(medical=10, water=14, power=9),
            burn_rate=ResourceBundle(medical=0.6, water=0.8, power=0.5),
            isolation_level=2.8,
        ),
        SurvivorSector(
            id="sector-2",
            name="Patan Durbar Shelter",
            x=85.3258,
            y=27.6727,
            population=690,
            critical_casualties=24,
            stock=ResourceBundle(medical=14, water=12, power=11),
            burn_rate=ResourceBundle(medical=0.5, water=0.9, power=0.5),
            isolation_level=2.2,
        ),
        SurvivorSector(
            id="sector-3",
            name="Maharajgunj Teaching Hosp.",
            x=85.3315,
            y=27.7358,
            population=480,
            critical_casualties=34,
            stock=ResourceBundle(medical=9, water=15, power=10),
            burn_rate=ResourceBundle(medical=0.6, water=0.7, power=0.4),
            isolation_level=2.4,
        ),
        SurvivorSector(
            id="sector-4",
            name="Bhaktapur Durbar Ward",
            x=85.4279,
            y=27.6721,
            population=410,
            critical_casualties=19,
            stock=ResourceBundle(medical=12, water=14, power=7),
            burn_rate=ResourceBundle(medical=0.4, water=0.6, power=0.6),
            isolation_level=3.6,
        ),
        SurvivorSector(
            id="sector-5",
            name="Swayambhu Relief Camp",
            x=85.2889,
            y=27.7149,
            population=310,
            critical_casualties=16,
            stock=ResourceBundle(medical=11, water=13, power=8),
            burn_rate=ResourceBundle(medical=0.4, water=0.6, power=0.5),
            isolation_level=2.9,
        ),
        SurvivorSector(
            id="sector-6",
            name="Boudha / Jorpati Outpost",
            x=85.3620,
            y=27.7215,
            population=350,
            critical_casualties=28,
            stock=ResourceBundle(medical=8, water=11, power=8),
            burn_rate=ResourceBundle(medical=0.5, water=0.7, power=0.4),
            isolation_level=3.8,
        ),
        SurvivorSector(
            id="sector-7",
            name="Kirtipur Hill Camp",
            x=85.2798,
            y=27.6685,
            population=380,
            critical_casualties=21,
            stock=ResourceBundle(medical=11, water=13, power=9),
            burn_rate=ResourceBundle(medical=0.45, water=0.65, power=0.45),
            isolation_level=3.1,
        ),
        SurvivorSector(
            id="sector-8",
            name="Tokha Relief Outpost",
            x=85.3265,
            y=27.7565,
            population=290,
            critical_casualties=18,
            stock=ResourceBundle(medical=12, water=15, power=10),
            burn_rate=ResourceBundle(medical=0.4, water=0.55, power=0.4),
            isolation_level=2.7,
        ),
        SurvivorSector(
            id="sector-9",
            name="Baneshwor Relief Center",
            x=85.3395,
            y=27.6905,
            population=440,
            critical_casualties=26,
            stock=ResourceBundle(medical=10, water=12, power=8),
            burn_rate=ResourceBundle(medical=0.55, water=0.75, power=0.5),
            isolation_level=2.5,
        ),
    ]

    # Major Kathmandu heavy-load road intersections (Ring Road + Arterial Highways)
    waypoints: List[TacticalNode] = [
        TacticalNode(id="wp-koteshwor", label="Koteshwor Junction (Ring Rd)", x=85.3493, y=27.6780, node_type=NodeType.WAYPOINT),
        TacticalNode(id="wp-chabahil", label="Chabahil (Ring Rd)", x=85.3465, y=27.7169, node_type=NodeType.WAYPOINT),
        TacticalNode(id="wp-balaju", label="Balaju Bypass (Ring Rd)", x=85.3025, y=27.7347, node_type=NodeType.WAYPOINT),
        TacticalNode(id="wp-ekantakuna", label="Ekantakuna (Ring Rd)", x=85.3099, y=27.6675, node_type=NodeType.WAYPOINT),
        TacticalNode(id="wp-maitighar", label="Maitighar Mandala", x=85.3214, y=27.6942, node_type=NodeType.WAYPOINT),
        TacticalNode(id="wp-thimi", label="Madhyapur Thimi (Araniko Hwy)", x=85.3878, y=27.6798, node_type=NodeType.WAYPOINT),
    ]

    nodes: List[TacticalNode] = (
        [TacticalNode(id=d.id, label=d.name, x=d.x, y=d.y, node_type=NodeType.DEPOT) for d in depots]
        + [TacticalNode(id=s.id, label=s.name, x=s.x, y=s.y, node_type=NodeType.SECTOR) for s in sectors]
        + waypoints
    )

    coords: Dict[str, Tuple[float, float]] = {n.id: (n.x, n.y) for n in nodes}

    # Heavy-load vehicle road corridors (Ring Road loop + central arterials + Araniko Hwy)
    raw_links = [
        # Eastern Ring Road & TIA
        ("depot-tia", "wp-koteshwor"),
        ("depot-tia", "wp-chabahil"),
        ("wp-chabahil", "sector-6"),
        ("wp-chabahil", "sector-3"),
        # Northern Ring Road
        ("sector-3", "wp-balaju"),
        ("wp-balaju", "sector-5"),
        # Western Ring Road & Kalanki
        ("sector-5", "depot-kalanki"),
        ("depot-kalanki", "wp-ekantakuna"),
        # Southern Ring Road
        ("wp-ekantakuna", "sector-2"),
        ("sector-2", "wp-koteshwor"),
        # Araniko Highway to Bhaktapur
        ("wp-koteshwor", "wp-thimi"),
        ("wp-thimi", "sector-4"),
        # Central Kathmandu arterials
        ("depot-kalanki", "sector-1"),
        ("sector-1", "wp-maitighar"),
        ("wp-maitighar", "wp-koteshwor"),
        ("wp-maitighar", "sector-2"),
        ("sector-1", "sector-3"),
        ("wp-maitighar", "depot-tia"),
        # Southern & Northern hub connections
        ("depot-satdobato", "wp-ekantakuna"),
        ("depot-satdobato", "sector-2"),
        ("depot-satdobato", "wp-koteshwor"),
        ("depot-budhanilkantha", "sector-3"),
        ("depot-budhanilkantha", "sector-6"),
        ("depot-budhanilkantha", "sector-8"),
        ("sector-8", "wp-balaju"),
        ("sector-8", "sector-3"),
        ("sector-7", "depot-kalanki"),
        ("sector-7", "wp-ekantakuna"),
        ("sector-9", "wp-maitighar"),
        ("sector-9", "wp-koteshwor"),
        ("sector-9", "depot-tia"),
    ]

    roads_file = Path(__file__).resolve().parent / "kathmandu_roads.json"
    road_geometries: Dict[str, List[List[float]]] = {}
    if roads_file.exists():
        road_geometries = json.loads(roads_file.read_text(encoding="utf-8"))

    edges: List[TacticalEdge] = []
    for u, v in raw_links:
        eid = f"edge-{u}-{v}"
        geom = road_geometries.get(eid, [[coords[u][0], coords[u][1]], [coords[v][0], coords[v][1]]])
        # Compute real road polyline length in km
        poly_km = sum(
            geo_dist_km(geom[i][0], geom[i][1], geom[i + 1][0], geom[i + 1][1])
            for i in range(len(geom) - 1)
        )
        edges.append(
            TacticalEdge(
                id=eid,
                source=u,
                target=v,
                distance_km=round(poly_km, 2),
                geometry=geom,
            )
        )

    units: List[AutonomousUnit] = [
        AutonomousUnit(
            id="drone-1",
            name="AeroMed-KTM-1",
            type=UnitType.DRONE,
            depot_id="depot-tia",
            x=85.3592,
            y=27.6966,
            capacity_kg=55.0,
            range_km=45.0,
            speed_kph=65.0,
        ),
        AutonomousUnit(
            id="drone-2",
            name="AeroMed-KTM-2",
            type=UnitType.DRONE,
            depot_id="depot-kalanki",
            x=85.2816,
            y=27.6934,
            capacity_kg=55.0,
            range_km=45.0,
            speed_kph=65.0,
        ),
        AutonomousUnit(
            id="drone-3",
            name="SwiftRelay-KTM-3",
            type=UnitType.DRONE,
            depot_id="depot-tia",
            x=85.3592,
            y=27.6966,
            capacity_kg=60.0,
            range_km=50.0,
            speed_kph=70.0,
        ),
        AutonomousUnit(
            id="drone-4",
            name="SkyPulse-KTM-4",
            type=UnitType.DRONE,
            depot_id="depot-satdobato",
            x=85.3248,
            y=27.6565,
            capacity_kg=55.0,
            range_km=48.0,
            speed_kph=68.0,
        ),
        AutonomousUnit(
            id="drone-5",
            name="HorizonAir-KTM-5",
            type=UnitType.DRONE,
            depot_id="depot-budhanilkantha",
            x=85.3578,
            y=27.7652,
            capacity_kg=60.0,
            range_km=50.0,
            speed_kph=70.0,
        ),
        AutonomousUnit(
            id="ugv-1",
            name="HeavyHaul-UGV-1",
            type=UnitType.UGV,
            depot_id="depot-tia",
            x=85.3592,
            y=27.6966,
            capacity_kg=280.0,
            range_km=60.0,
            speed_kph=30.0,
        ),
        AutonomousUnit(
            id="ugv-2",
            name="HeavyHaul-UGV-2",
            type=UnitType.UGV,
            depot_id="depot-kalanki",
            x=85.2816,
            y=27.6934,
            capacity_kg=280.0,
            range_km=60.0,
            speed_kph=30.0,
        ),
        AutonomousUnit(
            id="ugv-3",
            name="AtlasPower-UGV-3",
            type=UnitType.UGV,
            depot_id="depot-tia",
            x=85.3592,
            y=27.6966,
            capacity_kg=320.0,
            range_km=70.0,
            speed_kph=26.0,
        ),
        AutonomousUnit(
            id="ugv-4",
            name="TitanHaul-UGV-4",
            type=UnitType.UGV,
            depot_id="depot-satdobato",
            x=85.3248,
            y=27.6565,
            capacity_kg=300.0,
            range_km=65.0,
            speed_kph=28.0,
        ),
        AutonomousUnit(
            id="ugv-5",
            name="Vanguard-UGV-5",
            type=UnitType.UGV,
            depot_id="depot-budhanilkantha",
            x=85.3578,
            y=27.7652,
            capacity_kg=290.0,
            range_km=65.0,
            speed_kph=28.0,
        ),
    ]

    # Threat radii in kilometers (start at high severity >= 4.0 -> Red)
    threats: List[ThreatZone] = [
        ThreatZone(
            id="threat-1",
            name="Bagmati River Flash Flood",
            type=ThreatType.FLOOD,
            center_x=85.3340,
            center_y=27.6865,
            radius=0.95,
            severity=4.2,
            growth_rate=0.02,
        ),
        ThreatZone(
            id="threat-2",
            name="Gongabu Liquefaction Zone",
            type=ThreatType.COLLAPSE,
            center_x=85.3125,
            center_y=27.7290,
            radius=0.80,
            severity=4.0,
            growth_rate=0.015,
        ),
    ]

    return WorldState(
        tick=0,
        running=False,
        scenario_name="Kathmandu Valley Earthquake & Flood",
        sectors=sectors,
        depots=depots,
        units=units,
        threats=threats,
        nodes=nodes,
        edges=edges,
    )
