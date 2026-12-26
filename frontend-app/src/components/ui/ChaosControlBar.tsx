import React from 'react';
import { AlertTriangle, Flame, RouteOff, Skull, Zap } from 'lucide-react';
import { ChaosEventType } from '../../types/crisis';

interface ChaosControlBarProps {
  tick: number;
  onInjectChaos: (type: ChaosEventType) => void;
}

export const ChaosControlBar: React.FC<ChaosControlBarProps> = ({ tick, onInjectChaos }) => {
  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 glass-panel px-4 py-2 rounded-xl flex flex-wrap items-center gap-2.5 pointer-events-auto">
      <div className="flex items-center gap-1.5 text-xs font-mono text-rose-400 pr-2 border-r border-slate-700/70">
        <Zap className="w-4 h-4 animate-pulse" />
        <span className="font-bold">CHAOS INJECTOR</span>
      </div>

      <button
        onClick={() => onInjectChaos('EXPAND_THREAT')}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 border border-blue-400/40 text-blue-300 text-[11px] font-mono transition"
      >
        <Flame className="w-3.5 h-3.5" /> Expand Threat
      </button>

      <button
        onClick={() => onInjectChaos('ROAD_COLLAPSE')}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-300 text-[11px] font-mono transition"
      >
        <RouteOff className="w-3.5 h-3.5" /> Collapse Road
      </button>

      <button
        onClick={() => onInjectChaos('CASUALTY_SURGE')}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-300 text-[11px] font-mono transition"
      >
        <AlertTriangle className="w-3.5 h-3.5" /> Casualty Surge
      </button>

      <button
        onClick={() => onInjectChaos('UNIT_FAILURE')}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-700/40 hover:bg-slate-700/60 border border-slate-500/40 text-slate-200 text-[11px] font-mono transition"
      >
        <Skull className="w-3.5 h-3.5" /> Disable Unit
      </button>

      <div className="pl-2 border-l border-slate-700/70 text-[11px] font-mono text-cyan-300">
        SIM TIME: <span className="font-bold">T+{tick}m</span>
      </div>
    </div>
  );
};
