import { useCallback, useEffect, useMemo, useState } from 'react';
import HeaderBar from './components/HeaderBar';
import TelemetryControlBar from './components/TelemetryControlBar';
import UrbanNetworkMap from './components/UrbanNetworkMap';
import RouteComparisonPanel from './components/RouteComparisonPanel';
import CivicDispatchAndCharts, { type ForecastChartPoint } from './components/CivicDispatchAndCharts';
import { CITIES, type CityId } from './engine/citiesData';
import {
  buildFallbackSnapshot,
  buildSimulationSnapshot,
  getTelemetry,
  type TelemetrySource,
  type WeatherSnapshot,
} from './engine/telemetryService';
import {
  VEHICLE_PROFILES,
  computeNetworkHazards,
  type VehicleProfileId,
} from './engine/hydroRiskEngine';
import { computeRoutes } from './engine/safeRouter';
import {
  buildAdvisoryBanner,
  buildIncidentReportCsv,
  buildIncidentReportJson,
  downloadTextFile,
  rankPumpDispatchOrders,
  type DispatchStatus,
} from './engine/civicCopilot';

const CITY_DEFAULTS: Record<CityId, { origin: string; destination: string }> = {
  bengaluru: { origin: 'koramangala', destination: 'marathahalli' },
  chennai: { origin: 'velachery', destination: 'tnagar' },
  mumbai: { origin: 'sion', destination: 'bandra' },
  coimbatore: { origin: 'gandhipuram', destination: 'singanallur' },
};

