import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Flame,
  Layers,
  RefreshCw,
  Route,
  RouteOff,
  Skull,
  Users,
} from 'lucide-react';
import { ChaosEventType, SurvivorSector } from '../../types/crisis';

export type SeverityFilter = 'ALL' | 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

interface SectorListPanelProps {
  sectors: SurvivorSector[];
  selectedSectorId: string | null;
  onSelectSector: (id: string) => void;
  searchQuery: string;
  showRoads: boolean;
  onToggleRoads: () => void;
  showThreats: boolean;
  onToggleThreats: () => void;
  onOptimize: () => void;
  onInjectChaos: (type: ChaosEventType) => void;
  busyAction?: string | null;
}

export function getSectorSeverity(s: SurvivorSector): {
  key: Exclude<SeverityFilter, 'ALL'>;
  label: string;
  badgeClass: string;
  dotColor: string;
} {
  if (s.time_to_critical_min < 15) {
    return {
      key: 'CRITICAL',
      label: 'Critical',
      badgeClass: 'bg-rose-500/20 text-rose-400 border-rose-500/35',
      dotColor: 'bg-rose-500',
    };
  }
  if (s.time_to_critical_min < 25) {
    return {
      key: 'HIGH',
      label: 'High',
      badgeClass: 'bg-orange-500/20 text-orange-400 border-orange-500/35',
      dotColor: 'bg-orange-500',
    };
  }
  if (s.time_to_critical_min < 38) {
    return {
      key: 'MEDIUM',
      label: 'Medium',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/35',
      dotColor: 'bg-amber-400',
    };
  }
  return {
    key: 'LOW',
    label: 'Low',
    badgeClass: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/35',
    dotColor: 'bg-emerald-500',
  };
}

