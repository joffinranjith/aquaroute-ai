import { Activity, Download, FileJson, FileSpreadsheet, HardHat } from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AdvisoryBanner, DispatchStatus, PumpDispatchOrder } from '../engine/civicCopilot';
import type { SegmentHazard } from '../engine/hydroRiskEngine';
import { tierStyle, CARD_CLASS } from './uiConstants';

export interface ForecastChartPoint {
  hourLabel: string;
  rainfallMmHr: number;
  hazardIndex: number;
}

interface CivicDispatchAndChartsProps {
  forecast: ForecastChartPoint[];
  dispatchOrders: PumpDispatchOrder[];
  dispatchStatuses: Record<string, DispatchStatus>;
  advisory: AdvisoryBanner;
  hazards: Map<string, SegmentHazard>;
  onCycleDispatch: (segmentId: string) => void;
  onExportJson: () => void;
  onExportCsv: () => void;
}

const STATUS_STYLES: Record<DispatchStatus, string> = {
  PENDING: 'border-amber-500/50 bg-amber-500/10 text-amber-300',
  DISPATCHED: 'border-cyan-500/50 bg-cyan-500/10 text-cyan-300',
  ACTIVE: 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300',
};

function nextStatus(status: DispatchStatus): DispatchStatus {
  if (status === 'PENDING') return 'DISPATCHED';
  if (status === 'DISPATCHED') return 'ACTIVE';
  return 'PENDING';
}

export default function CivicDispatchAndCharts({
  forecast,
  dispatchOrders,
  dispatchStatuses,
  advisory,
  hazards,
  onCycleDispatch,
  onExportJson,
  onExportCsv,
}: CivicDispatchAndChartsProps) {
  const severityStyle = tierStyle(advisory.severity);

  return (
    <section className="grid grid-cols-1 gap-3 xl:grid-cols-5" aria-label="Analytics and civic dispatch">
      {/* 6-Hour Precipitation & Hydro-Risk Forecast */}
      <div className={`${CARD_CLASS} p-4 xl:col-span-3`}>
        <div className="mb-2 flex items-center gap-2">
          <Activity className="h-4 w-4 text-signal-cyan" aria-hidden="true" />
          <h2 className="text-sm font-bold tracking-tight text-slate-100">
            6-Hour Precipitation & Hydro-Risk Forecast
          </h2>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={forecast} margin={{ top: 8, right: 8, bottom: 0, left: -14 }}>
              <defs>
                <linearGradient id="rainFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#06B6D4" stopOpacity={0.55} />
                  <stop offset="100%" stopColor="#06B6D4" stopOpacity={0.04} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#1C2940" strokeDasharray="3 3" />
              <XAxis dataKey="hourLabel" tick={{ fill: '#64748B', fontSize: 10 }} stroke="#22304A" />
              <YAxis
                yAxisId="rain"
                tick={{ fill: '#64748B', fontSize: 10 }}
                stroke="#22304A"
                label={{ value: 'mm/hr', angle: -90, position: 'insideLeft', fill: '#64748B', fontSize: 10 }}
              />
              <YAxis
                yAxisId="hazard"
                orientation="right"
                domain={[0, 100]}
                tick={{ fill: '#64748B', fontSize: 10 }}
                stroke="#22304A"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0D1420',
                  border: '1px solid #22304A',
                  borderRadius: 12,
                  fontSize: 11,
                  color: '#E2E8F0',
                }}
              />
              <Legend wrapperStyle={{ fontSize: 10, color: '#94A3B8' }} />
              <Area
                yAxisId="rain"
                type="monotone"
                dataKey="rainfallMmHr"
                name="Rainfall (mm/hr)"
                stroke="#06B6D4"
                strokeWidth={2}
                fill="url(#rainFill)"
              />
              <Line
                yAxisId="hazard"
                type="monotone"
                dataKey="hazardIndex"
                name="Peak Network Hazard Index (0-100)"
                stroke="#EF4444"
                strokeWidth={2.5}
                dot={{ r: 2.5, fill: '#EF4444' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Municipal Pump & Barricade Dispatch Queue */}
      <div className={`${CARD_CLASS} flex flex-col p-4 xl:col-span-2`}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold tracking-tight text-slate-100">
            <HardHat className="h-4 w-4 text-signal-amber" aria-hidden="true" />
            Municipal Pump & Barricade Dispatch
          </h2>
        </div>

        {/* Advisory banner */}
        <div className={`fade-up mb-3 rounded-xl border px-3 py-2 ${severityStyle.badgeClass}`}>
          <p className="text-xs font-bold">{advisory.headline}</p>
          <ul className="mt-1 space-y-0.5">
            {advisory.guidance.map((line) => (
              <li key={line} className="text-[11px] leading-snug opacity-90">
                • {line}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto">
          {dispatchOrders.length === 0 && (
            <p className="py-4 text-center text-xs text-slate-500">No critical choke points — no dispatch required.</p>
          )}
          {dispatchOrders.map((order) => {
            const status = dispatchStatuses[order.segmentId] ?? 'PENDING';
            const style = tierStyle(order.riskTier);
            return (
              <div
                key={order.segmentId}
                className="rounded-xl border border-command-border bg-command-850/70 px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-xs font-bold text-slate-100">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-command-700 text-[9px] font-bold text-slate-300">
                        {order.rank}
                      </span>
                      {order.segmentName}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      {order.waterDepthCm.toFixed(1)} cm deep · {order.requiredPumpCapacityLpm} LPM pump ·{' '}
                      {order.estimatedClearanceMinutes} min clearance · congestion {order.congestionIndex.toFixed(2)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${style.badgeClass}`}>
                      {order.crewDispatchPriority} · {order.riskTier}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCycleDispatch(order.segmentId)}
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold transition-all duration-200 hover:brightness-125 ${STATUS_STYLES[status]}`}
                      aria-label={`Dispatch crew for ${order.segmentName}, currently ${status}`}
                    >
                      {status === 'PENDING' ? 'Dispatch Crew' : status === 'DISPATCHED' ? 'Mark Active' : 'Deactivate'} · {nextStatus(status)}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg bg-signal-emerald/15 px-3 py-1.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-500/40 transition hover:bg-signal-emerald/25"
          >
            <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
            Export Incident Report (JSON)
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-signal-cyan/10 px-3 py-1.5 text-[11px] font-bold text-cyan-300 ring-1 ring-cyan-500/40 transition hover:bg-signal-cyan/20"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <span className="inline-flex items-center gap-1.5 px-1 text-[10px] text-slate-500">
            <Download className="h-3 w-3" aria-hidden="true" />
            {hazards.size} segments in report scope
          </span>
        </div>
      </div>
    </section>
  );
}
