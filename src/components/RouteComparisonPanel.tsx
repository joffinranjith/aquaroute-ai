import { useMemo, useState } from 'react';
import { ArrowRight, Navigation, Route as RouteIcon, ShieldCheck, Timer } from 'lucide-react';
import type { CityNetwork } from '../engine/citiesData';
import { VEHICLE_ORDER, VEHICLE_PROFILES, type VehicleProfileId } from '../engine/hydroRiskEngine';
import type { RouteComparison, RouteTelemetry } from '../engine/safeRouter';
import { tierStyle } from './uiConstants';
import { CARD_CLASS } from './uiConstants';

interface RouteComparisonPanelProps {
  network: CityNetwork;
  routes: RouteComparison | null;
  originId: string;
  destinationId: string;
  vehicleId: VehicleProfileId;
  onOriginChange: (nodeId: string) => void;
  onDestinationChange: (nodeId: string) => void;
  onVehicleChange: (vehicleId: VehicleProfileId) => void;
}

interface RouteCardProps {
  route: RouteTelemetry;
  accent: 'amber' | 'emerald';
  wadingLimitCm: number;
  wadingLimitLabel: string;
}

function MetricRow({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex items-center justify-between border-b border-command-border/60 py-1.5 last:border-b-0">
      <span className="text-[11px] font-medium text-slate-500">{label}</span>
      <span className={`text-sm font-bold ${valueClass ?? 'text-slate-100'}`}>{value}</span>
    </div>
  );
}

function DepthBar({ depthCm, limitCm, limitLabel }: { depthCm: number; limitCm: number; limitLabel: string }) {
  const pct = Math.min(100, (depthCm / limitCm) * 100);
  const breached = depthCm > limitCm;
  return (
    <div className="mt-1">
      <div className="flex items-center justify-between text-[10px] text-slate-500">
        <span>Depth vs wading limit ({limitLabel})</span>
        <span className={breached ? 'font-bold text-red-300' : 'text-slate-400'}>
          {depthCm.toFixed(1)} / {limitCm} cm {breached ? '— BREACHED' : ''}
        </span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-command-700">
        <div
          className={`h-full rounded-full transition-all duration-500 ${breached ? 'bg-signal-crimson' : 'bg-signal-emerald'}`}
          style={{ width: `${Math.max(pct, 2)}%` }}
        />
      </div>
    </div>
  );
}

function RouteCard({ route, accent, wadingLimitCm, wadingLimitLabel }: RouteCardProps) {
  const accentClasses =
    accent === 'emerald'
      ? 'border-emerald-500/40 shadow-[0_0_24px_rgba(16,185,129,0.08)]'
      : 'border-amber-500/40';
  const titleClass = accent === 'emerald' ? 'text-signal-emerald' : 'text-signal-amber';
  const empty = route.segments.length === 0;

  return (
    <div className={`${CARD_CLASS} border ${accentClasses} flex flex-col p-4 transition-all duration-300`}>
      <div className="mb-2 flex items-center justify-between">
        <h3 className={`flex items-center gap-2 text-sm font-bold ${titleClass}`}>
          {accent === 'emerald' ? (
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Navigation className="h-4 w-4" aria-hidden="true" />
          )}
          {route.label}
        </h3>
        {route.impassableSegmentCount > 0 && (
          <span className="rounded-full border border-red-500/50 bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-300">
            {route.impassableSegmentCount} IMPASSABLE
          </span>
        )}
        {accent === 'emerald' && route.segments.length > 0 && route.impassableSegmentCount === 0 && (
          <span className="rounded-full border border-emerald-500/50 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
            WADING-SAFE
          </span>
        )}
      </div>

      {empty ? (
        <p className="py-6 text-center text-xs text-slate-500">No reachable corridor for this vehicle profile.</p>
      ) : (
        <>
          <MetricRow label="ETA" value={`${route.etaMinutes.toFixed(1)} min`} />
          <MetricRow label="Distance" value={`${route.totalDistanceKm.toFixed(2)} km`} />
          <MetricRow
            label="Peak Hazard Score"
            value={`${route.peakHazardScore.toFixed(1)} / 100`}
            valueClass={tierStyle(route.peakHazardScore >= 75 ? 'CRITICAL' : route.peakHazardScore >= 50 ? 'HIGH' : route.peakHazardScore >= 25 ? 'MODERATE' : 'LOW').textClass}
          />
          <MetricRow
            label="Average Hazard Score"
            value={`${route.avgHazardScore.toFixed(1)} / 100`}
            valueClass={tierStyle(route.avgHazardScore >= 75 ? 'CRITICAL' : route.avgHazardScore >= 50 ? 'HIGH' : route.avgHazardScore >= 25 ? 'MODERATE' : 'LOW').textClass}
          />
          <MetricRow
            label="Stall Risk"
            value={`${route.stallProbabilityPct.toFixed(1)} %`}
            valueClass={route.stallProbabilityPct > 20 ? 'text-red-300' : route.stallProbabilityPct > 5 ? 'text-amber-300' : 'text-emerald-300'}
          />
          <DepthBar depthCm={route.maxWaterDepthCm} limitCm={wadingLimitCm} limitLabel={wadingLimitLabel} />
        </>
      )}
    </div>
  );
}

