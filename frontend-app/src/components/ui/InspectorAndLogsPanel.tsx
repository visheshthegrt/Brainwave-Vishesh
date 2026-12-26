import React from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Check,
  Navigation,
  Truck,
} from 'lucide-react';
import {
  AutonomousUnit,
  SimulationKPIs,
  SurvivorSector,
  TacticalEdge,
} from '../../types/crisis';

const DroneIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <circle cx="5" cy="5" r="2.5" />
    <circle cx="19" cy="5" r="2.5" />
    <circle cx="5" cy="19" r="2.5" />
    <circle cx="19" cy="19" r="2.5" />
    <path d="M7 7l3 3M17 7l-3 3M7 17l3-3M17 17l-3-3" />
    <rect x="9.5" y="9.5" width="5" height="5" rx="1.5" />
  </svg>
);

function computeRemainingEtaLabel(
  unit: AutonomousUnit,
  speedMultiplier: number
): string {
  if (unit.status === 'DISABLED') return 'Offline';
  if (unit.status === 'IDLE') return 'Standby';
  if (unit.status === 'DELIVERING') return 'Arrived';
  if (!unit.assigned_route || unit.assigned_route.length === 0) {
    return unit.status === 'RETURNING' ? 'Returning' : 'Standby';
  }

  let remKm = 0;
  let prevX = unit.x;
  let prevY = unit.y;
  for (const step of unit.assigned_route) {
    const dx = (step.x - prevX) * 98.1;
    const dy = (step.y - prevY) * 110.8;
    remKm += Math.hypot(dx, dy);
    prevX = step.x;
    prevY = step.y;
  }

  // Simulated disaster-logistics ETA in hours & minutes, scaling with 1x / 2x / 3x
  const effectiveSpeed = Math.max(1, unit.speed_kph) * Math.max(1, speedMultiplier);
  const simHours = (remKm / effectiveSpeed) * 14.0;
  const totalMins = Math.max(5, Math.round(simHours * 60));
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs >= 1) {
    return mins > 0 ? `ETA ${hrs}h ${mins}m` : `ETA ${hrs}h`;
  }
  return `ETA ${mins}m`;
}

interface InspectorAndLogsPanelProps {
  units: AutonomousUnit[];
  sectors: SurvivorSector[];
  edges: TacticalEdge[];
  kpis?: SimulationKPIs;
  speedMultiplier?: number;
  selectedUnitId: string | null;
  onSelectUnit: (id: string) => void;
}

function getUnitStatusStyle(status: AutonomousUnit['status']): {
  label: string;
  pillClass: string;
  barClass: string;
} {
  switch (status) {
    case 'EN_ROUTE':
      return {
        label: 'In Transit',
        pillClass: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
        barClass: 'bg-blue-500',
      };
    case 'DELIVERING':
      return {
        label: 'Delivering',
        pillClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        barClass: 'bg-emerald-500',
      };
    case 'RETURNING':
      return {
        label: 'Returning',
        pillClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        barClass: 'bg-amber-500',
      };
    case 'DISABLED':
      return {
        label: 'Disabled',
        pillClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
        barClass: 'bg-rose-500',
      };
    default:
      return {
        label: 'Standby',
        pillClass: 'bg-slate-700/50 text-slate-300 border-slate-600/50',
        barClass: 'bg-slate-500',
      };
  }
}

