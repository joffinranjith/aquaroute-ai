import { CloudRain, Droplets, Gauge, Wind } from 'lucide-react';
import type { WeatherSnapshot } from '../engine/telemetryService';
import { CARD_CLASS } from './uiConstants';

interface TelemetryControlBarProps {
  weather: WeatherSnapshot | null;
  effectiveRainfallMmHr: number;
  peakWaterDepthCm: number;
  criticalCount: number;
  loading: boolean;
  isSimulating: boolean;
  onOverrideRainfall: (mmHr: number) => void;
}

interface KpiCardProps {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  sub: string;
  accentClass: string;
  loading: boolean;
}

function KpiCard({ icon, label, value, sub, accentClass, loading }: KpiCardProps) {
  return (
    <div className={`${CARD_CLASS} fade-up flex items-center gap-3 px-4 py-3`}>
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accentClass}`}>{icon}</div>
      <div className="min-w-0">
        <p className="truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">{label}</p>
        {loading ? (
          <div className="mt-1 h-5 w-20 animate-pulse rounded bg-command-700" aria-label="Loading telemetry" />
        ) : (
          <p className="truncate text-lg font-bold leading-tight text-slate-100">{value}</p>
        )}
        <p className="truncate text-[10px] font-medium text-slate-500">{sub}</p>
      </div>
    </div>
  );
}

const PRESETS: Array<{ label: string; mmHr: number; activeClass: string }> = [
  { label: 'Clear Sky 0mm', mmHr: 0, activeClass: 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300' },
  { label: 'Monsoon Shower 22mm', mmHr: 22, activeClass: 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300' },
  { label: 'Heavy Cloudburst 68mm', mmHr: 68, activeClass: 'border-amber-500/60 bg-amber-500/15 text-amber-300' },
  { label: 'Extreme Cyclone 95mm', mmHr: 95, activeClass: 'border-red-500/60 bg-red-500/15 text-red-300' },
];

export default function TelemetryControlBar({
  weather,
  effectiveRainfallMmHr,
  peakWaterDepthCm,
  criticalCount,
  loading,
  isSimulating,
  onOverrideRainfall,
}: TelemetryControlBarProps) {
  const aqi = weather?.current.usAqi ?? 0;
  const pm25 = weather?.current.pm25 ?? 0;
  const aqiClass = aqi > 150 ? 'text-red-300' : aqi > 100 ? 'text-amber-300' : 'text-emerald-300';

  return (
    <section aria-label="Live telemetry and cloudburst stress test" className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          loading={loading}
          icon={<CloudRain className="h-5 w-5 text-cyan-300" aria-hidden="true" />}
          label="Precipitation Rate"
          value={`${effectiveRainfallMmHr.toFixed(1)} mm/hr`}
          sub={isSimulating ? 'Simulation override' : (weather?.source ?? '—').replace(/_/g, ' ')}
          accentClass="bg-cyan-500/10"
        />
        <KpiCard
          loading={loading}
          icon={<Droplets className="h-5 w-5 text-emerald-300" aria-hidden="true" />}
          label="Peak Corridor Water Depth"
          value={`${peakWaterDepthCm.toFixed(1)} cm`}
          sub="Across all monitored segments"
          accentClass="bg-emerald-500/10"
        />
        <KpiCard
          loading={loading}
          icon={<Wind className="h-5 w-5 text-amber-300" aria-hidden="true" />}
          label="Air Quality (US AQI / PM2.5)"
          value={<span className={aqiClass}>{aqi} AQI</span>}
          sub={`PM2.5: ${pm25.toFixed(1)} µg/m³`}
          accentClass="bg-amber-500/10"
        />
        <KpiCard
          loading={loading}
          icon={<Gauge className="h-5 w-5 text-red-300" aria-hidden="true" />}
          label="Critical Choke Points"
          value={`${criticalCount}`}
          sub={criticalCount > 0 ? 'Immediate pump dispatch advised' : 'Network within safe limits'}
          accentClass="bg-red-500/10"
        />
      </div>

      <div className={`${CARD_CLASS} px-4 py-3`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex items-center gap-3 lg:w-72">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-300">Cloudburst Surge Simulator</p>
              <p className="text-[10px] text-slate-500">Drag to stress-test the entire network in real time</p>
            </div>
          </div>
          <div className="flex flex-1 items-center gap-3">
            <span className="w-16 shrink-0 text-right text-xs font-semibold text-slate-500">0 mm</span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(effectiveRainfallMmHr)}
              onChange={(event) => onOverrideRainfall(Number(event.target.value))}
              className="aqua-slider w-full"
              aria-label="Cloudburst Surge Simulator"
            />
            <span className="w-16 shrink-0 text-xs font-semibold text-slate-500">100 mm</span>
            <span
              className={`w-20 shrink-0 rounded-lg border px-2 py-1 text-center text-sm font-bold ${
                effectiveRainfallMmHr >= 65
                  ? 'border-red-500/50 bg-red-500/10 text-red-300'
                  : effectiveRainfallMmHr >= 30
                    ? 'border-amber-500/50 bg-amber-500/10 text-amber-300'
                    : 'border-cyan-500/50 bg-cyan-500/10 text-cyan-300'
              }`}
            >
              {effectiveRainfallMmHr.toFixed(0)} mm/hr
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => {
              const active = Math.round(effectiveRainfallMmHr) === preset.mmHr;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onOverrideRainfall(preset.mmHr)}
                  className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-all duration-200 ${
                    active
                      ? preset.activeClass
                      : 'border-command-border bg-command-800 text-slate-400 hover:border-slate-500 hover:text-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
