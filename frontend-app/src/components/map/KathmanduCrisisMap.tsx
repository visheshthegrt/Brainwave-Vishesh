import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { AutonomousUnit, SurvivorSector, WorldState } from '../../types/crisis';

interface KathmanduCrisisMapProps {
  state: WorldState | null;
  selectedSectorId: string | null;
  selectedUnitId: string | null;
  onSelectSector: (id: string) => void;
  onSelectUnit: (id: string) => void;
  showRoads: boolean;
  showThreats: boolean;
}

const KATHMANDU_CENTER: [number, number] = [27.702, 85.345];

function sectorColor(s: SurvivorSector): string {
  if (s.time_to_critical_min < 15) return '#ef4444'; // red
  if (s.time_to_critical_min < 28) return '#f59e0b'; // amber
  return '#10b981'; // emerald
}

function threatSeverityColor(severity: number): { color: string; label: string } {
  if (severity >= 3.2) return { color: '#ef4444', label: 'CRITICAL (RED)' };
  if (severity >= 2.1) return { color: '#f97316', label: 'ELEVATED (ORANGE)' };
  if (severity >= 1.1) return { color: '#eab308', label: 'MODERATE (YELLOW)' };
  return { color: '#22c55e', label: 'SUBSIDING (GREEN)' };
}

function makeUnitIcon(unit: AutonomousUnit, isSelected: boolean): L.DivIcon {
  const isDrone = unit.type === 'DRONE';
  const isDisabled = unit.status === 'DISABLED';
  const ring = isSelected ? 'outline: 2.5px solid #ffffff; outline-offset: 2px; border-radius: 50%;' : '';
  const opacity = isDisabled ? 'opacity: 0.45; filter: grayscale(100%);' : '';

  const symbol = isDrone
    ? `<svg width="32" height="32" viewBox="0 0 36 36" fill="none" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.75));">
        <ellipse cx="8" cy="10" rx="5.5" ry="2.4" stroke="#ffffff" stroke-width="1.6" fill="rgba(255,255,255,0.18)"/>
        <ellipse cx="28" cy="10" rx="5.5" ry="2.4" stroke="#ffffff" stroke-width="1.6" fill="rgba(255,255,255,0.18)"/>
        <ellipse cx="8" cy="26" rx="5.5" ry="2.4" stroke="#ffffff" stroke-width="1.6" fill="rgba(255,255,255,0.18)"/>
        <ellipse cx="28" cy="26" rx="5.5" ry="2.4" stroke="#ffffff" stroke-width="1.6" fill="rgba(255,255,255,0.18)"/>
        <path d="M9 11 L15 16 M27 11 L21 16 M9 25 L15 20 M27 25 L21 20" stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="13.5" y="14.5" width="9" height="7" rx="2.5" fill="#f8fafc" stroke="#334155" stroke-width="1"/>
        <circle cx="18" cy="18" r="1.6" fill="#3b82f6"/>
      </svg>`
    : `<svg width="32" height="32" viewBox="0 0 36 36" fill="none" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.75));">
        <rect x="4" y="10" width="18" height="13" rx="2" fill="#2563eb" stroke="#bfdbfe" stroke-width="1.4"/>
        <path d="M22 14 H28.5 L32 18.5 V23 H22 V14 Z" fill="#f8fafc" stroke="#93c5fd" stroke-width="1.2"/>
        <path d="M23.5 15.5 H27.8 L30.2 18.5 H23.5 V15.5 Z" fill="#1e3a8a"/>
        <circle cx="10.5" cy="24.5" r="3" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.6"/>
        <circle cx="26.5" cy="24.5" r="3" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.6"/>
        <rect x="7" y="13" width="12" height="2" rx="1" fill="#93c5fd" opacity="0.7"/>
      </svg>`;

  return L.divIcon({
    className: '',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `<div style="width:34px;height:34px;display:flex;align-items:center;justify-content:center;${ring}${opacity}">${symbol}</div>`,
  });
}

function makeDepotIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    html: `<div style="width:32px;height:32px;border-radius:50%;background:#1d4ed8;border:2px solid #93c5fd;box-shadow:0 2px 8px rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <path d="M3 10L12 4L21 10V20H3V10Z" fill="#ffffff" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>
        <rect x="7.5" y="12.5" width="9" height="7.5" rx="0.8" fill="#1d4ed8"/>
        <line x1="9" y1="15" x2="15" y2="15" stroke="#ffffff" stroke-width="1.3"/>
        <line x1="9" y1="17.5" x2="15" y2="17.5" stroke="#ffffff" stroke-width="1.3"/>
      </svg>
    </div>`,
  });
}

