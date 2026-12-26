import React, { useEffect, useState } from 'react';
import {
  connectTelemetrySocket,
  fetchWorldState,
  injectChaos,
  pauseSimulation,
  resetSimulation,
  startSimulation,
  triggerOptimize,
} from './api/crisisApi';
import { KathmanduCrisisMap } from './components/map/KathmanduCrisisMap';
import { ChaosControlBar } from './components/ui/ChaosControlBar';
import { HeaderHUD } from './components/ui/HeaderHUD';
import { InspectorAndLogsPanel } from './components/ui/InspectorAndLogsPanel';
import { SectorListPanel } from './components/ui/SectorListPanel';
import { ChaosEventType, WorldState } from './types/crisis';

export function App() {
  const [worldState, setWorldState] = useState<WorldState | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [selectedSectorId, setSelectedSectorId] = useState<string | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showRoads, setShowRoads] = useState(true);
  const [showThreats, setShowThreats] = useState(true);

  useEffect(() => {
    fetchWorldState()
      .then(setWorldState)
      .catch(() => {
        // WebSocket retry will recover when backend is up
      });
    const disconnect = connectTelemetrySocket(setWorldState, setWsConnected);
    return disconnect;
  }, []);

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

  const handleChaos = async (type: ChaosEventType) => {
    const targetId =
      type === 'CASUALTY_SURGE'
        ? selectedSectorId ?? undefined
        : type === 'UNIT_FAILURE'
        ? selectedUnitId ?? undefined
        : undefined;
    const updated = await injectChaos(type, targetId);
    setWorldState(updated);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#04060e]">
      <KathmanduCrisisMap
        state={worldState}
        selectedSectorId={selectedSectorId}
        selectedUnitId={selectedUnitId}
        onSelectSector={handleSelectSector}
        onSelectUnit={handleSelectUnit}
        showRoads={showRoads}
        showThreats={showThreats}
      />

      <HeaderHUD
        state={worldState}
        wsConnected={wsConnected}
        onStart={() => startSimulation().then(setWorldState)}
        onPause={() => pauseSimulation().then(setWorldState)}
        onReset={() => resetSimulation().then(setWorldState)}
        onOptimize={() => triggerOptimize().then(setWorldState)}
      />

      <SectorListPanel
        sectors={worldState?.sectors ?? []}
        selectedSectorId={selectedSectorId}
        onSelectSector={handleSelectSector}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        showRoads={showRoads}
        onToggleRoads={() => setShowRoads((v) => !v)}
        showThreats={showThreats}
        onToggleThreats={() => setShowThreats((v) => !v)}
      />

      <InspectorAndLogsPanel
        selectedSector={selectedSector}
        selectedUnit={selectedUnit}
        units={worldState?.units ?? []}
        threats={worldState?.threats ?? []}
        logs={worldState?.decision_logs ?? []}
        onSelectUnit={handleSelectUnit}
      />

      <ChaosControlBar
        tick={worldState?.tick ?? 0}
        onInjectChaos={handleChaos}
      />
    </div>
  );
}

export default App;
