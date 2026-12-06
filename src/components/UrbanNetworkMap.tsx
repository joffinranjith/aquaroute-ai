import { useMemo, useState } from 'react';
import { Crosshair, Map as MapIcon, Minus, Plus, RotateCcw } from 'lucide-react';
import type { CityNetwork, CityNode, RoadSegment } from '../engine/citiesData';
import type { SegmentHazard, VehicleProfile } from '../engine/hydroRiskEngine';
import type { RouteComparison } from '../engine/safeRouter';
import { hazardColor, tierStyle } from './uiConstants';

interface UrbanNetworkMapProps {
  network: CityNetwork;
  hazards: Map<string, SegmentHazard>;
  routes: RouteComparison | null;
  vehicle: VehicleProfile;
  effectiveRainfallMmHr: number;
}

const MAP_WIDTH = 1000;
const MAP_HEIGHT = 620;
const MAP_PADDING = 55;

interface HoverSelection {
  kind: 'segment' | 'node';
  segment?: RoadSegment;
  node?: CityNode;
  hazard?: SegmentHazard;
}

interface Projection {
  project: (lat: number, lon: number) => { x: number; y: number };
}

function useProjection(network: CityNetwork): Projection {
  return useMemo(() => {
    const lats = network.nodes.map((n) => n.lat);
    const lons = network.nodes.map((n) => n.lon);
    const latMin = Math.min(...lats);
    const latMax = Math.max(...lats);
    const lonMin = Math.min(...lons);
    const lonMax = Math.max(...lons);
    const latSpan = Math.max(latMax - latMin, 0.0005);
    const lonSpan = Math.max(lonMax - lonMin, 0.0005);
    return {
      project: (lat: number, lon: number) => ({
        x: MAP_PADDING + ((lon - lonMin) / lonSpan) * (MAP_WIDTH - 2 * MAP_PADDING),
        y: MAP_HEIGHT - (MAP_PADDING + ((lat - latMin) / latSpan) * (MAP_HEIGHT - 2 * MAP_PADDING)),
      }),
    };
  }, [network]);
}

function projectPoint(projection: Projection, network: CityNetwork, nodeId: string): { x: number; y: number } {
  const node = network.nodes.find((n) => n.id === nodeId);
  if (!node) return { x: 0, y: 0 };
  return projection.project(node.lat, node.lon);
}