export const KathmanduCrisisMap: React.FC<KathmanduCrisisMapProps> = ({
  state,
  selectedSectorId,
  selectedUnitId,
  onSelectSector,
  onSelectUnit,
  showRoads,
  showThreats,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<{
    roads: L.LayerGroup;
    threats: L.LayerGroup;
    routes: L.LayerGroup;
    nodes: L.LayerGroup;
    units: L.LayerGroup;
  } | null>(null);
  const unitMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const unitAnimsRef = useRef<
    Map<
      string,
      {
        fromLat: number;
        fromLng: number;
        toLat: number;
        toLng: number;
        startTime: number;
        durationMs: number;
      }
    >
  >(new Map());
  const unitVisualKeyRef = useRef<Map<string, string>>(new Map());
  const routePolylinesRef = useRef<Map<string, L.Polyline>>(new Map());
  const lastUpdateAtRef = useRef<number>(performance.now());
  const rafRef = useRef<number | null>(null);

  // Initialize Leaflet map centered on Kathmandu Valley
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: KATHMANDU_CENTER,
      zoom: 12,
      zoomControl: false,
      attributionControl: false,
    });

    // OpenStreetMap tiles (no API key required) styled with dark-ops filter in index.css
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    layersRef.current = {
      roads: L.layerGroup().addTo(map),
      threats: L.layerGroup().addTo(map),
      routes: L.layerGroup().addTo(map),
      nodes: L.layerGroup().addTo(map),
      units: L.layerGroup().addTo(map),
    };

    mapRef.current = map;

    const tickAnimation = (now: number) => {
      unitAnimsRef.current.forEach((anim, unitId) => {
        const marker = unitMarkersRef.current.get(unitId);
        if (!marker) return;
        const t = Math.min(1, (now - anim.startTime) / anim.durationMs);
        const lat = anim.fromLat + (anim.toLat - anim.fromLat) * t;
        const lng = anim.fromLng + (anim.toLng - anim.fromLng) * t;
        marker.setLatLng([lat, lng]);

        const poly = routePolylinesRef.current.get(unitId);
        if (poly) {
          const latLngs = poly.getLatLngs() as L.LatLng[];
          if (latLngs.length > 0) {
            latLngs[0] = L.latLng(lat, lng);
            poly.setLatLngs(latLngs);
          }
        }
      });
      rafRef.current = window.requestAnimationFrame(tickAnimation);
    };
    rafRef.current = window.requestAnimationFrame(tickAnimation);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      unitMarkersRef.current.clear();
      unitAnimsRef.current.clear();
      unitVisualKeyRef.current.clear();
      routePolylinesRef.current.clear();
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, []);

  // Render tactical layers whenever state or toggles update
  useEffect(() => {
    const layers = layersRef.current;
    if (!layers || !state) return;

    layers.roads.clearLayers();
    layers.threats.clearLayers();
    layers.routes.clearLayers();
    layers.nodes.clearLayers();

    const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));

    // 1. Heavy-load rescue road corridors (using actual OSM road geometry)
    if (showRoads) {
      for (const edge of state.edges) {
        const u = nodeMap.get(edge.source);
        const v = nodeMap.get(edge.target);
        if (!u || !v) continue;

        const isBlocked = edge.blocked_by_collapse || edge.blocked_by_threat;
        const latLngs: [number, number][] =
          edge.geometry && edge.geometry.length >= 2
            ? edge.geometry.map((pt) => [pt[1], pt[0]])
            : [
                [u.y, u.x],
                [v.y, v.x],
              ];

        L.polyline(latLngs, {
          color: isBlocked ? '#ef4444' : '#38bdf8',
          weight: isBlocked ? 3.5 : 3,
          opacity: isBlocked ? 0.85 : 0.55,
          dashArray: isBlocked ? '6 6' : undefined,
        })
          .bindTooltip(
            `${u.label} ↔ ${v.label} (${edge.distance_km} km)${isBlocked ? ' [BLOCKED]' : ' [HEAVY-LOAD ROAD]'}`
          )
          .addTo(layers.roads);
      }
    }

    // 2. Threat perimeters (Red -> Orange -> Yellow -> Green -> Disappears)
    if (showThreats) {
      for (const threat of state.threats) {
        const { color, label } = threatSeverityColor(threat.severity);
        L.circle([threat.center_y, threat.center_x], {
          radius: threat.radius * 1000, // km -> meters
          color,
          weight: 2.5,
          fillColor: color,
          fillOpacity: 0.25,
          dashArray: '5 5',
        })
          .bindTooltip(
            `<span style="color:${color};font-weight:700">[THREAT ZONE]</span> <b>${threat.name}</b> (${threat.type})<br/>Severity: <b>${threat.severity.toFixed(
              1
            )}/5.0</b> — ${label}<br/>Radius: ${threat.radius} km`
          )
          .addTo(layers.threats);
      }
    }

    // 3. Active autonomous unit routes (synced with interpolated marker position)
    routePolylinesRef.current.clear();
    for (const unit of state.units) {
      if (unit.assigned_route.length > 0 && unit.status !== 'DISABLED') {
        const existingMarker = unitMarkersRef.current.get(unit.id);
        const startPos: [number, number] = existingMarker
          ? [existingMarker.getLatLng().lat, existingMarker.getLatLng().lng]
          : [unit.y, unit.x];
        const pts: [number, number][] = [
          startPos,
          ...unit.assigned_route.map((step): [number, number] => [step.y, step.x]),
        ];
        const poly = L.polyline(pts, {
          color: unit.type === 'DRONE' ? '#3b82f6' : '#fbbf24',
          weight: 2.5,
          opacity: 0.85,
          dashArray: unit.type === 'DRONE' ? '4 6' : undefined,
        }).addTo(layers.routes);
        routePolylinesRef.current.set(unit.id, poly);
      }
    }

    // 4. Supply Depots
    for (const depot of state.depots) {
      L.marker([depot.y, depot.x], { icon: makeDepotIcon() })
        .bindTooltip(
          `<span style="color:#22d3ee;font-weight:700">[SUPPLY DEPOT]</span> <b>${depot.name}</b><br/>Med: ${Math.round(depot.inventory.medical)} | Wat: ${Math.round(
            depot.inventory.water
          )} | Pow: ${Math.round(depot.inventory.power)}`
        )
        .addTo(layers.nodes);
    }

    // 5. Survivor Sectors
    for (const sec of state.sectors) {
      const color = sectorColor(sec);
      const statusLabel =
        sec.time_to_critical_min < 15
          ? 'CRITICAL'
          : sec.time_to_critical_min < 28
          ? 'WARNING'
          : 'STABLE';
      const isSelected = sec.id === selectedSectorId;
      const marker = L.circleMarker([sec.y, sec.x], {
        radius: isSelected ? 12 : 9,
        color: isSelected ? '#ffffff' : color,
        weight: isSelected ? 3 : 2,
        fillColor: color,
        fillOpacity: 0.78,
      });

      marker.on('click', () => onSelectSector(sec.id));
      marker
        .bindTooltip(
          `<span style="color:${color};font-weight:700">[SURVIVOR SECTOR — ${statusLabel}]</span> <b>${sec.name}</b><br/>Pop: ${sec.population} | Casualties: ${sec.critical_casualties}<br/>Time to Critical: <b>${sec.time_to_critical_min} min</b>`
        )
        .addTo(layers.nodes);
    }

    // 6. Autonomous Units (Drones & Heavy UGVs) — persistent markers with smooth interpolation
    const activeUnitIds = new Set(state.units.map((u) => u.id));
    unitMarkersRef.current.forEach((marker, id) => {
      if (!activeUnitIds.has(id)) {
        layers.units.removeLayer(marker);
        unitMarkersRef.current.delete(id);
        unitAnimsRef.current.delete(id);
        unitVisualKeyRef.current.delete(id);
      }
    });

    const now = performance.now();
    const measuredDt = now - lastUpdateAtRef.current;
    lastUpdateAtRef.current = now;
    const animDurationMs =
      measuredDt > 250 && measuredDt < 2000
        ? Math.min(1400, Math.max(950, Math.round(measuredDt * 1.06)))
        : 1060;

    for (const unit of state.units) {
      const isSelected = unit.id === selectedUnitId;
      const visualKey = `${unit.type}-${unit.status}-${isSelected}`;
      const tooltipHtml = `<span style="color:${unit.type === 'DRONE' ? '#00f0ff' : '#fbbf24'};font-weight:700">[${
        unit.type === 'DRONE' ? 'AERIAL DRONE' : 'HEAVY UGV TRUCK'
      }]</span> <b>${unit.name}</b><br/>Status: ${unit.status} | Bat: ${unit.battery_pct}%`;

      let marker = unitMarkersRef.current.get(unit.id);
      if (!marker) {
        marker = L.marker([unit.y, unit.x], {
          icon: makeUnitIcon(unit, isSelected),
        });
        marker.on('click', () => onSelectUnit(unit.id));
        marker.bindTooltip(tooltipHtml).addTo(layers.units);
        unitMarkersRef.current.set(unit.id, marker);
        unitVisualKeyRef.current.set(unit.id, visualKey);
        unitAnimsRef.current.set(unit.id, {
          fromLat: unit.y,
          fromLng: unit.x,
          toLat: unit.y,
          toLng: unit.x,
          startTime: now,
          durationMs: animDurationMs,
        });
      } else {
        if (unitVisualKeyRef.current.get(unit.id) !== visualKey) {
          marker.setIcon(makeUnitIcon(unit, isSelected));
          unitVisualKeyRef.current.set(unit.id, visualKey);
        }
        marker.setTooltipContent(tooltipHtml);

        const curPos = marker.getLatLng();
        const prevAnim = unitAnimsRef.current.get(unit.id);
        const targetChanged =
          !prevAnim ||
          Math.abs(prevAnim.toLat - unit.y) > 1e-7 ||
          Math.abs(prevAnim.toLng - unit.x) > 1e-7;

        if (targetChanged) {
          unitAnimsRef.current.set(unit.id, {
            fromLat: curPos.lat,
            fromLng: curPos.lng,
            toLat: unit.y,
            toLng: unit.x,
            startTime: now,
            durationMs: animDurationMs,
          });
        }
      }
    }
  }, [state, selectedSectorId, selectedUnitId, showRoads, showThreats, onSelectSector, onSelectUnit]);

  return <div ref={containerRef} className="absolute inset-0 w-full h-full z-0" />;
};