function CorridorSteps({ route }: { route: RouteTelemetry }) {
  if (route.segments.length === 0) {
    return <p className="py-3 text-center text-xs text-slate-500">No corridor steps available.</p>;
  }
  return (
    <ol className="space-y-1.5">
      {route.segments.map((step, index) => {
        const style = tierStyle(step.riskTier);
        return (
          <li
            key={step.segmentId}
            className="flex items-center gap-2 rounded-lg border border-command-border/70 bg-command-850/60 px-2.5 py-1.5"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-command-700 text-[10px] font-bold text-slate-300">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-semibold text-slate-200">{step.segmentName}</p>
              <p className="text-[10px] text-slate-500">
                {step.distanceKm.toFixed(1)} km · {step.etaMinutes.toFixed(1)} min · {step.waterDepthCm.toFixed(1)} cm water
              </p>
            </div>
            <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-bold ${style.badgeClass}`}>
              {step.riskTier} {step.hazardScore.toFixed(0)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function RouteComparisonPanel({
  network,
  routes,
  originId,
  destinationId,
  vehicleId,
  onOriginChange,
  onDestinationChange,
  onVehicleChange,
}: RouteComparisonPanelProps) {
  const [stepView, setStepView] = useState<'safe' | 'fastest'>('safe');
  const vehicle = VEHICLE_PROFILES[vehicleId];

  const advantage = useMemo(() => {
    if (!routes || routes.safeRoute.segments.length === 0 || routes.fastestRoute.segments.length === 0) return null;
    const rr = routes.riskReductionPct;
    const dt = routes.timeDeltaMinutes;
    const zeroExposure =
      routes.safeRoute.impassableSegmentCount === 0 && routes.safeRoute.maxWaterDepthCm <= vehicle.maxSafeWadingCm;
    const riskPart = rr > 0 ? `-${rr}% Flood Risk` : rr === 0 ? 'Equal Flood Risk' : `+${Math.abs(rr)}% Flood Risk`;
    const timePart = `${dt >= 0 ? '+' : ''}${dt} min Detour`;
    const exposurePart = zeroExposure ? 'Zero Hydro-Lock Exposure' : 'Residual Wading Exposure';
    return { riskPart, timePart, exposurePart, zeroExposure };
  }, [routes, vehicle.maxSafeWadingCm]);

  return (
    <section className={`${CARD_CLASS} flex flex-col p-4`} aria-label="Route intelligence and comparison">
      <div className="mb-3 flex items-center gap-2">
        <RouteIcon className="h-4 w-4 text-signal-cyan" aria-hidden="true" />
        <h2 className="text-sm font-bold tracking-tight text-slate-100">Route Intelligence & Comparison</h2>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Origin
          <select
            value={originId}
            onChange={(e) => onOriginChange(e.target.value)}
            className="rounded-lg border border-command-border bg-command-800 px-2 py-1.5 text-xs font-medium text-slate-200 outline-none transition focus:border-signal-cyan"
          >
            {network.nodes.map((node) => (
              <option key={node.id} value={node.id}>
                {node.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Destination
          <select
            value={destinationId}
            onChange={(e) => onDestinationChange(e.target.value)}
            className="rounded-lg border border-command-border bg-command-800 px-2 py-1.5 text-xs font-medium text-slate-200 outline-none transition focus:border-signal-cyan"
          >
            {network.nodes.map((node) => (
              <option key={node.id} value={node.id}>
                {node.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Vehicle Profile
          <select
            value={vehicleId}
            onChange={(e) => onVehicleChange(e.target.value as VehicleProfileId)}
            className="rounded-lg border border-command-border bg-command-800 px-2 py-1.5 text-xs font-medium text-slate-200 outline-none transition focus:border-signal-cyan"
          >
            {VEHICLE_ORDER.map((id) => (
              <option key={id} value={id}>
                {VEHICLE_PROFILES[id].label} ({VEHICLE_PROFILES[id].maxSafeWadingCm} cm)
              </option>
            ))}
          </select>
        </label>
      </div>

      {advantage && (
        <div
          className={`fade-up mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-3 py-2 text-xs font-bold ${
            advantage.zeroExposure
              ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
              : 'border-amber-500/50 bg-amber-500/10 text-amber-300'
          }`}
        >
          <span className="uppercase tracking-wider text-[10px] text-slate-400">Net Safety Advantage</span>
          <span>{advantage.riskPart}</span>
          <span className="text-slate-500">|</span>
          <span>{advantage.timePart}</span>
          <span className="text-slate-500">|</span>
          <span>{advantage.exposurePart}</span>
        </div>
      )}

      <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-2">
        <RouteCard
          route={routes?.fastestRoute ?? { routeId: 'fastestRoute', label: 'Standard GPS Route', nodeIds: [], segments: [], totalDistanceKm: 0, etaMinutes: 0, avgHazardScore: 0, peakHazardScore: 0, maxWaterDepthCm: 0, stallProbabilityPct: 0, impassableSegmentCount: 0 }}
          accent="amber"
          wadingLimitCm={vehicle.maxSafeWadingCm}
          wadingLimitLabel={vehicle.shortLabel}
        />
        <RouteCard
          route={routes?.safeRoute ?? { routeId: 'safeRoute', label: 'AquaRoute Safe Corridor', nodeIds: [], segments: [], totalDistanceKm: 0, etaMinutes: 0, avgHazardScore: 0, peakHazardScore: 0, maxWaterDepthCm: 0, stallProbabilityPct: 0, impassableSegmentCount: 0 }}
          accent="emerald"
          wadingLimitCm={vehicle.maxSafeWadingCm}
          wadingLimitLabel={vehicle.shortLabel}
        />
      </div>

      <div className="mt-3 flex-1">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
            <Timer className="h-3.5 w-3.5" aria-hidden="true" /> Turn-by-Turn Corridor Steps
          </h3>
          <div className="flex rounded-lg border border-command-border bg-command-800 p-0.5">
            <button
              type="button"
              onClick={() => setStepView('safe')}
              className={`rounded-md px-2.5 py-1 text-[10px] font-bold transition ${
                stepView === 'safe' ? 'bg-emerald-500/15 text-emerald-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Safe Corridor
            </button>
            <button
              type="button"
              onClick={() => setStepView('fastest')}
              className={`rounded-md px-2.5 py-1 text-[10px] font-bold transition ${
                stepView === 'fastest' ? 'bg-amber-500/15 text-amber-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Fastest Route
            </button>
          </div>
        </div>
        <CorridorSteps
          route={
            stepView === 'safe'
              ? (routes?.safeRoute ?? { routeId: 'safeRoute', label: '', nodeIds: [], segments: [], totalDistanceKm: 0, etaMinutes: 0, avgHazardScore: 0, peakHazardScore: 0, maxWaterDepthCm: 0, stallProbabilityPct: 0, impassableSegmentCount: 0 })
              : (routes?.fastestRoute ?? { routeId: 'fastestRoute', label: '', nodeIds: [], segments: [], totalDistanceKm: 0, etaMinutes: 0, avgHazardScore: 0, peakHazardScore: 0, maxWaterDepthCm: 0, stallProbabilityPct: 0, impassableSegmentCount: 0 })
          }
        />
        {originId === destinationId && (
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
            Origin and destination are identical — pick a different destination to compute corridors.
          </p>
        )}
      </div>
    </section>
  );
}
