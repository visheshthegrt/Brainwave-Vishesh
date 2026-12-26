import React from 'react';
import { Activity, Cpu, MapPin, Pause, Play, RotateCcw, ShieldAlert, Truck, Wifi } from 'lucide-react';
import { WorldState } from '../../types/crisis';

interface HeaderHUDProps {
  state: WorldState | null;
  wsConnected: boolean;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onOptimize: () => void;
}

export const HeaderHUD: React.FC<HeaderHUDProps> = ({
  state,
  wsConnected,
  onStart,
  onPause,
  onReset,
  onOptimize,
}) => {
  const kpis = state?.kpis;
  const isRunning = state?.running ?? false;

  return (
    <header className="absolute top-0 left-0 right-0 z-20 p-3 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
      {/* App Logo & Title */}
      <div className="flex items-center gap-3 glass-panel px-4 py-2.5 rounded-xl pointer-events-auto border-cyan-500/30">
        <div className="w-9 h-9 rounded-lg bg-cyan-500/10 border border-cyan-400/40 flex items-center justify-center text-cyan-400 shadow-glow-cyan">
          <MapPin className="w-5 h-5 animate-pulse" />
        </div>
        <div>
          <h1 className="font-bold text-sm tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400">
            CRISIS-X // KATHMANDU
          </h1>
          <p className="text-[11px] text-slate-400 font-mono flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 inline-block animate-ping" />
            Autonomous Crisis Resource Engine
          </p>
        </div>
      </div>

      {/* Center Telemetry Counter */}
      <div className="hidden lg:flex items-center gap-5 glass-panel px-5 py-2 rounded-xl pointer-events-auto font-mono text-xs">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-400" />
          <span className="text-slate-400">READINESS:</span>
          <span className="font-bold text-emerald-300">
            {kpis ? `${kpis.avg_survival_readiness_pct}%` : '--'}
          </span>
        </div>

        <div className="h-4 w-[1px] bg-slate-700/60" />

        <div className="flex items-center gap-2">
          <Truck className="w-4 h-4 text-amber-400" />
          <span className="text-slate-400">FLEET:</span>
          <span className="font-bold text-amber-300">
            {kpis ? `${kpis.active_units} / ${state?.units.length ?? 0}` : '--'}
          </span>
        </div>

        <div className="h-4 w-[1px] bg-slate-700/60" />

        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-rose-400" />
          <span className="text-slate-400">BLOCKED ROADS:</span>
          <span className="font-bold text-rose-400">{kpis?.blocked_roads ?? 0}</span>
        </div>

        <div className="h-4 w-[1px] bg-slate-700/60" />

        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-cyan-400" />
          <span className="text-slate-400">SOLVE:</span>
          <span className="font-bold text-cyan-300">{kpis ? `${kpis.last_solve_ms}ms` : '--'}</span>
        </div>

        <div className="h-4 w-[1px] bg-slate-700/60" />

        <div className="flex items-center gap-1.5">
          <Wifi className={`w-3.5 h-3.5 ${wsConnected ? 'text-emerald-400' : 'text-rose-400'}`} />
          <span className={wsConnected ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
            {wsConnected ? 'LIVE' : 'OFFLINE'}
          </span>
        </div>
      </div>

      {/* Right Simulation Controls */}
      <div className="flex items-center gap-2 glass-panel px-3 py-2 rounded-xl pointer-events-auto">
        {isRunning ? (
          <button
            onClick={onPause}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-300 text-xs font-mono font-semibold transition"
          >
            <Pause className="w-3.5 h-3.5" /> PAUSE
          </button>
        ) : (
          <button
            onClick={onStart}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-300 text-xs font-mono font-semibold transition"
          >
            <Play className="w-3.5 h-3.5" /> START
          </button>
        )}

        <button
          onClick={onOptimize}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-300 text-xs font-mono font-semibold transition"
        >
          <Cpu className="w-3.5 h-3.5" /> OPTIMIZE
        </button>

        <button
          onClick={onReset}
          title="Reset Scenario"
          className="p-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-700/70 border border-slate-600/40 text-slate-300 transition"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