export default function App() {
  const [cityId, setCityId] = useState<CityId>('bengaluru');
  const [vehicleId, setVehicleId] = useState<VehicleProfileId>('SEDAN_EV');
  const [originId, setOriginId] = useState<string>(CITY_DEFAULTS.bengaluru.origin);
  const [destinationId, setDestinationId] = useState<string>(CITY_DEFAULTS.bengaluru.destination);
  const [rainfallOverride, setRainfallOverride] = useState<number | null>(null);
  const [telemetry, setTelemetry] = useState<WeatherSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [dispatchStatuses, setDispatchStatuses] = useState<Record<string, DispatchStatus>>({});

  const network = CITIES[cityId];
  const vehicle = VEHICLE_PROFILES[vehicleId];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getTelemetry(network)
      .then((snapshot) => {
        if (!cancelled) setTelemetry(snapshot);
      })
      .catch(() => {
        if (!cancelled) setTelemetry(buildFallbackSnapshot(network, new Date()));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [network]);

  const handleCityChange = useCallback((nextCity: CityId) => {
    setCityId(nextCity);
    setOriginId(CITY_DEFAULTS[nextCity].origin);
    setDestinationId(CITY_DEFAULTS[nextCity].destination);
  }, []);

  const handleDemoScenario = useCallback(() => {
    setCityId('bengaluru');
    setVehicleId('AMBULANCE_108');
    setOriginId('koramangala');
    setDestinationId('marathahalli');
    setRainfallOverride(68);
  }, []);

  const handleResetLive = useCallback(() => {
    setRainfallOverride(null);
  }, []);

  const isSimulating = rainfallOverride !== null;

  // Live weather as-is; simulation snapshot when the surge slider is engaged.
  const effectiveWeather: WeatherSnapshot = useMemo(() => {
    if (rainfallOverride !== null && telemetry) {
      return buildSimulationSnapshot(network, rainfallOverride, telemetry);
    }
    if (telemetry) return telemetry;
    return buildFallbackSnapshot(network, new Date());
  }, [rainfallOverride, telemetry, network]);

  const effectiveRainfallMmHr = rainfallOverride ?? effectiveWeather.current.precipitationMmHr;

  const hazards = useMemo(
    () => computeNetworkHazards(network.segments, effectiveWeather, vehicle, rainfallOverride),
    [network, effectiveWeather, vehicle, rainfallOverride]
  );

  const routes = useMemo(
    () => computeRoutes(network, hazards, originId, destinationId, vehicle),
    [network, hazards, originId, destinationId, vehicle]
  );

  const { peakWaterDepthCm, criticalCount } = useMemo(() => {
    let peak = 0;
    let critical = 0;
    for (const hazard of hazards.values()) {
      peak = Math.max(peak, hazard.waterDepthCm);
      if (hazard.riskTier === 'CRITICAL') critical += 1;
    }
    return { peakWaterDepthCm: peak, criticalCount: critical };
  }, [hazards]);

  const forecast = useMemo<ForecastChartPoint[]>(() => {
    return effectiveWeather.hourly.slice(0, 7).map((point, index) => {
      const rain = rainfallOverride !== null ? (index === 0 ? rainfallOverride : rainfallOverride * 0.4) : point.precipitationMmHr;
      let peakHazard = 0;
      for (const segment of network.segments) {
        const hazard = computeNetworkHazards([segment], effectiveWeather, vehicle, rain).get(segment.id);
        if (hazard) peakHazard = Math.max(peakHazard, hazard.hazardScore);
      }
      return {
        hourLabel: point.hourLabel,
        rainfallMmHr: Math.round(rain * 10) / 10,
        hazardIndex: Math.round(peakHazard * 10) / 10,
      };
    });
  }, [effectiveWeather, network, vehicle, rainfallOverride]);

  const dispatchOrders = useMemo(() => rankPumpDispatchOrders(network, hazards, 3), [network, hazards]);

  const advisory = useMemo(
    () => buildAdvisoryBanner(network, hazards, routes, vehicle, effectiveRainfallMmHr),
    [network, hazards, routes, vehicle, effectiveRainfallMmHr]
  );

  const handleCycleDispatch = useCallback((segmentId: string) => {
    setDispatchStatuses((prev) => {
      const current = prev[segmentId] ?? 'PENDING';
      const next: DispatchStatus = current === 'PENDING' ? 'DISPATCHED' : current === 'DISPATCHED' ? 'ACTIVE' : 'PENDING';
      return { ...prev, [segmentId]: next };
    });
  }, []);

  const handleExportJson = useCallback(() => {
    const json = buildIncidentReportJson(network, hazards, routes, vehicle, effectiveWeather, effectiveRainfallMmHr);
    downloadTextFile(`aquaroute-incident-${network.id}-${Date.now()}.json`, json, 'application/json');
  }, [network, hazards, routes, vehicle, effectiveWeather, effectiveRainfallMmHr]);

  const handleExportCsv = useCallback(() => {
    const csv = buildIncidentReportCsv(network, hazards, effectiveRainfallMmHr);
    downloadTextFile(`aquaroute-incident-${network.id}-${Date.now()}.csv`, csv, 'text/csv');
  }, [network, hazards, effectiveRainfallMmHr]);

  const source: TelemetrySource | null = telemetry?.source ?? null;

  return (
    <div className="min-h-screen bg-command-950 text-slate-200">
      <div
        className="pointer-events-none fixed inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(900px 500px at 15% -10%, rgba(6,182,212,0.08), transparent), radial-gradient(800px 480px at 90% 0%, rgba(16,185,129,0.07), transparent)',
        }}
        aria-hidden="true"
      />
      <div className="relative">
        <HeaderBar
          cityId={cityId}
          onCityChange={handleCityChange}
          source={source}
          onDemoScenario={handleDemoScenario}
          onResetLive={handleResetLive}
          isSimulating={isSimulating}
        />

        <main className="mx-auto flex max-w-[1600px] flex-col gap-3 px-4 py-4 lg:px-6">
          <TelemetryControlBar
            weather={effectiveWeather}
            effectiveRainfallMmHr={effectiveRainfallMmHr}
            peakWaterDepthCm={peakWaterDepthCm}
            criticalCount={criticalCount}
            loading={loading && telemetry === null}
            isSimulating={isSimulating}
            onOverrideRainfall={(mmHr) => setRainfallOverride(mmHr)}
          />

          <div className="grid grid-cols-1 gap-3 xl:grid-cols-5">
            <div className="xl:col-span-3">
              <UrbanNetworkMap
                network={network}
                hazards={hazards}
                routes={routes}
                vehicle={vehicle}
                effectiveRainfallMmHr={effectiveRainfallMmHr}
              />
            </div>
            <div className="xl:col-span-2">
              <RouteComparisonPanel
                network={network}
                routes={routes}
                originId={originId}
                destinationId={destinationId}
                vehicleId={vehicleId}
                onOriginChange={setOriginId}
                onDestinationChange={setDestinationId}
                onVehicleChange={setVehicleId}
              />
            </div>
          </div>

          <CivicDispatchAndCharts
            forecast={forecast}
            dispatchOrders={dispatchOrders}
            dispatchStatuses={dispatchStatuses}
            advisory={advisory}
            hazards={hazards}
            onCycleDispatch={handleCycleDispatch}
            onExportJson={handleExportJson}
            onExportCsv={handleExportCsv}
          />

          <footer className="pb-4 pt-2 text-center text-[10px] text-slate-600">
            AquaRoute AI · Live telemetry by Open-Meteo (zero-key, CORS-enabled) · Hydro-Mobility Hazard Index v1.0 ·
            Built for Buildathon 1.0
          </footer>
        </main>
      </div>
    </div>
  );
}
