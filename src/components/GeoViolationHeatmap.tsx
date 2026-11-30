import { useEffect, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  Circle,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import { MapPin } from 'lucide-react';
import type { ViolationHotspot } from '../shared/types';

interface GeoViolationHeatmapProps {
  apiKey: string;
  hotspots: ViolationHotspot[];
  selectedRegionKey: string | null;
  onSelectRegion: (regionKey: string | null) => void;
  onOpenInspection?: (analysisId: string) => void;
  onOpenComplaints?: () => void;
}

const INDIA_CENTER = { lat: 22.5937, lng: 78.9629 };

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
  if (hotspot.complaintCount > 0 || hotspot.inspectionUnverified > 0 || hotspot.inspectionWarnings > 0) {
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

function MapCameraSync({ selectedHotspot }: { selectedHotspot: ViolationHotspot | null }) {
  const map = useMap();

  useEffect(() => {
    if (!map || !selectedHotspot) return;
    map.panTo({ lat: selectedHotspot.lat, lng: selectedHotspot.lng });
    const currentZoom = map.getZoom() ?? 5;
    if (currentZoom < 7) {
      map.setZoom(7);
    }
  }, [map, selectedHotspot]);

  return null;
}

function HotspotMarkerAndHeat({
  hotspot,
  isSelected,
  onSelect,
  onClearSelection,
  onOpenInspection,
  onOpenComplaints,
}: {
  hotspot: ViolationHotspot;
  isSelected: boolean;
  onSelect: () => void;
  onClearSelection: () => void;
  onOpenInspection?: (analysisId: string) => void;
  onOpenComplaints?: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const colors = getHotspotColors(hotspot);

  // Outer heat diffusion ring + core ring to form a clean 2D geospatial heat zone (no WebGL required)
  const coreRadiusMeters = 45000 + hotspot.intensityScore * 1600;
  const outerRadiusMeters = coreRadiusMeters * 1.75;
  const fillOpacity = Math.min(0.36, 0.14 + (hotspot.intensityScore / 100) * 0.22);

  return (
    <>
      <Circle
        center={{ lat: hotspot.lat, lng: hotspot.lng }}
        radius={outerRadiusMeters}
        strokeWeight={0}
        fillColor={colors.fill}
        fillOpacity={fillOpacity * 0.45}
        clickable={false}
      />
      <Circle
        center={{ lat: hotspot.lat, lng: hotspot.lng }}
        radius={coreRadiusMeters}
        strokeColor={colors.stroke}
        strokeOpacity={isSelected ? 0.9 : 0.45}
        strokeWeight={isSelected ? 2 : 1}
        fillColor={colors.fill}
        fillOpacity={fillOpacity}
        onClick={onSelect}
      />
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: hotspot.lat, lng: hotspot.lng }}
        title={`${hotspot.city}, ${hotspot.state} — ${hotspot.totalIncidents} incident(s)`}
        onClick={onSelect}
      >
        <Pin
          background={colors.pinBg}
          borderColor={colors.pinBorder}
          glyphColor="#ffffff"
          glyphText={String(hotspot.totalIncidents)}
          scale={isSelected ? 1.2 : 1.0}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={320}
          onCloseClick={onClearSelection}
        >
          <div className="p-1.5 text-slate-900 space-y-2.5 text-sm">
            <div>
              <div className="font-semibold text-base text-slate-900">
                {hotspot.city}, {hotspot.state}
              </div>
              <div className="text-xs text-slate-500">
                {colors.label} · Risk {hotspot.intensityScore}/100
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-200 text-xs font-mono tabular-nums">
              <div>
                <div className="text-slate-500">Fails</div>
                <div className="text-sm font-bold text-red-700">{hotspot.inspectionFails}</div>
              </div>
              <div>
                <div className="text-slate-500">Complaints</div>
                <div className="text-sm font-bold text-amber-700">{hotspot.complaintCount}</div>
              </div>
              <div>
                <div className="text-slate-500">Review</div>
                <div className="text-sm font-bold text-indigo-700">{hotspot.inspectionUnverified}</div>
              </div>
            </div>

            {hotspot.topViolatedRules.length > 0 && (
              <div className="space-y-1">
                <div className="text-xs font-semibold text-slate-700">Flagged Rules</div>
                {hotspot.topViolatedRules.map((r) => (
                  <div key={r.ruleId} className="text-xs text-slate-600 truncate">
                    <span className="font-mono font-semibold text-slate-800">{r.ruleId}</span> · {r.title} ({r.count})
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              {hotspot.linkedAnalysisIds[0] && onOpenInspection && (
                <button
                  type="button"
                  onClick={() => onOpenInspection(hotspot.linkedAnalysisIds[0])}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800"
                >
                  Open Report
                </button>
              )}
              {hotspot.complaintCount > 0 && onOpenComplaints && (
                <button
                  type="button"
                  onClick={onOpenComplaints}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-800 rounded-md hover:bg-slate-200"
                >
                  Complaints
                </button>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function FallbackGeoGridMap({
  hotspots,
  selectedHotspot,
  onSelectRegion,
  statusMessage,
}: {
  hotspots: ViolationHotspot[];
  selectedHotspot: ViolationHotspot | null;
  onSelectRegion: (regionKey: string | null) => void;
  statusMessage?: string;
}) {
  // Approximate bounding box of India: lat 7..36, lng 68..96
  const project = (lat: number, lng: number) => {
    const x = ((lng - 67.5) / (97.5 - 67.5)) * 100;
    const y = ((36.5 - lat) / (36.5 - 7.0)) * 100;
    return {
      x: Math.max(6, Math.min(94, x)),
      y: Math.max(8, Math.min(92, y)),
    };
  };

  return (
    <div className="relative h-[460px] w-full bg-gradient-to-br from-slate-100 via-blue-50/50 to-indigo-50/40 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/30 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
      <div
        className="absolute inset-0 opacity-35 dark:opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />
      <div className="absolute top-3 left-3 z-10 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 shadow-xs">
        {statusMessage || 'India Geo-Violation Grid'}
      </div>

      {hotspots.map((hotspot) => {
        const pos = project(hotspot.lat, hotspot.lng);
        const colors = getHotspotColors(hotspot);
        const isSelected = selectedHotspot?.regionKey === hotspot.regionKey;
        const sizePx = 28 + Math.round((hotspot.intensityScore / 100) * 34);

        return (
          <button
            key={hotspot.regionKey}
            type="button"
            onClick={() => onSelectRegion(isSelected ? null : hotspot.regionKey)}
            style={{
              left: `${pos.x}%`,
              top: `${pos.y}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className="absolute group focus:outline-none"
            aria-label={`${hotspot.city}, ${hotspot.state}: ${hotspot.totalIncidents} incidents`}
          >
            <span
              style={{
                width: `${sizePx * 1.9}px`,
                height: `${sizePx * 1.9}px`,
                backgroundColor: colors.fill,
                opacity: 0.22,
              }}
              className="absolute inset-0 m-auto rounded-full pointer-events-none"
            />
            <span
              style={{ backgroundColor: colors.pinBg }}
              className={`relative z-10 inline-flex items-center justify-center w-8 h-8 rounded-full text-xs font-mono font-bold text-white border-2 border-white dark:border-slate-900 shadow-xs transition-transform ${
                isSelected ? 'scale-125 ring-2 ring-blue-600' : 'group-hover:scale-110'
              }`}
            >
              {hotspot.totalIncidents}
            </span>
            <span className="mt-1 block px-2 py-0.5 rounded-xs bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap shadow-xs">
              {hotspot.city}
            </span>
          </button>
        );
      })}

      {selectedHotspot && (
        <div className="absolute bottom-3 right-3 z-20 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 shadow-md text-sm space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              {selectedHotspot.city}, {selectedHotspot.state}
            </div>
            <button
              type="button"
              onClick={() => onSelectRegion(null)}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              Close
            </button>
          </div>
          <div className="text-xs text-slate-700 dark:text-slate-300 font-mono tabular-nums">
            {selectedHotspot.inspectionFails} fails · {selectedHotspot.complaintCount} complaints · Risk {selectedHotspot.intensityScore}/100
          </div>
        </div>
      )}
    </div>
  );
}

function GoogleMapInner({
  hotspots,
  selectedRegionKey,
  onSelectRegion,
  onOpenInspection,
  onOpenComplaints,
}: Omit<GeoViolationHeatmapProps, 'apiKey'>) {
  const status = useApiLoadingStatus();
  const [mapAuthError, setMapAuthError] = useState(false);

  useEffect(() => {
    const handler = () => setMapAuthError(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const selectedHotspot =
    hotspots.find((h) => h.regionKey === selectedRegionKey) ?? null;

  if (
    mapAuthError ||
    status === APILoadingStatus.FAILED ||
    status === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <FallbackGeoGridMap
        hotspots={hotspots}
        selectedHotspot={selectedHotspot}
        onSelectRegion={onSelectRegion}
        statusMessage="India Geo-Violation Grid"
      />
    );
  }

  return (
    <div className="relative h-[460px] w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={INDIA_CENTER}
        defaultZoom={5}
        gestureHandling="greedy"
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={true}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <MapCameraSync selectedHotspot={selectedHotspot} />
        {hotspots.map((hotspot) => (
          <HotspotMarkerAndHeat
            key={hotspot.regionKey}
            hotspot={hotspot}
            isSelected={hotspot.regionKey === selectedRegionKey}
            onSelect={() =>
              onSelectRegion(
                hotspot.regionKey === selectedRegionKey ? null : hotspot.regionKey
              )
            }
            onClearSelection={() => onSelectRegion(null)}
            onOpenInspection={onOpenInspection}
            onOpenComplaints={onOpenComplaints}
          />
        ))}
      </GoogleMap>
    </div>
  );
}

export function GeoViolationHeatmap(props: GeoViolationHeatmapProps) {
  const { apiKey, hotspots, selectedRegionKey, onSelectRegion } = props;
  const selectedHotspot =
    hotspots.find((h) => h.regionKey === selectedRegionKey) ?? null;

  if (!apiKey) {
    return (
      <FallbackGeoGridMap
        hotspots={hotspots}
        selectedHotspot={selectedHotspot}
        onSelectRegion={onSelectRegion}
        statusMessage="India Geo-Violation Grid"
      />
    );
  }

  return (
    <div className="space-y-3">
      <APIProvider apiKey={apiKey} language="en" region="IN" libraries={['marker']}>
        <GoogleMapInner {...props} />
      </APIProvider>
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
        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
          {hotspots.length} cluster{hotspots.length === 1 ? '' : 's'}
        </span>
      </div>
    </div>
  );
}
