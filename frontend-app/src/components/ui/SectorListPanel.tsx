import React from 'react';
import { Layers, Search, Users } from 'lucide-react';
import { SurvivorSector } from '../../types/crisis';

interface SectorListPanelProps {
  sectors: SurvivorSector[];
  selectedSectorId: string | null;
  onSelectSector: (id: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  showRoads: boolean;
  onToggleRoads: () => void;
  showThreats: boolean;
  onToggleThreats: () => void;
}

export const SectorListPanel: React.FC<SectorListPanelProps> = ({
  sectors,
  selectedSectorId,
  onSelectSector,
  searchQuery,
  onSearchChange,
  showRoads,
  onToggleRoads,
  showThreats,
  onToggleThreats,
}) => {
  const filtered = [...sectors]
    .sort((a, b) => a.time_to_critical_min - b.time_to_critical_min)
    .filter((s) => s.name.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <aside className="absolute top-20 left-3 bottom-20 w-72 z-10 flex flex-col gap-2.5 pointer-events-none">
      {/* Search & Layer Toggles */}
      <div className="glass-panel rounded-xl p-3 pointer-events-auto flex flex-col gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter Kathmandu sectors..."
            className="w-full bg-slate-900/80 border border-slate-700/60 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-400/60"
          />
        </div>

        <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
          <span className="flex items-center gap-1.5 text-slate-400">
            <Layers className="w-3.5 h-3.5 text-cyan-400" /> LAYERS:
          </span>
          <div className="flex gap-1.5">
            <button
              onClick={onToggleRoads}
              className={`px-2 py-0.5 rounded border transition ${
                showRoads
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                  : 'bg-slate-900/60 border-slate-700 text-slate-500'
              }`}
            >
              ROADS
            </button>
            <button
              onClick={onToggleThreats}
              className={`px-2 py-0.5 rounded border transition ${
                showThreats
                  ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                  : 'bg-slate-900/60 border-slate-700 text-slate-500'
              }`}
            >
              THREATS
            </button>
          </div>
        </div>
      </div>

      {/* Survivor Sectors List */}
      <div className="glass-panel rounded-xl p-3 pointer-events-auto flex-1 overflow-y-auto flex flex-col gap-2">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 uppercase tracking-wider pb-1 border-b border-slate-800">
          <span className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-cyan-400" /> Survivor Sectors
          </span>
          <span>{filtered.length}</span>
        </div>

        {filtered.map((s) => {
          const isCritical = s.time_to_critical_min < 15;
          const isWarn = s.time_to_critical_min >= 15 && s.time_to_critical_min < 28;
          const badgeClass = isCritical
            ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
            : isWarn
            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
            : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';

          return (
            <button
              key={s.id}
              onClick={() => onSelectSector(s.id)}
              className={`text-left p-2.5 rounded-lg border transition ${
                selectedSectorId === s.id
                  ? 'bg-cyan-500/15 border-cyan-400/60 shadow-glow-cyan'
                  : 'bg-slate-900/55 border-slate-800/80 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="text-xs font-semibold text-slate-100 truncate">{s.name}</span>
                <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${badgeClass}`}>
                  {s.time_to_critical_min}m
                </span>
              </div>

              <div className="text-[10px] font-mono text-slate-400 flex justify-between mb-1.5">
                <span>Pop: {s.population}</span>
                <span className="text-rose-300">Crit: {s.critical_casualties}</span>
              </div>

              <div className="grid grid-cols-3 gap-1 text-[10px] font-mono">
                <div className="bg-slate-950/70 rounded px-1.5 py-0.5 text-cyan-300">
                  M:{Math.round(s.stock.medical)}
                </div>
                <div className="bg-slate-950/70 rounded px-1.5 py-0.5 text-sky-300">
                  W:{Math.round(s.stock.water)}
                </div>
                <div className="bg-slate-950/70 rounded px-1.5 py-0.5 text-amber-300">
                  P:{Math.round(s.stock.power)}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
};