export default function UrbanNetworkMap({
  network,
  hazards,
  routes,
  vehicle,
  effectiveRainfallMmHr,
}: UrbanNetworkMapProps) {
  const projection = useProjection(network);
  const [zoom, setZoom] = useState(1);
  const [hovered, setHovered] = useState<HoverSelection | null>(null);
  const [pinned, setPinned] = useState<HoverSelection | null>(null);

  const displayed = pinned ?? hovered;

  const viewBox = useMemo(() => {
    const vw = MAP_WIDTH / zoom;
    const vh = MAP_HEIGHT / zoom;
    return `${(MAP_WIDTH - vw) / 2} ${(MAP_HEIGHT - vh) / 2} ${vw} ${vh}`;
  }, [zoom]);

  const fastestPath = useMemo(() => {
    if (!routes || routes.fastestRoute.nodeIds.length < 2) return '';
    return routes.fastestRoute.nodeIds
      .map((id) => {
        const p = projectPoint(projection, network, id);
        return `${p.x},${p.y}`;
      })
      .join(' ');
  }, [routes, projection, network]);

  const safePath = useMemo(() => {
    if (!routes || routes.safeRoute.nodeIds.length < 2) return '';
    return routes.safeRoute.nodeIds
      .map((id) => {
        const p = projectPoint(projection, network, id);
        return `${p.x},${p.y}`;
      })
      .join(' ');
  }, [routes, projection, network]);

  const impassableMarkers = useMemo(() => {
    if (!routes) return [];
    const markers: Array<{ x: number; y: number; key: string }> = [];
    for (const seg of routes.fastestRoute.segments.filter((s) => s.isImpassable)) {
      const p1 = projectPoint(projection, network, seg.fromNodeId);
      const p2 = projectPoint(projection, network, seg.toNodeId);
      markers.push({ x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2, key: seg.segmentId });
    }
    return markers;
  }, [routes, projection, network]);

  const infoPanel = displayed;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-command-border bg-command-900/80" aria-label="Urban network map">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-command-border px-4 py-2.5">
        <div className="flex items-center gap-2">
          <MapIcon className="h-4 w-4 text-signal-cyan" aria-hidden="true" />
          <h2 className="text-sm font-bold tracking-tight text-slate-100">
            {network.name} Hydro-Mobility Network
          </h2>
          <span className="rounded-full border border-command-border bg-command-800 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
            {effectiveRainfallMmHr.toFixed(0)} mm/hr live stress
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(2.5, Math.round((z + 0.25) * 100) / 100))}
            className="rounded-lg border border-command-border bg-command-800 p-1.5 text-slate-300 transition hover:border-signal-cyan/50 hover:text-signal-cyan"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(1, Math.round((z - 0.25) * 100) / 100))}
            className="rounded-lg border border-command-border bg-command-800 p-1.5 text-slate-300 transition hover:border-signal-cyan/50 hover:text-signal-cyan"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Reset view"
            onClick={() => {
              setZoom(1);
              setPinned(null);
            }}
            className="rounded-lg border border-command-border bg-command-800 p-1.5 text-slate-300 transition hover:border-signal-cyan/50 hover:text-signal-cyan"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={viewBox}
          className="block h-auto w-full select-none"
          style={{ maxHeight: 620 }}
          role="img"
          aria-label={`${network.name} road network hazard map`}
        >
          <defs>
            <marker id="arrow-emerald" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#10B981" />
            </marker>
            <marker id="arrow-amber" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#F59E0B" />
            </marker>
            <radialGradient id="waterbody-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#06B6D4" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} fill="#0B111D" />

          {/* Waterbody / drainage context halos around causeways */}
          {network.segments
            .filter((s) => s.roadType === 'CAUSEWAY')
            .map((segment) => {
              const p1 = projectPoint(projection, network, segment.from);
              const p2 = projectPoint(projection, network, segment.to);
              const cx = (p1.x + p2.x) / 2;
              const cy = (p1.y + p2.y) / 2;
              return (
                <circle
                  key={`wb-${segment.id}`}
                  cx={cx}
                  cy={cy}
                  r={70}
                  fill="url(#waterbody-glow)"
                  aria-hidden="true"
                />
              );
            })}

          {/* Road segments */}
          {network.segments.map((segment) => {
            const hazard = hazards.get(segment.id);
            const p1 = projectPoint(projection, network, segment.from);
            const p2 = projectPoint(projection, network, segment.to);
            const color = hazard ? hazardColor(hazard.hazardScore) : '#334155';
            const width = segment.roadType === 'FLYOVER' ? 4.5 : 5.5;
            const isHovered = hovered?.kind === 'segment' && hovered.segment?.id === segment.id;
            const isPinned = pinned?.kind === 'segment' && pinned.segment?.id === segment.id;
            return (
              <g key={segment.id}>
                {(segment.roadType === 'SUBWAY_UNDERPASS' || segment.roadType === 'CAUSEWAY') && (
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={segment.roadType === 'CAUSEWAY' ? '#164E63' : '#3F2D1A'}
                    strokeWidth={width + 5}
                    strokeLinecap="round"
                    opacity={0.5}
                  />
                )}
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={color}
                  strokeWidth={isHovered || isPinned ? width + 2.5 : width}
                  strokeLinecap="round"
                  opacity={0.92}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setHovered({ kind: 'segment', segment, hazard })}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() =>
                    setPinned((prev) =>
                      prev?.kind === 'segment' && prev.segment?.id === segment.id
                        ? null
                        : { kind: 'segment', segment, hazard }
                    )
                  }
                />
              </g>
            );
          })}

          {/* Standard Fastest Route — dashed amber/crimson */}
          {fastestPath && (
            <polyline
              points={fastestPath}
              fill="none"
              stroke="#F59E0B"
              strokeWidth={4}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray="12 9"
              opacity={0.95}
              markerMid="url(#arrow-amber)"
              className="route-flow-fast pointer-events-none"
            />
          )}

          {/* AquaRoute Safe Corridor — glowing emerald */}
          {safePath && (
            <polyline
              points={safePath}
              fill="none"
              stroke="#10B981"
              strokeWidth={6}
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity={0.95}
              markerMid="url(#arrow-emerald)"
              className="route-flow glow-emerald pointer-events-none"
            />
          )}

          {/* Pulsing warning badges on flooded / impassable fastest-route segments */}
          {impassableMarkers.map((m) => (
            <g key={`warn-${m.key}`} className="pointer-events-none">
              <circle cx={m.x} cy={m.y} r={9} fill="#EF4444" opacity={0.35} className="pulse-ring" />
              <circle cx={m.x} cy={m.y} r={6.5} fill="#EF4444" stroke="#FEE2E2" strokeWidth={1.6} />
              <text x={m.x} y={m.y + 3} textAnchor="middle" fontSize={8} fontWeight="bold" fill="#FFF">
                !
              </text>
            </g>
          ))}

          {/* Nodes */}
          {network.nodes.map((node) => {
            const p = projection.project(node.lat, node.lon);
            const floodProne = node.floodProneNodeScore >= 0.8;
            const isHovered = hovered?.kind === 'node' && hovered.node?.id === node.id;
            const routeHighlight =
              (routes?.fastestRoute.nodeIds.includes(node.id) || routes?.safeRoute.nodeIds.includes(node.id)) ?? false;
            return (
              <g
                key={node.id}
                className="cursor-pointer"
                onMouseEnter={() => setHovered({ kind: 'node', node })}
                onMouseLeave={() => setHovered(null)}
                onClick={() =>
                  setPinned((prev) => (prev?.kind === 'node' && prev.node?.id === node.id ? null : { kind: 'node', node }))
                }
              >
                {floodProne && (
                  <circle cx={p.x} cy={p.y} r={10} fill="#F59E0B" opacity={0.25} className="pulse-ring" />
                )}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHovered ? 8 : 6.5}
                  fill={floodProne ? '#F59E0B' : routeHighlight ? '#06B6D4' : '#1C2940'}
                  stroke={floodProne ? '#FDE68A' : routeHighlight ? '#67E8F9' : '#475569'}
                  strokeWidth={2}
                  className="transition-all duration-150"
                />
                <text
                  x={p.x}
                  y={p.y - 11}
                  textAnchor="middle"
                  fontSize={9.5}
                  fill="#94A3B8"
                  fontWeight={600}
                  className="pointer-events-none"
                >
                  {node.name.length > 26 ? `${node.name.slice(0, 24)}…` : node.name}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Legend */}
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl border border-command-border bg-command-950/90 p-2.5 text-[10px] leading-relaxed text-slate-300 backdrop-blur">
          <p className="mb-1 font-bold uppercase tracking-wider text-slate-400">Legend</p>
          <div className="flex items-center gap-2">
            <span className="inline-block h-1 w-6 rounded bg-signal-emerald" /> AquaRoute Safe Corridor
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-1 w-6 rounded bg-signal-amber" /> Standard Fastest Route
          </div>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
            {(['LOW', 'MODERATE', 'HIGH', 'CRITICAL'] as const).map((tier) => (
              <span key={tier} className="flex items-center gap-1">
                <span className="inline-block h-1.5 w-3 rounded" style={{ backgroundColor: tierStyle(tier).hex }} />
                {tier}
              </span>
            ))}
          </div>
          <div className="mt-1 flex items-center gap-1 text-slate-400">
            <span className="inline-block h-2 w-2 rounded-full bg-signal-amber" /> Flood-prone node (elev. risk ≥ 0.8)
          </div>
        </div>

        {/* Hover / click inspection panel */}
        {infoPanel && (
          <div className="fade-up absolute right-3 top-3 w-64 rounded-xl border border-command-border bg-command-950/95 p-3 text-xs shadow-2xl backdrop-blur">
            <div className="mb-1.5 flex items-center justify-between">
              <p className="font-bold text-slate-100">
                {infoPanel.kind === 'segment' ? infoPanel.segment?.name : infoPanel.node?.name}
              </p>
              <Crosshair className="h-3.5 w-3.5 text-signal-cyan" aria-hidden="true" />
            </div>
            {infoPanel.kind === 'segment' && infoPanel.hazard && infoPanel.segment ? (
              <dl className="space-y-1 text-slate-300">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Est. water depth</dt>
                  <dd className="font-semibold text-slate-100">{infoPanel.hazard.waterDepthCm.toFixed(1)} cm</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Hazard score</dt>
                  <dd className={`font-semibold ${tierStyle(infoPanel.hazard.riskTier).textClass}`}>
                    {infoPanel.hazard.hazardScore.toFixed(1)} / 100
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Risk tier</dt>
                  <dd className="font-semibold">{infoPanel.hazard.riskTier}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Traffic index</dt>
                  <dd className="font-semibold text-slate-100">{infoPanel.segment.baseTrafficIndex.toFixed(2)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Elev. vulnerability</dt>
                  <dd className="font-semibold text-slate-100">{infoPanel.segment.underpassVulnerability.toFixed(2)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Drainage</dt>
                  <dd className="font-semibold text-slate-100">{infoPanel.segment.drainageCapacity}</dd>
                </div>
                {infoPanel.hazard.isImpassableForVehicle && (
                  <p className="mt-1 rounded-md border border-red-500/40 bg-red-500/10 px-2 py-1 text-[10px] font-bold text-red-300">
                    IMPASSABLE for {vehicle.label} (wading limit {vehicle.maxSafeWadingCm} cm)
                  </p>
                )}
                <p className="pt-1 text-[10px] text-slate-500">Click again to unpin · click elsewhere to inspect</p>
              </dl>
            ) : infoPanel.node ? (
              <dl className="space-y-1 text-slate-300">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Elevation</dt>
                  <dd className="font-semibold text-slate-100">{infoPanel.node.elevationM} m ASL</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Flood-prone score</dt>
                  <dd className="font-semibold text-slate-100">{infoPanel.node.floodProneNodeScore.toFixed(2)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Coordinates</dt>
                  <dd className="font-semibold text-slate-100">
                    {infoPanel.node.lat.toFixed(4)}, {infoPanel.node.lon.toFixed(4)}
                  </dd>
                </div>
                <p className="pt-1 text-[10px] text-slate-500">Click again to unpin</p>
              </dl>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
