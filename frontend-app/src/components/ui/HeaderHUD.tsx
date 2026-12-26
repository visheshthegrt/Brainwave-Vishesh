import React from 'react';
import {
  AlertTriangle,
  Cpu,
  Moon,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import { WorldState } from '../../types/crisis';

export type NavTab = 'map' | 'delivery' | 'allocation' | 'analytics';

interface HeaderHUDProps {
  state: WorldState | null;
  wsConnected: boolean;
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onOptimize: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'map', label: 'Crisis Map' },
  { id: 'delivery', label: 'Drone Delivery' },
  { id: 'allocation', label: 'Resource Allocation' },
  { id: 'analytics', label: 'Analytics' },
];

export const HeaderHUD: React.FC<HeaderHUDProps> = ({
  state,
  wsConnected,
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
  onStart,
  onPause,
  onReset,
  onOptimize,
}) => {
  const isRunning = state?.running ?? false;
  const tick = state?.tick ?? 0;

  return (
    <header className="hud-header absolute top-0 left-0 right-0 z-[1200] h-14 bg-[#0b111e]/95 backdrop-blur-md border-b border-slate-800/80 px-4 flex items-center justify-between gap-4 pointer-events-auto">
      {/* Left: Brand Identity */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="w-9 h-9 rounded-lg bg-rose-500/15 border border-rose-500/35 flex items-center justify-center text-rose-400">
          <ShieldAlert className="w-5 h-5" />
        </div>
        <div className="leading-tight">
          <h1 className="font-bold text-base tracking-wide text-white">
            CRISIS-X
          </h1>
          <p className="text-[11px] text-slate-400">
            Autonomous Crisis Intelligence
          </p>
        </div>
      </div>

      {/* Center: Navigation Tabs */}
      <nav className="hidden md:flex items-center h-full gap-1">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`relative h-full px-4 text-xs font-medium transition-colors flex items-center ${
                isActive
                  ? 'text-white bg-blue-500/10'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-blue-500 rounded-full" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Right: Sim Controls & Live Status */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Simulation Controls */}
        <div className="flex items-center gap-1.5 bg-slate-900/80 border border-slate-800 rounded-lg p-1">
          {isRunning ? (
            <button
              onClick={onPause}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-medium transition"
            >
              <Pause className="w-3.5 h-3.5" /> Pause
            </button>
          ) : (
            <button
              onClick={onStart}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-medium transition"
            >
              <Play className="w-3.5 h-3.5" /> Start
            </button>
          )}

          <button
            onClick={onOptimize}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-600/25 hover:bg-blue-600/40 text-blue-300 text-xs font-medium transition"
          >
            <Cpu className="w-3.5 h-3.5" /> Optimize
          </button>

          <button
            onClick={onReset}
            title="Reset Scenario"
            className="p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode (Liquid Glass)' : 'Switch to Dark Mode'}
            className="cursor-pointer p-1.5 rounded-md hover:bg-slate-800 text-slate-300 hover:text-white transition"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-slate-700" />
            )}
          </button>
        </div>

        {/* Live Crisis Indicator */}
        <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-slate-800">
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border ${
              isRunning
                ? 'bg-rose-500/15 border-rose-500/35 text-rose-400'
                : 'bg-slate-800/80 border-slate-700 text-slate-300'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{isRunning ? 'Live Crisis' : 'Standby'}</span>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-mono text-slate-300">
            <span>T+{tick}m</span>
            <span
              title={wsConnected ? 'Telemetry Connected' : 'Telemetry Offline'}
              className={`w-2 h-2 rounded-full ${
                wsConnected
                  ? 'bg-emerald-400'
                  : 'bg-rose-500'
              }`}
            />
          </div>
        </div>
      </div>
    </header>
  );
};
