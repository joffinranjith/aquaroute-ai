/**
 * telemetryService.ts
 * Live weather + air-quality telemetry from the CORS-enabled Open-Meteo
 * Forecast & Air Quality APIs, with a 5-minute in-memory cache, a 4-second
 * request timeout and a deterministic calibrated fallback per city.
 */

import type { CityId, CityNetwork } from './citiesData';

export type TelemetrySource = 'LIVE_OPEN_METEO' | 'CALIBRATED_FALLBACK' | 'SIMULATION_OVERRIDE';

export interface HourlyForecastPoint {
  timeIso: string;
  hourLabel: string;
  temperatureC: number;
  humidityPct: number;
  precipitationMmHr: number;
  windSpeedKmh: number;
  pm25: number;
  usAqi: number;
}

export interface WeatherCurrent {
  temperatureC: number;
  humidityPct: number;
  precipitationMmHr: number;
  rainMmHr: number;
  windSpeedKmh: number;
  pm25: number;
  usAqi: number;
}

export interface WeatherSnapshot {
  cityId: CityId;
  source: TelemetrySource;
  fetchedAtEpochMs: number;
  current: WeatherCurrent;
  /** Next hours of forecast, ordered oldest -> newest, starting at the current hour. */
  hourly: HourlyForecastPoint[];
  note: string;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 4000;
const FORECAST_HOURS = 7;

interface CacheEntry {
  snapshot: WeatherSnapshot;
  expiresAtEpochMs: number;
}

const cache = new Map<CityId, CacheEntry>();

export function clearTelemetryCache(): void {
  cache.clear();
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function hourLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function currentHourIso(now: Date): string {
  const floored = new Date(now);
  floored.setMinutes(0, 0, 0);
  return floored.toISOString().slice(0, 13) + ':00';
}

async function fetchJsonWithTimeout(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Open-Meteo request failed: HTTP ${response.status}`);
    }
    return (await response.json()) as unknown;
  } finally {
    clearTimeout(timer);
  }
}

interface OpenMeteoHourlyBlock {
  time?: unknown;
  temperature_2m?: unknown;
  relative_humidity_2m?: unknown;
  precipitation?: unknown;
  rain?: unknown;
  wind_speed_10m?: unknown;
  pm2_5?: unknown;
  us_aqi?: unknown;
}

function readNumberArray(block: OpenMeteoHourlyBlock, key: keyof OpenMeteoHourlyBlock): number[] {
  const raw = block[key];
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0));
}

/**
 * Calibrated fallback telemetry per city — realistic monsoon-season baselines
 * derived from historical climatology for each metro, modulated by a smooth
 * time-of-day curve so the dataset stays deterministic and offline-safe.
 */
export function buildFallbackSnapshot(city: CityNetwork, now: Date): WeatherSnapshot {
  const cityBaselines: Record<
    CityId,
    { temp: number; humidity: number; rain: number; wind: number; pm25: number }
  > = {
    bengaluru: { temp: 24.5, humidity: 74, rain: 3.2, wind: 12.5, pm25: 42 },
    chennai: { temp: 29.0, humidity: 78, rain: 4.6, wind: 15.0, pm25: 55 },
    mumbai: { temp: 27.5, humidity: 84, rain: 6.8, wind: 18.5, pm25: 38 },
    coimbatore: { temp: 26.0, humidity: 71, rain: 2.4, wind: 10.5, pm25: 48 },
  };
  const base = cityBaselines[city.id];

  const hourly: HourlyForecastPoint[] = [];
  for (let i = 0; i < FORECAST_HOURS; i += 1) {
    const t = new Date(now.getTime() + i * 60 * 60 * 1000);
    const h = t.getHours();
    const wave = Math.sin(((h - 6) / 24) * 2 * Math.PI);
    const iso = currentHourIso(new Date(t)) || t.toISOString().slice(0, 13) + ':00';
    hourly.push({
      timeIso: iso,
      hourLabel: hourLabel(iso),
      temperatureC: round(base.temp + 3.5 * wave, 1),
      humidityPct: Math.round(clamp(base.humidity - 10 * wave + i * 1.2, 30, 99)),
      precipitationMmHr: round(Math.max(0, base.rain + 1.8 * Math.sin(i * 1.1 + h / 3)), 2),
      windSpeedKmh: round(clamp(base.wind + 4 * wave, 2, 45), 1),
      pm25: Math.round(clamp(base.pm25 - 8 * wave, 5, 300)),
      usAqi: Math.round(clamp(base.pm25 * 1.6 - 12 * wave, 10, 450)),
    });
  }

  const current = hourly[0]!;
  return {
    cityId: city.id,
    source: 'CALIBRATED_FALLBACK',
    fetchedAtEpochMs: now.getTime(),
    current: {
      temperatureC: current.temperatureC,
      humidityPct: current.humidityPct,
      precipitationMmHr: current.precipitationMmHr,
      rainMmHr: current.precipitationMmHr,
      windSpeedKmh: current.windSpeedKmh,
      pm25: current.pm25,
      usAqi: current.usAqi,
    },
    hourly,
    note: 'Offline — calibrated climatological baselines active (diurnal model).',
  };
}

function buildLiveSnapshot(
  city: CityNetwork,
  forecast: OpenMeteoHourlyBlock,
  airQuality: OpenMeteoHourlyBlock,
  aqiLive: boolean,
  now: Date
): WeatherSnapshot {
  const times = Array.isArray(forecast.time) ? (forecast.time as string[]) : [];
  const temps = readNumberArray(forecast, 'temperature_2m');
  const hums = readNumberArray(forecast, 'relative_humidity_2m');
  const precip = readNumberArray(forecast, 'precipitation');
  const rain = readNumberArray(forecast, 'rain');
  const wind = readNumberArray(forecast, 'wind_speed_10m');
  const pm25Arr = readNumberArray(airQuality, 'pm2_5');
  const aqiArr = readNumberArray(airQuality, 'us_aqi');

  const targetIso = currentHourIso(now);
  let idx = times.indexOf(targetIso);
  if (idx < 0) {
    // Fall back to the closest hour at or after "now".
    idx = times.findIndex((t) => {
      const parsed = new Date(t);
      return !Number.isNaN(parsed.getTime()) && parsed.getTime() >= now.getTime() - 60 * 60 * 1000;
    });
  }
  if (idx < 0) idx = 0;
  if (idx >= times.length && times.length > 0) idx = times.length - 1;

  const fallbackAqi = Math.round(clamp((pm25Arr[idx] ?? 40) * 1.6, 10, 450));

  const hourly: HourlyForecastPoint[] = [];
  for (let i = 0; i < FORECAST_HOURS; i += 1) {
    const hIdx = Math.min(idx + i, Math.max(times.length - 1, 0));
    const iso = times[hIdx] ?? currentHourIso(new Date(now.getTime() + i * 3600_000));
    const pm25 = pm25Arr[hIdx] ?? 40;
    hourly.push({
      timeIso: iso,
      hourLabel: hourLabel(iso),
      temperatureC: round(temps[hIdx] ?? 26, 1),
      humidityPct: Math.round(hums[hIdx] ?? 70),
      precipitationMmHr: round(precip[hIdx] ?? 0, 2),
      windSpeedKmh: round(wind[hIdx] ?? 12, 1),
      pm25: Math.round(pm25),
      usAqi: Math.round(aqiArr[hIdx] ?? fallbackAqi),
    });
  }

  const current = hourly[0]!;
  const currentRainMmHr = round(rain[idx] ?? precip[idx] ?? 0, 2);
  return {
    cityId: city.id,
    source: 'LIVE_OPEN_METEO',
    fetchedAtEpochMs: now.getTime(),
    current: {
      temperatureC: current.temperatureC,
      humidityPct: current.humidityPct,
      precipitationMmHr: current.precipitationMmHr,
      rainMmHr: currentRainMmHr,
      windSpeedKmh: current.windSpeedKmh,
      pm25: current.pm25,
      usAqi: current.usAqi,
    },
    hourly,
    note: aqiLive
      ? 'Live Open-Meteo forecast + air-quality telemetry.'
      : 'Live Open-Meteo forecast; air quality from calibrated model.',
  };
}

/**
 * Fetch live telemetry for a city. Uses the 5-minute cache; falls back to the
 * calibrated dataset on network failure, rate limiting or timeout (>4 s).
 */
export async function getTelemetry(city: CityNetwork, now: Date = new Date()): Promise<WeatherSnapshot> {
  const cached = cache.get(city.id);
  if (cached && cached.expiresAtEpochMs > now.getTime()) {
    return cached.snapshot;
  }

  try {
    const forecastUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}` +
      '&hourly=temperature_2m,relative_humidity_2m,precipitation,rain,wind_speed_10m' +
      '&past_hours=2&forecast_hours=18&timezone=UTC';
    const aqiUrl =
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city.lat}&longitude=${city.lon}` +
      '&hourly=pm2_5,us_aqi&past_hours=2&forecast_hours=18&timezone=UTC';

    const [forecastResult, aqiResult] = await Promise.allSettled([
      fetchJsonWithTimeout(forecastUrl),
      fetchJsonWithTimeout(aqiUrl),
    ]);

    if (forecastResult.status !== 'fulfilled') {
      throw forecastResult.reason instanceof Error
        ? forecastResult.reason
        : new Error('Forecast request failed');
    }

    const forecastData = forecastResult.value as { hourly?: OpenMeteoHourlyBlock };
    const aqiData = aqiResult.status === 'fulfilled' ? (aqiResult.value as { hourly?: OpenMeteoHourlyBlock }) : {};

    const snapshot = buildLiveSnapshot(
      city,
      forecastData.hourly ?? {},
      aqiData.hourly ?? {},
      aqiResult.status === 'fulfilled',
      now
    );

    cache.set(city.id, { snapshot, expiresAtEpochMs: now.getTime() + CACHE_TTL_MS });
    return snapshot;
  } catch {
    const fallback = buildFallbackSnapshot(city, now);
    cache.set(city.id, { snapshot: fallback, expiresAtEpochMs: now.getTime() + CACHE_TTL_MS });
    return fallback;
  }
}

/** Build a fully synthetic snapshot used by the cloudburst stress-test simulator. */
export function buildSimulationSnapshot(city: CityNetwork, rainfallMmHr: number, base: WeatherSnapshot): WeatherSnapshot {
  const now = new Date();
  const hourly: HourlyForecastPoint[] = base.hourly.map((p, i) => ({
    ...p,
    precipitationMmHr: i === 0 ? rainfallMmHr : Math.max(0, rainfallMmHr * 0.4),
  }));
  return {
    cityId: city.id,
    source: 'SIMULATION_OVERRIDE',
    fetchedAtEpochMs: now.getTime(),
    current: {
      ...base.current,
      precipitationMmHr: rainfallMmHr,
      rainMmHr: rainfallMmHr,
      humidityPct: Math.min(99, Math.round(base.current.humidityPct + rainfallMmHr * 0.25)),
    },
    hourly,
    note: `Cloudburst simulation override active at ${rainfallMmHr.toFixed(0)} mm/hr.`,
  };
}
