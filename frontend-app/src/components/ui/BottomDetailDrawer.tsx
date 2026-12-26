import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Droplets,
  Home,
  Lightbulb,
  PlusSquare,
  Terminal,
  Truck,
  Zap,
} from 'lucide-react';

const DroneIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="5" cy="5" r="2.5" />
    <circle cx="19" cy="5" r="2.5" />
    <circle cx="5" cy="19" r="2.5" />
    <circle cx="19" cy="19" r="2.5" />
    <path d="M7 7l3 3M17 7l-3 3M7 17l3-3M17 17l-3-3" />
    <rect x="9.5" y="9.5" width="5" height="5" rx="1.5" />
  </svg>
);
import {
  AutonomousUnit,
  DecisionLogEntry,
  SurvivorSector,
} from '../../types/crisis';
import { getSectorSeverity } from './SectorListPanel';

type DrawerTab = 'sector' | 'delivery' | 'logs';

interface BottomDetailDrawerProps {
  selectedSector: SurvivorSector | null;
  selectedUnit: AutonomousUnit | null;
  sectors: SurvivorSector[];
  units: AutonomousUnit[];
  logs: DecisionLogEntry[];
  onDispatch: (sectorId?: string) => void;
  onRerouteUnit: (unitId: string) => void;
}

export const BottomDetailDrawer: React.FC<BottomDetailDrawerProps> = ({
  selectedSector,
  selectedUnit,
  sectors,
  units,
  logs,
  onDispatch,
  onRerouteUnit,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('sector');

  // Switch to delivery tab automatically when a unit is clicked
  useEffect(() => {
    if (selectedUnit) {
      setActiveTab('delivery');
    }
  }, [selectedUnit]);

  // Switch to sector tab automatically when a sector is clicked
  useEffect(() => {
    if (selectedSector) {
      setActiveTab('sector');
    }
  }, [selectedSector]);

  // Fallback to most critical sector if none selected
  const displaySector =
    selectedSector ??
    [...sectors].sort(
      (a, b) => a.time_to_critical_min - b.time_to_critical_min
    )[0] ??
    null;

  const displayUnit =
    selectedUnit ??
    units.find((u) => u.status === 'EN_ROUTE') ??
    units[0] ??
    null;

  const sectorSev = displaySector ? getSectorSeverity(displaySector) : null;
  const readinessPct = displaySector
    ? Math.max(5, Math.min(100, Math.round((displaySector.time_to_critical_min / 60) * 100)))
    : 0;

  return (
    <section className="hidden lg:flex flex-col absolute bottom-3 left-[276px] right-[340px] z-[1100] command-panel rounded-xl overflow-hidden pointer-events-auto">
      {/* Drawer Tabs */}
      <div className="flex items-center justify-between px-4 border-b border-slate-800/80 bg-slate-900/40">
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'sector', label: 'Sector Details' },
              { id: 'delivery', label: 'Delivery Info' },
              { id: 'logs', label: `AI Decision Log (${logs.length})` },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-3.5 py-2.5 text-xs font-medium transition ${
                  active
                    ? 'text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-blue-500 rounded-full" />
                )}
              </button>
            );
          })}
        </div>

        {activeTab === 'sector' && displaySector && !selectedSector && (
          <span className="text-[10px] font-mono text-slate-400">
            Auto-focus: Highest Priority
          </span>
        )}
      </div>

      {/* Tab Content */}
      <div className="p-4">
        {activeTab === 'sector' && displaySector && sectorSev && (
          <div className="grid grid-cols-12 gap-4 items-center">
            {/* Col 1: Sector Identity */}
            <div className="col-span-3 flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-300 shrink-0">
                <Home className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">
                  {displaySector.name}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${sectorSev.badgeClass}`}
                  >
                    {sectorSev.label}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {displaySector.population} Survivors
                </div>
              </div>
            </div>

            {/* Col 2: Resource Stock */}
            <div className="col-span-3 border-l border-slate-800/80 pl-4 space-y-1">
              <div className="text-[11px] font-medium text-slate-400 mb-1">
                Resource Stock
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-200">
                <Droplets className="w-3.5 h-3.5 text-sky-400" />
                <span>Water:</span>
                <span className="font-mono font-semibold">
                  {Math.round(displaySector.stock.water)} L
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-200">
                <PlusSquare className="w-3.5 h-3.5 text-blue-400" />
                <span>Medical:</span>
                <span className="font-mono font-semibold">
                  {Math.round(displaySector.stock.medical)} units
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-200">
                <Zap className="w-3.5 h-3.5 text-rose-400" />
                <span>Power:</span>
                <span className="font-mono font-semibold">
                  {Math.round(displaySector.stock.power)} kWh
                </span>
              </div>
            </div>

            {/* Col 3: Current Status */}
            <div className="col-span-3 border-l border-slate-800/80 pl-4">
              <div className="text-[11px] font-medium text-slate-400 mb-1.5">
                Current Status
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold mb-2">
                <AlertTriangle
                  className={`w-3.5 h-3.5 ${
                    sectorSev.key === 'CRITICAL'
                      ? 'text-rose-400'
                      : sectorSev.key === 'HIGH'
                      ? 'text-orange-400'
                      : 'text-emerald-400'
                  }`}
                />
                <span
                  className={
                    sectorSev.key === 'CRITICAL'
                      ? 'text-rose-400'
                      : sectorSev.key === 'HIGH'
                      ? 'text-orange-300'
                      : 'text-emerald-300'
                  }
                >
                  {sectorSev.key === 'CRITICAL'
                    ? 'Severe Shortage'
                    : sectorSev.key === 'HIGH'
                    ? 'Low Reserves'
                    : 'Stabilizing'}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      sectorSev.key === 'CRITICAL'
                        ? 'bg-rose-500'
                        : sectorSev.key === 'HIGH'
                        ? 'bg-orange-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${readinessPct}%` }}
                  />
                </div>
                <span className="text-xs font-mono text-slate-200">
                  {displaySector.time_to_critical_min}m
                </span>
              </div>
            </div>

            {/* Col 4: Recommended Action */}
            <div className="col-span-3 border-l border-slate-800/80 pl-4 flex flex-col justify-between gap-2.5">
              <div>
                <div className="text-[11px] font-medium text-slate-400 mb-1">
                  Recommended Action
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-200 font-medium">
                  <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">
                    {sectorSev.key === 'CRITICAL'
                      ? 'Priority Delivery Required'
                      : 'Optimize Supply Route'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDispatch(displaySector.id)}
                className="keep-white w-full cursor-pointer flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition"
              >
                <span>Dispatch Fleet</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'delivery' && displayUnit && (
          <div className="grid grid-cols-12 gap-4 items-center">
            <div className="col-span-4 flex items-center gap-3">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center border ${
                  displayUnit.type === 'DRONE'
                    ? 'bg-blue-500/20 border-blue-400/40 text-blue-300'
                    : 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                }`}
              >
                {displayUnit.type === 'DRONE' ? (
                  <DroneIcon className="w-5 h-5" />
                ) : (
                  <Truck className="w-5 h-5" />
                )}
              </div>
              <div>
                <div className="text-sm font-bold text-white">
                  {displayUnit.name}
                </div>
                <div className="text-xs text-slate-400">
                  {displayUnit.type} • {displayUnit.status} •{' '}
                  {displayUnit.speed_kph} km/h
                </div>
              </div>
            </div>

            <div className="col-span-4 border-l border-slate-800/80 pl-4">
              <div className="text-[11px] font-medium text-slate-400 mb-1.5">
                Current Cargo ({displayUnit.capacity_kg} kg cap)
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                <div className="bg-slate-900/80 border border-slate-800 px-2 py-1 rounded text-blue-300">
                  Med: {Math.round(displayUnit.cargo.medical)}
                </div>
                <div className="bg-slate-900/80 border border-slate-800 px-2 py-1 rounded text-sky-300">
                  Wat: {Math.round(displayUnit.cargo.water)}
                </div>
                <div className="bg-slate-900/80 border border-slate-800 px-2 py-1 rounded text-amber-300">
                  Pow: {Math.round(displayUnit.cargo.power)}
                </div>
              </div>
            </div>

            <div className="col-span-4 border-l border-slate-800/80 pl-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-slate-400">Battery & Route</div>
                <div className="text-xs font-mono text-slate-200 mt-1">
                  Battery: {displayUnit.battery_pct}% • Waypoints:{' '}
                  {displayUnit.assigned_route.length}
                </div>
              </div>
              <button
                type="button"
                disabled={displayUnit.status === 'DISABLED'}
                title={displayUnit.status === 'DISABLED' ? 'Cannot reroute a disabled unit' : 'Assign modified course'}
                onClick={() => onRerouteUnit(displayUnit.id)}
                className="keep-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition"
              >
                Reroute
              </button>
            </div>
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="max-h-24 overflow-y-auto space-y-1.5 pr-1">
            {logs.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-400">
                <Terminal className="w-4 h-4 text-slate-500" />
                Press Start or Optimize to see autonomous dispatch decisions.
              </div>
            ) : (
              logs.slice(0, 10).map((log) => {
                const badgeClass =
                  log.category === 'CHAOS'
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                    : log.category === 'DELIVERY'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    : 'bg-blue-500/20 text-blue-300 border-blue-500/30';
                return (
                  <div
                    key={log.id}
                    className="flex items-center gap-2.5 text-xs bg-slate-900/60 border border-slate-800/80 rounded-lg px-2.5 py-1.5"
                  >
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded border shrink-0 ${badgeClass}`}
                    >
                      {log.category}
                    </span>
                    <span className="text-slate-200 truncate flex-1">
                      {log.message}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 shrink-0">
                      T+{log.tick}m
                    </span>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </section>
  );
};