export const InspectorAndLogsPanel: React.FC<InspectorAndLogsPanelProps> = ({
  units,
  sectors,
  edges,
  kpis,
  speedMultiplier = 1,
  selectedUnitId,
  onSelectUnit,
}) => {
  // Compute Road Status metrics from edges
  let usableKm = 0;
  let damagedKm = 0;
  let blockedKm = 0;

  for (const edge of edges) {
    if (edge.blocked_by_collapse) {
      blockedKm += edge.distance_km;
    } else if (edge.blocked_by_threat) {
      damagedKm += edge.distance_km;
    } else {
      usableKm += edge.distance_km;
    }
  }

  const totalKm = usableKm + damagedKm + blockedKm;
  const usablePct = totalKm > 0 ? Math.round((usableKm / totalKm) * 100) : 100;

  // SVG Ring math (radius 26, circumference ~ 163.36)
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (usablePct / 100) * circumference;

  const criticalSectorsCount = sectors.filter(
    (s) => s.time_to_critical_min < 15
  ).length;
  const isUnitDeployed = (u: AutonomousUnit) =>
    u.status === 'EN_ROUTE' ||
    u.status === 'DELIVERING' ||
    u.status === 'RETURNING';
  const totalDrones = units.filter((u) => u.type === 'DRONE').length;
  const totalUgvs = units.filter((u) => u.type === 'UGV').length;
  const activeDrones = units.filter(
    (u) => u.type === 'DRONE' && isUnitDeployed(u)
  ).length;
  const activeUgvs = units.filter(
    (u) => u.type === 'UGV' && isUnitDeployed(u)
  ).length;

  const sectorNameMap = new Map(sectors.map((s) => [s.id, s.name]));

  return (
    <aside className="absolute top-[68px] right-3 bottom-3 w-80 z-[1100] flex flex-col gap-2.5 pointer-events-none">
      {/* Card 1: Active Deliveries */}
      <div className="command-panel rounded-xl p-3.5 pointer-events-auto flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-100 pb-2.5 mb-2.5 border-b border-slate-800/80">
          <span className="flex items-center gap-2">
            <Navigation className="w-4 h-4 text-blue-400" />
            Active Deliveries
          </span>
          <span className="text-[11px] font-mono text-slate-400">
            {units.length} units
          </span>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
          {units.map((u) => {
            const style = getUnitStatusStyle(u.status);
            const isSelected = selectedUnitId === u.id;
            const targetName = u.target_sector_id
              ? sectorNameMap.get(u.target_sector_id) ?? u.target_sector_id
              : u.status === 'RETURNING'
              ? 'Returning to Depot'
              : 'Depot Standby';
            const etaLabel = computeRemainingEtaLabel(u, speedMultiplier);

            return (
              <button
                key={u.id}
                onClick={() => onSelectUnit(u.id)}
                className={`w-full text-left p-2.5 rounded-lg border transition ${
                  isSelected
                    ? 'bg-blue-600/15 border-blue-500/60'
                    : 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700 hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                        u.type === 'DRONE'
                          ? 'bg-blue-500/15 border-blue-500/30 text-blue-300'
                          : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                      }`}
                    >
                      {u.type === 'DRONE' ? (
                        <DroneIcon className="w-4 h-4" />
                      ) : (
                        <Truck className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        {u.name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        To: {targetName}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-medium px-2 py-0.5 rounded-md border shrink-0 ${style.pillClass}`}
                  >
                    {style.label}
                  </span>
                </div>

                {/* ETA / Status Footer */}
                <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-slate-300">
                  <span className="text-slate-400">
                    {u.type === 'DRONE' ? 'Aerial' : 'Ground'} • {u.speed_kph} km/h
                  </span>
                  {u.status === 'DELIVERING' ? (
                    <span className="flex items-center gap-1 text-emerald-400">
                      <Check className="w-3 h-3" /> Delivered
                    </span>
                  ) : (
                    <span className={u.status === 'EN_ROUTE' || u.status === 'RETURNING' ? 'text-blue-300 font-semibold' : 'text-slate-400'}>
                      {etaLabel}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Card 2: Road Status with Donut Gauge */}
      <div className="command-panel rounded-xl p-3.5 pointer-events-auto">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-100 pb-2 mb-2.5 border-b border-slate-800/80">
          <AlertTriangle className="w-4 h-4 text-amber-400" />
          Road Status
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex-1 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-1.5 rounded-full bg-emerald-500" />
                Usable
              </span>
              <span className="font-mono text-slate-200 font-medium">
                {usableKm.toFixed(1)} km
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-1.5 rounded-full bg-rose-500" />
                Damaged
              </span>
              <span className="font-mono text-slate-200 font-medium">
                {damagedKm.toFixed(1)} km
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-1.5 rounded-full bg-slate-500" />
                Blocked
              </span>
              <span className="font-mono text-slate-200 font-medium">
                {blockedKm.toFixed(1)} km
              </span>
            </div>
          </div>

          {/* Donut Gauge */}
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="rgba(51, 65, 85, 0.6)"
                strokeWidth="6"
              />
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="#22c55e"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
              <span className="text-xs font-bold text-white">{usablePct}%</span>
              <span className="text-[9px] text-slate-400 mt-0.5">Usable</span>
            </div>
          </div>
        </div>
      </div>

      {/* Card 3: Crisis Summary */}
      <div className="command-panel rounded-xl p-3.5 pointer-events-auto">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-100 pb-2 mb-2 border-b border-slate-800/80">
          <span className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-slate-300" />
            Crisis Summary
          </span>
          <span className="flex items-center gap-1 text-[10px] font-mono text-emerald-400">
            <Activity className="w-3 h-3" />
            {kpis ? `${kpis.avg_survival_readiness_pct}%` : '--'}
          </span>
        </div>

        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Total Survivors</span>
            <span className="font-mono font-semibold text-slate-100">
              {kpis ? kpis.total_population.toLocaleString() : '--'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Critical Sectors</span>
            <span className="font-mono font-semibold text-rose-400">
              {criticalSectorsCount}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Active Drones</span>
            <span className="font-mono font-semibold text-blue-300">
              {activeDrones} / {totalDrones}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Active UGVs</span>
            <span className="font-mono font-semibold text-amber-300">
              {activeUgvs} / {totalUgvs}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
};
