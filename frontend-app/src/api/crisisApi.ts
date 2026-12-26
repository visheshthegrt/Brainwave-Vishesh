import { ChaosEventType, UnitType, WorldState } from '../types/crisis';

export interface DispatchResponse {
  dispatched: boolean;
  unit_id: string | null;
  unit_name: string | null;
  unit_type: UnitType | null;
  message: string;
  state: WorldState;
}

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function postJson<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(apiUrl(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} on ${path}`);
  }
  return res.json();
}

export async function fetchWorldState(): Promise<WorldState> {
  const res = await fetch(apiUrl('/api/state'));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function startSimulation(): Promise<WorldState> {
  return postJson<WorldState>('/api/simulation/start');
}

export function pauseSimulation(): Promise<WorldState> {
  return postJson<WorldState>('/api/simulation/pause');
}

export function resetSimulation(): Promise<WorldState> {
  return postJson<WorldState>('/api/simulation/reset');
}

export function setSimulationSpeed(speed: 1 | 2 | 3): Promise<WorldState> {
  return postJson<WorldState>('/api/simulation/speed', { speed });
}

export function triggerOptimize(): Promise<WorldState> {
  return postJson<WorldState>('/api/optimize');
}

export function dispatchFleetUnit(sector_id?: string): Promise<DispatchResponse> {
  return postJson<DispatchResponse>('/api/dispatch', { sector_id });
}

export function rerouteUnit(unit_id: string): Promise<WorldState> {
  return postJson<WorldState>('/api/reroute', { unit_id });
}

export function injectChaos(
  event_type: ChaosEventType,
  target_id?: string,
  params?: Record<string, unknown>
): Promise<WorldState> {
  return postJson<WorldState>('/api/chaos', { event_type, target_id, params: params ?? {} });
}

export function connectTelemetrySocket(
  onState: (state: WorldState) => void,
  onStatusChange: (connected: boolean) => void
): () => void {
  let wsUrl: string;
  if (API_BASE) {
    const wsBase = API_BASE.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
    wsUrl = `${wsBase}/ws/telemetry`;
  } else {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    wsUrl = `${proto}//${window.location.host}/ws/telemetry`;
  }
  let ws: WebSocket | null = null;
  let closedByUser = false;
  let retryTimer: number | undefined;

  const connect = () => {
    ws = new WebSocket(wsUrl);
    ws.onopen = () => onStatusChange(true);
    ws.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data) as WorldState;
        onState(parsed);
      } catch {
        // ignore malformed frames
      }
    };
    ws.onclose = () => {
      onStatusChange(false);
      if (!closedByUser) {
        retryTimer = window.setTimeout(connect, 2000);
      }
    };
    ws.onerror = () => {
      ws?.close();
    };
  };

  connect();

  return () => {
    closedByUser = true;
    if (retryTimer) window.clearTimeout(retryTimer);
    ws?.close();
  };
}
