import React from 'react';
import {
  Activity,
  Cpu,
  MapPin,
  ShieldAlert,
  Terminal,
  Truck,
  X,
} from 'lucide-react';

const DroneIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="5" cy="5" r="2.5" />
    <circle cx="19" cy="5" r="2.5" />
    <circle cx="5" cy="19" r="2.5" />
    <circle cx="19" cy="19" r="2.5" />
    <path d="M7 7l3 3M17 7l-3 3M7 17l3-3M17 17l-3-3" />
    <rect x="9.5" y="9.5" width="5" height="5" rx="1.5" />
  </svg>
);
import { WorldState } from '../../types/crisis';
import { NavTab } from './HeaderHUD';
import { getSectorSeverity } from './SectorListPanel';

interface TabOverlayViewProps {
  activeTab: Exclude<NavTab, 'map'>;
  state: WorldState | null;
  onClose: () => void;
  onOptimize: () => void;
}

export const TabOverlayView: React.FC<TabOverlayViewProps> = ({
  activeTab,
  state,
  onClose,
  onOptimize,
}) => {
  const units = state?.units ?? [];
  const sectors = state?.sectors ?? [];
  const depots = state?.depots ?? [];
  const logs = state?.decision_logs ?? [];
  const kpis = state?.kpis;

  return (
    <div className="absolute top-[68px] left-4 right-4 bottom-4 z-[1200] command-panel-elevated rounded-2xl p-6 flex flex-col overflow-hidden pointer-events-auto">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-800">
        <div>
          <h2 className="text-lg font-bold text-white">
            {activeTab === 'delivery' && 'Autonomous Fleet & Drone Delivery'}
            {activeTab === 'allocation' && 'Resource Allocation & Depots'}
            {activeTab === 'analytics' && 'Crisis Analytics & AI Decision Logs'}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Live telemetry from Kathmandu Crisis Command • Tick T+{state?.tick ?? 0}m
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOptimize}
            className="keep-white flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition"
          >
            <Cpu className="w-3.5 h-3.5" /> Rerun Allocation
          </button>
          <button
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition"
          >
            <X className="w-3.5 h-3.5" /> Back to Map
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto pr-1">
        {activeTab === 'delivery' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {units.map((u) => (
              <div
                key={u.id}
                className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center border ${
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
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {u.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {u.type} • {u.speed_kph} km/h • {u.capacity_kg} kg
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200">
                    {u.status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                  <div className="bg-slate-950/70 p-2 rounded-lg text-blue-300">
                    Med: {Math.round(u.cargo.medical)}
                  </div>
                  <div className="bg-slate-950/70 p-2 rounded-lg text-sky-300">
                    Wat: {Math.round(u.cargo.water)}
                  </div>
                  <div className="bg-slate-950/70 p-2 rounded-lg text-amber-300">
                    Pow: {Math.round(u.cargo.power)}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Battery: {u.battery_pct}%</span>
                  <span>Waypoints: {u.assigned_route.length}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'allocation' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                Supply Depots ({depots.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {depots.map((d) => (
                  <div
                    key={d.id}
                    className="bg-slate-900/70 border border-slate-800 rounded-xl p-4"
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-white mb-2">
                      <MapPin className="w-4 h-4 text-blue-400" />
                      {d.name}
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs font-mono text-slate-300">
                      <div>Med: {Math.round(d.inventory.medical)}</div>
                      <div>Wat: {Math.round(d.inventory.water)}</div>
                      <div>Pow: {Math.round(d.inventory.power)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                Survivor Sectors ({sectors.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {[...sectors]
                  .sort((a, b) => a.time_to_critical_min - b.time_to_critical_min)
                  .map((s) => {
                    const sev = getSectorSeverity(s);
                    return (
                      <div
                        key={s.id}
                        className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-white">
                            {s.name}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${sev.badgeClass}`}
                          >
                            {sev.label}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 flex justify-between">
                          <span>Pop: {s.population}</span>
                          <span>Critical: {s.critical_casualties}</span>
                          <span>TTC: {s.time_to_critical_min}m</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-xs font-mono pt-1">
                          <div className="bg-slate-950/70 p-1.5 rounded text-blue-300">
                            M: {Math.round(s.stock.medical)}
                          </div>
                          <div className="bg-slate-950/70 p-1.5 rounded text-sky-300">
                            W: {Math.round(s.stock.water)}
                          </div>
                          <div className="bg-slate-950/70 p-1.5 rounded text-amber-300">
                            P: {Math.round(s.stock.power)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  Survival Readiness
                </div>
                <div className="text-2xl font-bold text-white mt-1">
                  {kpis ? `${kpis.avg_survival_readiness_pct}%` : '--'}
                </div>
              </div>
              <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                  Unmet Demand
                </div>
                <div className="text-2xl font-bold text-rose-400 mt-1">
                  {kpis ? `${kpis.unmet_demand_pct}%` : '--'}
                </div>
              </div>
              <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-blue-400" />
                  Optimizer Solve
                </div>
                <div className="text-2xl font-bold text-blue-300 mt-1">
                  {kpis ? `${kpis.last_solve_ms} ms` : '--'}
                </div>
              </div>
              <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-400">Blocked Roads</div>
                <div className="text-2xl font-bold text-amber-300 mt-1">
                  {kpis?.blocked_roads ?? 0}
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                <Terminal className="w-3.5 h-3.5 text-blue-400" />
                AI Decision Log Stream
              </h3>
              <div className="space-y-2">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="bg-slate-900/70 border border-slate-800 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-800 text-blue-300 shrink-0">
                        {log.category}
                      </span>
                      <span className="text-slate-200 truncate">
                        {log.message}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 shrink-0">
                      T+{log.tick}m
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
