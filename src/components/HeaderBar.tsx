import { Activity, CloudSun, RotateCcw, Sparkles, Zap } from 'lucide-react';
import { CITY_ORDER, type CityId } from '../engine/citiesData';
import type { TelemetrySource } from '../engine/telemetryService';

interface HeaderBarProps {
  cityId: CityId;
  onCityChange: (cityId: CityId) => void;
  source: TelemetrySource | null;
  onDemoScenario: () => void;
  onResetLive: () => void;
  isSimulating: boolean;
}

const CITY_TAB_LABELS: Record<CityId, string> = {
  bengaluru: 'Bengaluru',
  chennai: 'Chennai',
  mumbai: 'Mumbai',
  coimbatore: 'Coimbatore',
};

function StatusPill({ source, isSimulating }: { source: TelemetrySource | null; isSimulating: boolean }) {
  if (isSimulating) {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-red-500/50 bg-red-500/15 px-3 py-1 text-[11px] font-semibold tracking-wide text-red-300">
        <Zap className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
        CLOUDBURST SIMULATION ACTIVE
      </span>
    );
  }
  if (source === 'LIVE_OPEN_METEO') {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/50 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold tracking-wide text-emerald-300">
        <span className="live-dot h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
        LIVE OPEN-METEO TELEMETRY
      </span>
    );
  }
  if (source === 'CALIBRATED_FALLBACK') {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-amber-500/50 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold tracking-wide text-amber-300">
        <CloudSun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
        CALIBRATED FALLBACK TELEMETRY
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-command-border bg-command-800 px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-300">
      <Activity className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
      ESTABLISHING UPLINK…
    </span>
  );
}

export default function HeaderBar({
  cityId,
  onCityChange,
  source,
  onDemoScenario,
  onResetLive,
  isSimulating,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-command-border bg-command-950/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between lg:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-signal-emerald to-signal-cyan shadow-lg shadow-emerald-500/20">
              <Activity className="h-5 w-5 text-command-950" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <h1 className="text-lg font-bold tracking-tight text-slate-50">
                AquaRoute <span className="text-signal-cyan">AI</span>
              </h1>
              <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500">
                Urban Flood-Resilient Dispatch Engine
              </p>
            </div>
          </div>
          <StatusPill source={source} isSimulating={isSimulating} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label="City selection" className="flex flex-wrap items-center gap-1 rounded-xl border border-command-border bg-command-900 p-1">
            {CITY_ORDER.map((city) => {
              const active = city === cityId;
              return (
                <button
                  key={city}
                  type="button"
                  onClick={() => onCityChange(city)}
                  aria-pressed={active}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
                    active
                      ? 'bg-signal-cyan/15 text-signal-cyan shadow-[0_0_12px_rgba(6,182,212,0.25)]'
                      : 'text-slate-400 hover:bg-command-800 hover:text-slate-200'
                  }`}
                >
                  {CITY_TAB_LABELS[city]}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onDemoScenario}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-signal-emerald to-signal-cyan px-4 py-2 text-xs font-bold text-command-950 shadow-lg shadow-emerald-500/25 transition-all duration-200 hover:brightness-110 hover:shadow-emerald-500/40 active:scale-[0.98]"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Load Winning Demo Scenario
          </button>

          <button
            type="button"
            onClick={onResetLive}
            disabled={!isSimulating}
            className="inline-flex items-center gap-2 rounded-xl border border-command-border bg-command-900 px-3 py-2 text-xs font-semibold text-slate-300 transition-all duration-200 hover:border-signal-cyan/40 hover:text-signal-cyan disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset to Live Weather
          </button>
        </div>
      </div>
    </header>
  );
}
