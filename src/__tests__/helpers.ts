import type { WeatherSnapshot } from '../engine/telemetryService';
import type { HourlyForecastPoint } from '../engine/telemetryService';

/** Deterministic hourly block builder for tests. */
export function makeHourly(count = 8, precipitationMmHr = 0): HourlyForecastPoint[] {
  const base = Date.UTC(2026, 5, 15, 10, 0, 0);
  return Array.from({ length: count }, (_, i) => ({
    timeIso: new Date(base + i * 3600_000).toISOString().slice(0, 13) + ':00',
    hourLabel: `${(10 + i) % 24}:00`,
    temperatureC: 26,
    humidityPct: 85,
    precipitationMmHr,
    windSpeedKmh: 12,
    pm25: 40,
    usAqi: 64,
  }));
}

export function makeWeatherSnapshot(precipitationMmHr = 0, hourly = makeHourly()): WeatherSnapshot {
  return {
    cityId: 'bengaluru',
    source: 'SIMULATION_OVERRIDE',
    fetchedAtEpochMs: Date.UTC(2026, 5, 15, 10, 0, 0),
    current: {
      temperatureC: 26,
      humidityPct: 85,
      precipitationMmHr,
      rainMmHr: precipitationMmHr,
      windSpeedKmh: 12,
      pm25: 40,
      usAqi: 64,
    },
    hourly,
    note: 'Deterministic test snapshot',
  };
}

/** Mock fetch that answers both Open-Meteo endpoints with controlled data. */
export function stubOpenMeteoFetch(precipitationMmHr: number): ReturnType<typeof vi.fn> {
  const now = new Date();
  const times: string[] = [];
  for (let i = -2; i <= 18; i += 1) {
    const d = new Date(now.getTime() + i * 3600_000);
    d.setMinutes(0, 0, 0);
    times.push(d.toISOString().slice(0, 13) + ':00');
  }
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const hourly = url.includes('air-quality')
      ? { time: times, pm2_5: times.map(() => 38), us_aqi: times.map(() => 62) }
      : {
          time: times,
          temperature_2m: times.map(() => 26),
          relative_humidity_2m: times.map(() => 82),
          precipitation: times.map(() => precipitationMmHr),
          rain: times.map(() => precipitationMmHr),
          wind_speed_10m: times.map(() => 14),
        };
    return {
      ok: true,
      status: 200,
      json: async () => ({ hourly }),
    } as Response;
  });
}
