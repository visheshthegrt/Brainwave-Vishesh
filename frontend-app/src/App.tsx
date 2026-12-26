import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import {
  connectTelemetrySocket,
  dispatchFleetUnit,
  fetchWorldState,
  injectChaos,
  pauseSimulation,
  rerouteUnit,
  resetSimulation,
  setSimulationSpeed,
  startSimulation,
  triggerOptimize,
} from './api/crisisApi';
import { KathmanduCrisisMap } from './components/map/KathmanduCrisisMap';
import { BottomDetailDrawer } from './components/ui/BottomDetailDrawer';
import { HeaderHUD, NavTab } from './components/ui/HeaderHUD';
import { InspectorAndLogsPanel } from './components/ui/InspectorAndLogsPanel';
import { SectorListPanel } from './components/ui/SectorListPanel';
import { TabOverlayView } from './components/ui/TabOverlayView';
import { ChaosEventType, WorldState } from './types/crisis';

export function App() {
  const [worldState, setWorldState] = useState<WorldState | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('map');
  const [selectedSectorId, setSelectedSectorId] = useState<string | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showRoads, setShowRoads] = useState(true);
  const [showThreats, setShowThreats] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = window.localStorage.getItem('crisisx-theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      window.localStorage.setItem('crisisx-theme', next);
      return next;
    });
  };

  useEffect(() => {
    fetchWorldState()
      .then(setWorldState)
      .catch(() => {
        // WebSocket retry will recover when backend is up
      });
    const disconnect = connectTelemetrySocket(setWorldState, setWsConnected);
    return disconnect;
  }, []);

  const runAction = async (
    action: () => Promise<WorldState>,
    actionKey?: string,
    successMessage?: string
  ) => {
    try {
      setApiError(null);
      if (actionKey) setBusyAction(actionKey);
      const updated = await action();
      setWorldState(updated);
      if (successMessage) {
        setActionSuccess(successMessage);
        window.setTimeout(() => setActionSuccess(null), 2500);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Backend request failed';
      setApiError(msg);
      window.setTimeout(() => setApiError(null), 4000);
    } finally {
      setBusyAction(null);
    }
  };

  const selectedSector =
    worldState?.sectors.find((s) => s.id === selectedSectorId) ?? null;
  const selectedUnit =
    worldState?.units.find((u) => u.id === selectedUnitId) ?? null;

  const handleSelectSector = (id: string) => {
    setSelectedSectorId(id);
    setSelectedUnitId(null);
  };

  const handleSelectUnit = (id: string) => {
    setSelectedUnitId(id);
    setSelectedSectorId(null);
  };

  const handleOptimize = () => {
    void runAction(triggerOptimize, 'OPTIMIZE', 'Allocation updated');
  };

  const handleRerouteUnit = (unitId: string) => {
    void runAction(() => rerouteUnit(unitId), 'REROUTE', 'Unit course modified');
  };

  const handleSpeedChange = (speed: 1 | 2 | 3) => {
    void runAction(() => setSimulationSpeed(speed));
  };

  const handleDispatch = async (sectorId?: string) => {
    try {
      setApiError(null);
      setBusyAction('DISPATCH');
      const res = await dispatchFleetUnit(sectorId);
      setWorldState(res.state);
      if (res.dispatched) {
        setActionSuccess(res.message);
        window.setTimeout(() => setActionSuccess(null), 2500);
      } else {
        setApiError(res.message);
        window.setTimeout(() => setApiError(null), 4000);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Backend request failed';
      setApiError(msg);
      window.setTimeout(() => setApiError(null), 4000);
    } finally {
      setBusyAction(null);
    }
  };

  const handleChaos = async (type: ChaosEventType) => {
    const targetId =
      type === 'CASUALTY_SURGE'
        ? selectedSectorId ?? undefined
        : type === 'UNIT_FAILURE'
        ? selectedUnitId ?? undefined
        : undefined;
    const labelMap: Record<ChaosEventType, string> = {
      EXPAND_THREAT: 'Threat expanded & fleet rerouted',
      ROAD_COLLAPSE: 'Road collapsed & fleet rerouted',
      CASUALTY_SURGE: 'Casualty surge injected',
      UNIT_FAILURE: 'Unit disabled & fleet re-allocated',
    };
    await runAction(() => injectChaos(type, targetId), type, labelMap[type]);
  };

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden ${
        theme === 'light' ? 'theme-light bg-slate-100' : 'bg-[#080d1a]'
      }`}
    >
      {/* Map Canvas (unchanged) */}
      <KathmanduCrisisMap
        state={worldState}
        selectedSectorId={selectedSectorId}
        selectedUnitId={selectedUnitId}
        onSelectSector={handleSelectSector}
        onSelectUnit={handleSelectUnit}
        showRoads={showRoads}
        showThreats={showThreats}
      />

      {/* Top Navigation & Controls */}
      <HeaderHUD
        state={worldState}
        wsConnected={wsConnected}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onStart={() => void runAction(startSimulation)}
        onPause={() => void runAction(pauseSimulation)}
        onReset={() => void runAction(resetSimulation)}
        onOptimize={handleOptimize}
      />

      {apiError && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-[1300] px-4 py-2 rounded-lg bg-rose-950/95 border border-rose-500/60 text-rose-200 text-xs font-medium shadow-lg pointer-events-auto">
          Action failed: {apiError} (ensure backend is running on port 8000)
        </div>
      )}

      {actionSuccess && !apiError && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-[1300] px-4 py-2 rounded-lg bg-emerald-950/95 border border-emerald-500/60 text-emerald-200 text-xs font-medium shadow-lg pointer-events-auto">
          {actionSuccess}
        </div>
      )}

      {activeTab === 'map' ? (
        <>
          {/* Floating Map Search Bar & Speed Selector */}
          <div className="hidden md:flex items-center gap-2.5 absolute top-[68px] left-[276px] z-[1100] pointer-events-none">
            <div className="relative command-panel rounded-xl w-72 pointer-events-auto">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search locations or sectors..."
                className="w-full bg-transparent rounded-xl pl-9 pr-3 py-2 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500/60"
              />
            </div>

            <div
              className="command-panel rounded-xl p-1 flex items-center gap-0.5 pointer-events-auto"
              title="Simulation Speed"
            >
              {([1, 2, 3] as const).map((spd) => {
                const currentSpeed = Math.round(worldState?.speed_multiplier ?? 1);
                const active = currentSpeed === spd;
                return (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => handleSpeedChange(spd)}
                    className={`cursor-pointer px-2.5 py-1.5 rounded-lg text-xs font-mono font-medium transition ${
                      active
                        ? 'keep-white bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                    }`}
                  >
                    {spd}x
                  </button>
                );
              })}
            </div>
          </div>

          {/* Left Command Rail */}
          <SectorListPanel
            sectors={worldState?.sectors ?? []}
            selectedSectorId={selectedSectorId}
            onSelectSector={handleSelectSector}
            searchQuery={searchQuery}
            showRoads={showRoads}
            onToggleRoads={() => setShowRoads((v) => !v)}
            showThreats={showThreats}
            onToggleThreats={() => setShowThreats((v) => !v)}
            onOptimize={handleOptimize}
            onInjectChaos={handleChaos}
            busyAction={busyAction}
          />

          {/* Right Telemetry Rail */}
          <InspectorAndLogsPanel
            units={worldState?.units ?? []}
            sectors={worldState?.sectors ?? []}
            edges={worldState?.edges ?? []}
            kpis={worldState?.kpis}
            speedMultiplier={worldState?.speed_multiplier ?? 1}
            selectedUnitId={selectedUnitId}
            onSelectUnit={handleSelectUnit}
          />

          {/* Bottom Detail Drawer */}
          <BottomDetailDrawer
            selectedSector={selectedSector}
            selectedUnit={selectedUnit}
            sectors={worldState?.sectors ?? []}
            units={worldState?.units ?? []}
            logs={worldState?.decision_logs ?? []}
            onDispatch={(sectorId) => void handleDispatch(sectorId)}
            onRerouteUnit={handleRerouteUnit}
          />
        </>
      ) : (
        <TabOverlayView
          activeTab={activeTab}
          state={worldState}
          onClose={() => setActiveTab('map')}
          onOptimize={handleOptimize}
        />
      )}
    </div>
  );
}

export default App;