export const SectorListPanel: React.FC<SectorListPanelProps> = ({
  sectors,
  selectedSectorId,
  onSelectSector,
  searchQuery,
  showRoads,
  onToggleRoads,
  showThreats,
  onToggleThreats,
  onOptimize,
  onInjectChaos,
  busyAction = null,
}) => {
  const [layersOpen, setLayersOpen] = useState(true);
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('ALL');

  const filtered = [...sectors]
    .sort((a, b) => a.time_to_critical_min - b.time_to_critical_min)
    .filter((s) => {
      const matchesSearch = s.name
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
      if (!matchesSearch) return false;
      if (severityFilter === 'ALL') return true;
      return getSectorSeverity(s).key === severityFilter;
    });

  return (
    <aside className="absolute top-[68px] left-3 bottom-3 w-64 z-[1100] flex flex-col gap-2.5 pointer-events-none">
      {/* Card 1: Map Layers & Severity Filter */}
      <div className="command-panel rounded-xl p-3 pointer-events-auto shrink-0 relative z-10">
        <button
          onClick={() => setLayersOpen((v) => !v)}
          className="w-full flex items-center justify-between text-xs font-semibold text-slate-100"
        >
          <span className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-slate-300" />
            Map Layers
          </span>
          {layersOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {layersOpen && (
          <div className="mt-3 space-y-3">
            {/* Layer Checkboxes */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer hover:bg-slate-800/40 px-1.5 py-1 rounded-md transition">
                <input
                  type="checkbox"
                  checked={showThreats}
                  onChange={onToggleThreats}
                  className="rounded border-slate-600 bg-slate-800 text-blue-500 focus:ring-0 focus:ring-offset-0"
                />
                <span className="w-4 h-4 rounded-full bg-rose-500/20 border border-rose-500/40 flex items-center justify-center">
                  <AlertTriangle className="w-2.5 h-2.5 text-rose-400" />
                </span>
                <span>Affected Zones</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer hover:bg-slate-800/40 px-1.5 py-1 rounded-md transition">
                <input
                  type="checkbox"
                  checked={showRoads}
                  onChange={onToggleRoads}
                  className="rounded border-slate-600 bg-slate-800 text-blue-500 focus:ring-0 focus:ring-offset-0"
                />
                <span className="w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
                  <Route className="w-2.5 h-2.5 text-emerald-400" />
                </span>
                <span>Road & Route Network</span>
              </label>
            </div>

            {/* Filter by Severity */}
            <div className="pt-2.5 border-t border-slate-800/80">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-400 mb-2">
                <span>Filter by Severity</span>
                {severityFilter !== 'ALL' && (
                  <button
                    onClick={() => setSeverityFilter('ALL')}
                    className="text-[10px] text-blue-400 hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { key: 'CRITICAL', label: 'Critical', dot: 'bg-rose-500' },
                    { key: 'HIGH', label: 'High', dot: 'bg-orange-500' },
                    { key: 'MEDIUM', label: 'Medium', dot: 'bg-amber-400' },
                    { key: 'LOW', label: 'Low', dot: 'bg-emerald-500' },
                  ] as const
                ).map((item) => {
                  const active = severityFilter === item.key;
                  return (
                    <button
                      key={item.key}
                      onClick={() =>
                        setSeverityFilter(active ? 'ALL' : item.key)
                      }
                      className={`flex items-center gap-2 px-2 py-1 rounded-md text-xs transition ${
                        active
                          ? 'bg-slate-800 text-white border border-slate-600'
                          : 'text-slate-300 hover:bg-slate-800/50 border border-transparent'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${item.dot}`}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Card 2: Survivor Sectors */}
      <div className="command-panel rounded-xl p-3 pointer-events-auto flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-200 pb-2 mb-2 border-b border-slate-800/80">
          <span className="flex items-center gap-2">
            <Users className="w-3.5 h-3.5 text-purple-400" />
            Survivor Sectors
          </span>
          <span className="text-[11px] font-mono text-slate-400">
            {filtered.length}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
          {filtered.map((s) => {
            const sev = getSectorSeverity(s);
            const isSelected = selectedSectorId === s.id;
            return (
              <button
                key={s.id}
                onClick={() => onSelectSector(s.id)}
                className={`w-full text-left px-2.5 py-2 rounded-lg border transition ${
                  isSelected
                    ? 'bg-blue-600/15 border-blue-500/60'
                    : 'bg-slate-900/55 border-slate-800/80 hover:border-slate-700 hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-medium text-slate-100 truncate">
                    {s.name}
                  </span>
                  <span
                    className={`text-[10px] font-medium px-1.5 py-0.5 rounded border shrink-0 ${sev.badgeClass}`}
                  >
                    {sev.label}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                  <span>{s.population} ppl</span>
                  <span className="font-mono text-slate-300">
                    {s.time_to_critical_min}m left
                  </span>
                </div>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-4">
              No sectors match filter.
            </p>
          )}
        </div>
      </div>

      {/* Card 3: Quick Actions */}
      <div className="command-panel rounded-xl p-3 pointer-events-auto shrink-0 relative z-10">
        <div className="text-xs font-semibold text-slate-200 mb-2">
          Quick Actions
        </div>
        <div className="space-y-1.5">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={onOptimize}
            className="w-full cursor-pointer flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-blue-600/25 hover:bg-blue-600/35 active:scale-[0.99] disabled:opacity-60 border border-blue-500/45 text-blue-200 text-xs font-medium transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'OPTIMIZE' ? 'animate-spin' : ''}`} />
            {busyAction === 'OPTIMIZE' ? 'Running Allocation...' : 'Rerun Allocation'}
          </button>

          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => onInjectChaos('EXPAND_THREAT')}
              className="cursor-pointer flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-slate-800/75 hover:bg-slate-800 active:scale-[0.98] disabled:opacity-60 border border-slate-700/80 text-slate-200 text-[11px] transition"
            >
              <Flame className="w-3 h-3 text-orange-400 shrink-0" />
              <span className="truncate">Expand Threat</span>
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => onInjectChaos('ROAD_COLLAPSE')}
              className="cursor-pointer flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-slate-800/75 hover:bg-slate-800 active:scale-[0.98] disabled:opacity-60 border border-slate-700/80 text-slate-200 text-[11px] transition"
            >
              <RouteOff className="w-3 h-3 text-amber-400 shrink-0" />
              <span className="truncate">Collapse Road</span>
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => onInjectChaos('CASUALTY_SURGE')}
              className="cursor-pointer flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-slate-800/75 hover:bg-slate-800 active:scale-[0.98] disabled:opacity-60 border border-slate-700/80 text-slate-200 text-[11px] transition"
            >
              <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0" />
              <span className="truncate">Surge</span>
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => onInjectChaos('UNIT_FAILURE')}
              className="cursor-pointer flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-slate-800/75 hover:bg-slate-800 active:scale-[0.98] disabled:opacity-60 border border-slate-700/80 text-slate-200 text-[11px] transition"
            >
              <Skull className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">Disable Unit</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
