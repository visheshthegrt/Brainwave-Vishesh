export type UnitType = 'DRONE' | 'UGV';
export type UnitStatus = 'IDLE' | 'EN_ROUTE' | 'DELIVERING' | 'RETURNING' | 'DISABLED';
export type ThreatType = 'FLOOD' | 'FIRE' | 'COLLAPSE' | 'HAZMAT';
export type ChaosEventType = 'EXPAND_THREAT' | 'ROAD_COLLAPSE' | 'CASUALTY_SURGE' | 'UNIT_FAILURE';

export interface ResourceBundle {
  medical: number;
  water: number;
  power: number;
}

export interface SurvivorSector {
  id: string;
  name: string;
  x: number; // longitude
  y: number; // latitude
  population: number;
  critical_casualties: number;
  stock: ResourceBundle;
  burn_rate: ResourceBundle;
  isolation_level: number;
  priority_score: number;
  time_to_critical_min: number;
}

export interface SupplyDepot {
  id: string;
  name: string;
  x: number;
  y: number;
  inventory: ResourceBundle;
  active: boolean;
}

export interface RouteStep {
  node_id: string;
  x: number;
  y: number;
}

export interface AutonomousUnit {
  id: string;
  name: string;
  type: UnitType;
  depot_id: string;
  x: number;
  y: number;
  capacity_kg: number;
  range_km: number;
  speed_kph: number;
  battery_pct: number;
  status: UnitStatus;
  cargo: ResourceBundle;
  assigned_route: RouteStep[];
  target_sector_id: string | null;
  total_delivered: ResourceBundle;
}

export interface ThreatZone {
  id: string;
  name: string;
  type: ThreatType;
  center_x: number;
  center_y: number;
  radius: number; // km
  severity: number;
  growth_rate: number;
}

export interface TacticalNode {
  id: string;
  label: string;
  x: number;
  y: number;
  node_type: 'DEPOT' | 'SECTOR' | 'WAYPOINT';
}

export interface TacticalEdge {
  id: string;
  source: string;
  target: string;
  distance_km: number;
  geometry?: [number, number][];
  blocked_by_collapse: boolean;
  blocked_by_threat: boolean;
  risk_score: number;
}

export interface DecisionLogEntry {
  id: string;
  tick: number;
  timestamp: string;
  category: string;
  message: string;
  details: Record<string, unknown>;
}

export interface SimulationKPIs {
  total_population: number;
  critical_casualties: number;
  avg_survival_readiness_pct: number;
  unmet_demand_pct: number;
  active_units: number;
  blocked_roads: number;
  last_solve_ms: number;
}

export interface WorldState {
  tick: number;
  running: boolean;
  speed_multiplier?: number;
  scenario_name: string;
  sectors: SurvivorSector[];
  depots: SupplyDepot[];
  units: AutonomousUnit[];
  threats: ThreatZone[];
  nodes: TacticalNode[];
  edges: TacticalEdge[];
  decision_logs: DecisionLogEntry[];
  kpis: SimulationKPIs;
}
