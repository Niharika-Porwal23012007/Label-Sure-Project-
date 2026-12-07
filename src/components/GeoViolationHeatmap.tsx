import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin } from 'lucide-react';
import type { ViolationHotspot } from '../shared/types';

interface GeoViolationHeatmapProps {
  hotspots: ViolationHotspot[];
  selectedRegionKey: string | null;
  onSelectRegion: (regionKey: string | null) => void;
  onOpenInspection?: (analysisId: string) => void;
  onOpenComplaints?: () => void;
}

const INDIA_CENTER: [number, number] = [22.5937, 78.9629];

function getHotspotColors(hotspot: ViolationHotspot): {
  fill: string;
  stroke: string;
  pinBg: string;
  pinBorder: string;
  label: string;
} {
  if (hotspot.inspectionFails > 0 || hotspot.criticalCount > 0 || hotspot.intensityScore >= 55) {
    return {
      fill: '#dc2626',
      stroke: '#991b1b',
      pinBg: '#dc2626',
      pinBorder: '#7f1d1d',
      label: 'High Risk Hotspot',
    };
  }
  if (
    hotspot.complaintCount > 0 ||
    hotspot.inspectionUnverified > 0 ||
    hotspot.inspectionWarnings > 0
  ) {
    return {
      fill: '#d97706',
      stroke: '#92400e',
      pinBg: '#d97706',
      pinBorder: '#78350f',
      label: 'Watchlist Cluster',
    };
  }
  return {
    fill: '#16a34a',
    stroke: '#166534',
    pinBg: '#16a34a',
    pinBorder: '#14532d',
    label: 'Compliant Zone',
  };
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Deterministic screen-space radial de-overlapping so nearby city pins
 * (e.g. Jaipur/New Delhi or Mumbai/Pune) never overlap each other at pan-India zoom.
 */
function computeDeOverlappedPositions(
  map: L.Map,
  hotspots: ViolationHotspot[]
): Map<string, { displayLatLng: L.LatLng; offset: boolean }> {
  const result = new Map<string, { displayLatLng: L.LatLng; offset: boolean }>();
  const placedPoints: L.Point[] = [];
  const minSeparationPx = 46;

  // Higher-intensity hotspots keep exact coordinates first; nearby neighbors fan radially
  const sorted = [...hotspots].sort((a, b) => b.intensityScore - a.intensityScore);

  for (const hotspot of sorted) {
    const basePoint = map.latLngToLayerPoint([hotspot.lat, hotspot.lng]);
    let candidate = basePoint;
    let wasOffset = false;

    const collides = (pt: L.Point) =>
      placedPoints.some((p) => p.distanceTo(pt) < minSeparationPx);

    if (collides(candidate)) {
      wasOffset = true;
      outer: for (let ring = 1; ring <= 4; ring++) {
        const radius = minSeparationPx * ring * 0.95;
        const steps = 8 + ring * 4;
        for (let step = 0; step < steps; step++) {
          const angle = (step / steps) * Math.PI * 2 + ring * 0.4;
          const testPt = L.point(
            basePoint.x + Math.cos(angle) * radius,
            basePoint.y + Math.sin(angle) * radius
          );
          if (!collides(testPt)) {
            candidate = testPt;
            break outer;
          }
        }
      }
    }

    placedPoints.push(candidate);
    result.set(hotspot.regionKey, {
      displayLatLng: map.layerPointToLatLng(candidate),
      offset: wasOffset,
    });
  }

  return result;
}

function buildPopupElement(
  hotspot: ViolationHotspot,
  colors: ReturnType<typeof getHotspotColors>,
  onOpenInspection?: (analysisId: string) => void,
  onOpenComplaints?: () => void
): HTMLElement {
  const root = document.createElement('div');
  root.className = 'p-1 text-slate-900 space-y-2 text-xs min-w-[220px] max-w-[270px]';

  const header = document.createElement('div');
  const title = document.createElement('div');
  title.className = 'font-bold text-sm text-slate-900';
  title.textContent = `${hotspot.city}, ${hotspot.state}`;
  const sub = document.createElement('div');
  sub.className = 'text-[11px] text-slate-500';
  sub.textContent = `${colors.label} · Risk ${hotspot.intensityScore}/100`;
  header.append(title, sub);
  root.appendChild(header);

  const statsGrid = document.createElement('div');
  statsGrid.className =
    'grid grid-cols-3 gap-2 py-1.5 border-y border-slate-200 font-mono tabular-nums';

  const makeStat = (label: string, val: number, colorClass: string) => {
    const box = document.createElement('div');
    const lbl = document.createElement('div');
    lbl.className = 'text-[10px] text-slate-500';
    lbl.textContent = label;
    const num = document.createElement('div');
    num.className = `text-sm font-bold ${colorClass}`;
    num.textContent = String(val);
    box.append(lbl, num);
    return box;
  };
  statsGrid.append(
    makeStat('Fails', hotspot.inspectionFails, 'text-red-700'),
    makeStat('Tickets', hotspot.complaintCount, 'text-amber-700'),
    makeStat('Review', hotspot.inspectionUnverified, 'text-indigo-700')
  );
  root.appendChild(statsGrid);

  if (hotspot.topViolatedRules.length > 0) {
    const rulesBox = document.createElement('div');
    rulesBox.className = 'space-y-0.5';
    const heading = document.createElement('div');
    heading.className = 'text-[11px] font-semibold text-slate-700';
    heading.textContent = 'Flagged Rules';
    rulesBox.appendChild(heading);

    for (const r of hotspot.topViolatedRules.slice(0, 3)) {
      const line = document.createElement('div');
      line.className = 'text-[11px] text-slate-600 truncate';
      line.textContent = `${r.ruleId} · ${r.title} (${r.count})`;
      rulesBox.appendChild(line);
    }
    root.appendChild(rulesBox);
  }

  const actions = document.createElement('div');
  actions.className = 'flex items-center gap-2 pt-1';

  if (hotspot.linkedAnalysisIds[0] && onOpenInspection) {
    const reportBtn = document.createElement('button');
    reportBtn.type = 'button';
    reportBtn.className =
      'px-2.5 py-1 text-[11px] font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800 cursor-pointer';
    reportBtn.textContent = 'Open Report';
    reportBtn.addEventListener('click', () => onOpenInspection(hotspot.linkedAnalysisIds[0]));
    actions.appendChild(reportBtn);
  }

  if (hotspot.complaintCount > 0 && onOpenComplaints) {
    const cmpBtn = document.createElement('button');
    cmpBtn.type = 'button';
    cmpBtn.className =
      'px-2.5 py-1 text-[11px] font-semibold bg-slate-100 text-slate-800 rounded-md hover:bg-slate-200 cursor-pointer';
    cmpBtn.textContent = 'Complaints';
    cmpBtn.addEventListener('click', () => onOpenComplaints());
    actions.appendChild(cmpBtn);
  }

  if (actions.childElementCount > 0) {
    root.appendChild(actions);
  }

  return root;
}

export function GeoViolationHeatmap({
  hotspots,
  selectedRegionKey,
  onSelectRegion,
  onOpenInspection,
  onOpenComplaints,
}: GeoViolationHeatmapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const markersByRegionRef = useRef<Map<string, L.Marker>>(new Map());
  const [zoomTick, setZoomTick] = useState(0);

  // Initialize Leaflet + OpenStreetMap instance once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: INDIA_CENTER,
      zoom: 5,
      minZoom: 4,
      maxZoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    const handleZoom = () => setZoomTick((z) => z + 1);
    map.on('zoomend', handleZoom);

    return () => {
      map.off('zoomend', handleZoom);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      markersByRegionRef.current.clear();
    };
  }, []);

  // Re-render hotspot heat circles, leader lines, and de-overlapped markers
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markersByRegionRef.current.clear();

    const positions = computeDeOverlappedPositions(map, hotspots);

    for (const hotspot of hotspots) {
      const colors = getHotspotColors(hotspot);
      const isSelected = hotspot.regionKey === selectedRegionKey;
      const coreRadiusMeters = 38000 + hotspot.intensityScore * 1450;
      const outerRadiusMeters = coreRadiusMeters * 1.7;
      const fillOpacity = Math.min(0.38, 0.16 + (hotspot.intensityScore / 100) * 0.22);

      // True geospatial heat zones
      L.circle([hotspot.lat, hotspot.lng], {
        radius: outerRadiusMeters,
        stroke: false,
        fillColor: colors.fill,
        fillOpacity: fillOpacity * 0.45,
        interactive: false,
      }).addTo(group);

      const coreCircle = L.circle([hotspot.lat, hotspot.lng], {
        radius: coreRadiusMeters,
        color: colors.stroke,
        opacity: isSelected ? 0.9 : 0.45,
        weight: isSelected ? 2 : 1,
        fillColor: colors.fill,
        fillOpacity,
      }).addTo(group);

      coreCircle.on('click', () => {
        onSelectRegion(isSelected ? null : hotspot.regionKey);
      });

      const placement = positions.get(hotspot.regionKey);
      const displayLatLng = placement?.displayLatLng ?? L.latLng(hotspot.lat, hotspot.lng);

      if (placement?.offset) {
        L.polyline([[hotspot.lat, hotspot.lng], displayLatLng], {
          color: colors.stroke,
          weight: 1.5,
          dashArray: '4 4',
          opacity: 0.75,
          interactive: false,
        }).addTo(group);
      }

      const cityEscaped = escapeHtmlText(hotspot.city);
      const badgeSize = isSelected ? 34 : 28;
      const ringStyle = isSelected ? 'box-shadow:0 0 0 3px rgba(37,99,235,0.65);' : '';

      const icon = L.divIcon({
        className: 'labelsure-leaflet-pin',
        iconSize: [110, 48],
        iconAnchor: [55, 18],
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;pointer-events:auto;">
            <span style="display:inline-flex;align-items:center;justify-content:center;width:${badgeSize}px;height:${badgeSize}px;border-radius:9999px;background:${colors.pinBg};border:2px solid #ffffff;color:#ffffff;font-family:ui-monospace,monospace;font-size:12px;font-weight:700;${ringStyle}box-shadow:0 2px 6px rgba(15,23,42,0.35);">
              ${hotspot.totalIncidents}
            </span>
            <span style="margin-top:2px;padding:1px 6px;border-radius:4px;background:rgba(255,255,255,0.95);border:1px solid #cbd5e1;color:#0f172a;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 1px 2px rgba(15,23,42,0.12);">
              ${cityEscaped}
            </span>
          </div>
        `,
      });

      const marker = L.marker(displayLatLng, { icon }).addTo(group);
      marker.bindPopup(
        () => buildPopupElement(hotspot, colors, onOpenInspection, onOpenComplaints),
        { maxWidth: 290 }
      );
      marker.on('click', () => {
        onSelectRegion(hotspot.regionKey);
      });

      markersByRegionRef.current.set(hotspot.regionKey, marker);
      if (isSelected) {
        marker.openPopup();
      }
    }
  }, [hotspots, selectedRegionKey, zoomTick, onSelectRegion, onOpenInspection, onOpenComplaints]);

  // Smooth pan when selected hotspot changes from sidebar leaderboard
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedRegionKey) return;
    const hotspot = hotspots.find((h) => h.regionKey === selectedRegionKey);
    if (!hotspot) return;
    const targetZoom = Math.max(map.getZoom(), 6);
    map.setView([hotspot.lat, hotspot.lng], targetZoom, { animate: true });
    const marker = markersByRegionRef.current.get(selectedRegionKey);
    if (marker) {
      marker.openPopup();
    }
  }, [selectedRegionKey, hotspots]);

  return (
    <div className="space-y-3" data-testid="leaflet-geo-heatmap">
      <div className="relative h-[460px] w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 z-0">
        <div
          ref={containerRef}
          className="h-full w-full dark:[&_.leaflet-tile-pane]:brightness-90 dark:[&_.leaflet-tile-pane]:contrast-105"
          aria-label="OpenStreetMap India Geo-Violation Heatmap"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600 dark:text-slate-300 px-0.5">
        <div className="flex flex-wrap items-center gap-5">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-red-600 dark:text-red-400" />
            <span>High Risk</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>Complaints / Review</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Compliant</span>
          </span>
        </div>
        <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
          OpenStreetMap · {hotspots.length} cluster{hotspots.length === 1 ? '' : 's'}
        </span>
      </div>
    </div>
  );
}
