import React from 'react';
import { Battery, Radio, Terminal, Truck } from 'lucide-react';
import { AutonomousUnit, DecisionLogEntry, SurvivorSector } from '../../types/crisis';

interface InspectorAndLogsPanelProps {
  selectedSector: SurvivorSector | null;
  selectedUnit: AutonomousUnit | null;
  units: AutonomousUnit[];
  logs: DecisionLogEntry[];
  onSelectUnit: (id: string) => void;
}

export const InspectorAndLogsPanel: React.FC<InspectorAndLogsPanelProps> = ({
  selectedSector,
  selectedUnit,
  units,
  logs,
  onSelectUnit,
}) => {
  return (
    <aside className="absolute top-20 right-3 bottom-20 w-80 z-10 flex flex-col gap-2.5 pointer-events-none">
      {/* Fleet Quick Strip */}
      <div className="glass-panel rounded-xl p-3 pointer-events-auto">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 uppercase tracking-wider mb-2">
          <span className="flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 text-amber-400" /> Autonomous Fleet
          </span>
          <span>{units.length} UNITS</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {units.map((u) => {
            const isSelected = selectedUnit?.id === u.id;
            const statusColor =
              u.status === 'DISABLED'
                ? 'text-rose-400'
                : u.status === 'EN_ROUTE'
                ? 'text-cyan-300'
                : u.status === 'RETURNING'
                ? 'text-amber-300'
                : 'text-emerald-300';

            return (
              <button
                key={u.id}
                onClick={() => onSelectUnit(u.id)}
                className={`p-2 rounded-lg border text-left transition ${
                  isSelected
                    ? 'bg-cyan-500/15 border-cyan-400/60'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-100">
                  <span className="truncate">{u.name}</span>
                  <span className="text-[9px] font-mono text-slate-400">{u.type}</span>
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono mt-0.5">
                  <span className={statusColor}>{u.status}</span>
                  <span className="flex items-center gap-0.5 text-slate-400">
                    <Battery className="w-3 h-3" /> {u.battery_pct}%
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Entity Detail */}
      {(selectedSector || selectedUnit) && (
        <div className="glass-panel-accent rounded-xl p-3 pointer-events-auto text-xs">
          {selectedUnit ? (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-cyan-300">{selectedUnit.name}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200">
                  {selectedUnit.type} • {selectedUnit.capacity_kg}kg
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px] text-slate-300">
                <div className="bg-slate-950/70 p-1.5 rounded">Med: {Math.round(selectedUnit.cargo.medical)}</div>
                <div className="bg-slate-950/70 p-1.5 rounded">Wat: {Math.round(selectedUnit.cargo.water)}</div>
                <div className="bg-slate-950/70 p-1.5 rounded">Pow: {Math.round(selectedUnit.cargo.power)}</div>
              </div>
            </div>
          ) : selectedSector ? (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-cyan-300">{selectedSector.name}</span>
                <span className="text-[10px] font-mono text-rose-300">
                  Priority: {selectedSector.priority_score}
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-300 flex justify-between">
                <span>Pop: {selectedSector.population}</span>
                <span>Casualties: {selectedSector.critical_casualties}</span>
                <span>Iso: {selectedSector.isolation_level}x</span>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Explainable Decision Log */}
      <div className="glass-panel rounded-xl p-3 pointer-events-auto flex-1 overflow-y-auto flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 uppercase tracking-wider pb-1 border-b border-slate-800">
          <span className="flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5 text-cyan-400" /> AI Decision Log
          </span>
          <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
        </div>

        {logs.length === 0 ? (
          <p className="text-xs text-slate-500 font-mono py-4 text-center">
            Press START or OPTIMIZE to dispatch fleet.
          </p>
        ) : (
          logs.map((log) => {
            const catColor =
              log.category === 'CHAOS'
                ? 'text-rose-400 border-rose-500/30 bg-rose-500/10'
                : log.category === 'DELIVERY'
                ? 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10'
                : 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10';

            return (
              <div key={log.id} className={`p-2 rounded-lg border text-[11px] ${catColor}`}>
                <div className="flex justify-between font-mono text-[9px] opacity-75 mb-0.5">
                  <span>{log.category}</span>
                  <span>T+{log.tick}m</span>
                </div>
                <p className="text-slate-200 leading-snug">{log.message}</p>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
