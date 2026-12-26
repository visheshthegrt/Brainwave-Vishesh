from __future__ import annotations

from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ResourceType(str, Enum):
    MEDICAL = "MEDICAL"
    WATER = "WATER"
    POWER = "POWER"


class UnitType(str, Enum):
    DRONE = "DRONE"
    UGV = "UGV"


class UnitStatus(str, Enum):
    IDLE = "IDLE"
    EN_ROUTE = "EN_ROUTE"
    DELIVERING = "DELIVERING"
    RETURNING = "RETURNING"
    DISABLED = "DISABLED"


class ThreatType(str, Enum):
    FLOOD = "FLOOD"
    FIRE = "FIRE"
    COLLAPSE = "COLLAPSE"
    HAZMAT = "HAZMAT"


class NodeType(str, Enum):
    DEPOT = "DEPOT"
    SECTOR = "SECTOR"
    WAYPOINT = "WAYPOINT"


class ChaosEventType(str, Enum):
    EXPAND_THREAT = "EXPAND_THREAT"
    ROAD_COLLAPSE = "ROAD_COLLAPSE"
    CASUALTY_SURGE = "CASUALTY_SURGE"
    UNIT_FAILURE = "UNIT_FAILURE"


# Weight in kg per unit of each resource
RESOURCE_WEIGHT_KG: Dict[ResourceType, float] = {
    ResourceType.MEDICAL: 1.0,
    ResourceType.WATER: 2.0,
    ResourceType.POWER: 3.5,
}


class ResourceBundle(BaseModel):
    medical: float = 0.0
    water: float = 0.0
    power: float = 0.0

    def total_weight_kg(self) -> float:
        return (
            self.medical * RESOURCE_WEIGHT_KG[ResourceType.MEDICAL]
            + self.water * RESOURCE_WEIGHT_KG[ResourceType.WATER]
            + self.power * RESOURCE_WEIGHT_KG[ResourceType.POWER]
        )

    def total_units(self) -> float:
        return self.medical + self.water + self.power


class SurvivorSector(BaseModel):
    id: str
    name: str
    x: float
    y: float
    population: int
    critical_casualties: int
    stock: ResourceBundle
    burn_rate: ResourceBundle
    isolation_level: float = Field(ge=1.0, le=5.0, default=1.0)
    priority_score: float = 0.0
    time_to_critical_min: float = 999.0


class SupplyDepot(BaseModel):
    id: str
    name: str
    x: float
    y: float
    inventory: ResourceBundle
    active: bool = True


class RouteStep(BaseModel):
    node_id: str
    x: float
    y: float


class AutonomousUnit(BaseModel):
    id: str
    name: str
    type: UnitType
    depot_id: str
    x: float
    y: float
    capacity_kg: float
    range_km: float
    speed_kph: float
    battery_pct: float = 100.0
    status: UnitStatus = UnitStatus.IDLE
    cargo: ResourceBundle = Field(default_factory=ResourceBundle)
    assigned_route: List[RouteStep] = Field(default_factory=list)
    target_sector_id: Optional[str] = None
    total_delivered: ResourceBundle = Field(default_factory=ResourceBundle)


class ThreatZone(BaseModel):
    id: str
    name: str
    type: ThreatType
    center_x: float
    center_y: float
    radius: float
    severity: float = Field(ge=0.0, le=5.0, default=4.0)
    growth_rate: float = 0.0


class TacticalNode(BaseModel):
    id: str
    label: str
    x: float
    y: float
    node_type: NodeType


class TacticalEdge(BaseModel):
    id: str
    source: str
    target: str
    distance_km: float
    geometry: List[List[float]] = Field(default_factory=list)
    blocked_by_collapse: bool = False
    blocked_by_threat: bool = False
    risk_score: float = 0.0

    @property
    def is_blocked(self) -> bool:
        return self.blocked_by_collapse or self.blocked_by_threat


class DecisionLogEntry(BaseModel):
    id: str
    tick: int
    timestamp: str
    category: str  # OPTIMIZATION | CHAOS | DELIVERY | ALERT
    message: str
    details: Dict[str, Any] = Field(default_factory=dict)


class ChaosEventRequest(BaseModel):
    event_type: ChaosEventType
    target_id: Optional[str] = None
    params: Dict[str, Any] = Field(default_factory=dict)


class DispatchRequest(BaseModel):
    sector_id: Optional[str] = None


class RerouteRequest(BaseModel):
    unit_id: str


class SpeedRequest(BaseModel):
    speed: float = 1.0


class SimulationKPIs(BaseModel):
    total_population: int = 0
    critical_casualties: int = 0
    avg_survival_readiness_pct: float = 100.0
    unmet_demand_pct: float = 0.0
    active_units: int = 0
    blocked_roads: int = 0
    last_solve_ms: float = 0.0


class WorldState(BaseModel):
    tick: int = 0
    running: bool = False
    speed_multiplier: float = 1.0
    scenario_name: str = "Coastal Earthquake & Flood"
    sectors: List[SurvivorSector]
    depots: List[SupplyDepot]
    units: List[AutonomousUnit]
    threats: List[ThreatZone]
    nodes: List[TacticalNode]
    edges: List[TacticalEdge]
    decision_logs: List[DecisionLogEntry] = Field(default_factory=list)
    kpis: SimulationKPIs = Field(default_factory=SimulationKPIs)


class DispatchResponse(BaseModel):
    dispatched: bool
    unit_id: Optional[str] = None
    unit_name: Optional[str] = None
    unit_type: Optional[UnitType] = None
    message: str
    state: WorldState
