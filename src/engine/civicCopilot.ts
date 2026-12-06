/**
 * civicCopilot.ts
 * Deterministic civic & emergency triage engine: ranks municipal dewatering
 * pump dispatch orders, generates the commuter / 108 dispatch advisory
 * banner, and exports JSON / CSV incident reports for city command centers.
 */

import type { CityNetwork } from './citiesData';
import type { SegmentHazard, VehicleProfile } from './hydroRiskEngine';
import type { RouteComparison } from './safeRouter';
import type { WeatherSnapshot } from './telemetryService';

export type CrewPriority = 'P1' | 'P2' | 'P3';

export interface PumpDispatchOrder {
  rank: number;
  segmentId: string;
  segmentName: string;
  waterDepthCm: number;
  hazardScore: number;
  riskTier: SegmentHazard['riskTier'];
  requiredPumpCapacityLpm: number;
  crewDispatchPriority: CrewPriority;
  estimatedClearanceMinutes: number;
  congestionIndex: number;
}

export interface AdvisoryBanner {
  headline: string;
  severity: SegmentHazard['riskTier'];
  activeClosures: number;
  criticalCount: number;
  highCount: number;
  recommendedCorridor: string | null;
  guidance: string[];
}

export type DispatchStatus = 'PENDING' | 'DISPATCHED' | 'ACTIVE';

export const DISPATCH_FLOW: DispatchStatus[] = ['PENDING', 'DISPATCHED', 'ACTIVE'];

function round(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Rank the top critical choke points requiring dewatering pump dispatch.
 * Priority score = water depth x congestion exposure, so the queue surfaces
 * flood spots that also block the most commuters.
 */
export function rankPumpDispatchOrders(
  network: CityNetwork,
  hazards: Map<string, SegmentHazard>,
  topN = 3
): PumpDispatchOrder[] {
  const scored = network.segments
    .map((segment) => {
      const hazard = hazards.get(segment.id);
      if (!hazard) return null;
      const exposure = hazard.waterDepthCm * (0.6 + 0.8 * segment.baseTrafficIndex);
      return { segment, hazard, exposure };
    })
    .filter((entry): entry is { segment: (typeof network.segments)[number]; hazard: SegmentHazard; exposure: number } =>
      entry !== null
    )
    .sort((a, b) => b.exposure - a.exposure);

  return scored.slice(0, topN).map((entry, index) => {
    const pumpCapacity =
      Math.ceil((entry.hazard.waterDepthCm * 55 + entry.hazard.effectiveRainfallMmHr * 8) / 50) * 50;
    const priority: CrewPriority = index === 0 ? 'P1' : index === 1 ? 'P2' : 'P3';
    // Crew pumps at ~2.2 cm/min effective drawdown, slowed by live rainfall.
    const netDrawdown = Math.max(1.1, 2.2 - entry.hazard.effectiveRainfallMmHr / 120);
    const clearanceMinutes = Math.round(entry.hazard.waterDepthCm / netDrawdown + 8);
    return {
      rank: index + 1,
      segmentId: entry.segment.id,
      segmentName: entry.segment.name,
      waterDepthCm: entry.hazard.waterDepthCm,
      hazardScore: entry.hazard.hazardScore,
      riskTier: entry.hazard.riskTier,
      requiredPumpCapacityLpm: pumpCapacity,
      crewDispatchPriority: priority,
      estimatedClearanceMinutes: clearanceMinutes,
      congestionIndex: entry.segment.baseTrafficIndex,
    };
  });
}

/** Build the automated commuter & 108 dispatch advisory banner. */
export function buildAdvisoryBanner(
  network: CityNetwork,
  hazards: Map<string, SegmentHazard>,
  routes: RouteComparison | null,
  vehicle: VehicleProfile,
  effectiveRainfallMmHr: number
): AdvisoryBanner {
  let criticalCount = 0;
  let highCount = 0;
  let activeClosures = 0;
  for (const segment of network.segments) {
    const hazard = hazards.get(segment.id);
    if (!hazard) continue;
    if (hazard.riskTier === 'CRITICAL') criticalCount += 1;
    if (hazard.riskTier === 'HIGH') highCount += 1;
    if (hazard.isImpassableForVehicle) activeClosures += 1;
  }

  const safeUsable =
    routes && routes.safeRouteExists && routes.safeRoute.segments.length > 0 && routes.safeRoute.impassableSegmentCount === 0;
  const recommendedCorridor = safeUsable
    ? routes!.safeRoute.segments.map((s) => s.segmentName).join('  →  ')
    : null;

  const severity: SegmentHazard['riskTier'] =
    criticalCount > 0 ? 'CRITICAL' : highCount > 2 ? 'HIGH' : highCount > 0 ? 'MODERATE' : 'LOW';

  let headline: string;
  if (severity === 'CRITICAL') {
    headline = `URGENT: ${criticalCount} critical choke point${criticalCount === 1 ? '' : 's'} flooding across ${network.name} at ${round(effectiveRainfallMmHr, 1)} mm/hr`;
  } else if (severity === 'HIGH') {
    headline = `CAUTION: ${highCount} high-risk corridors in ${network.name} — expect waterlogging delays`;
  } else if (severity === 'MODERATE') {
    headline = `ADVISORY: Waterlogging watch active across ${network.name} corridors`;
  } else {
    headline = `ALL CLEAR: ${network.name} corridors operating within safe hydro-mobility limits`;
  }

  const guidance: string[] = [];
  if (activeClosures > 0) {
    guidance.push(
      `${activeClosures} road segment${activeClosures === 1 ? '' : 's'} impassable for ${vehicle.label} — divert via the AquaRoute Safe Corridor.`
    );
  }
  if (recommendedCorridor) {
    guidance.push(`Recommended safe corridor: ${recommendedCorridor}.`);
  } else if (routes && !routes.safeRouteExists) {
    guidance.push('No wading-safe corridor exists for this vehicle — hold position and request high-clearance rescue support.');
  }
  if (effectiveRainfallMmHr >= 65) {
    guidance.push('Cloudburst intensity detected: 108 units should pre-position at elevated staging nodes.');
  }
  if (vehicle.id === 'TWO_WHEELER' && effectiveRainfallMmHr > 10) {
    guidance.push('Two-wheeler advisory: reduce speed, avoid lane-edge puddles and underpasses entirely.');
  }
  if (severity === 'LOW') {
    guidance.push('Routine monitoring active — no emergency diversions required.');
  }

  return {
    headline,
    severity,
    activeClosures,
    criticalCount,
    highCount,
    recommendedCorridor,
    guidance,
  };
}

export interface IncidentReportPayload {
  reportId: string;
  generatedAtIso: string;
  city: { id: string; name: string; state: string };
  weather: {
    source: WeatherSnapshot['source'];
    rainfallMmHr: number;
    temperatureC: number;
    humidityPct: number;
    windSpeedKmh: number;
    usAqi: number;
    pm25: number;
  };
  networkSummary: {
    totalSegments: number;
    criticalSegments: number;
    highRiskSegments: number;
    activeClosures: number;
    peakWaterDepthCm: number;
    peakHazardScore: number;
  };
  vehicleProfile: { id: string; label: string; maxSafeWadingCm: number };
  routes: {
    fastest: { etaMinutes: number; distanceKm: number; peakHazard: number; maxDepthCm: number; stallRiskPct: number } | null;
    safe: { etaMinutes: number; distanceKm: number; peakHazard: number; maxDepthCm: number; stallRiskPct: number } | null;
    riskReductionPct: number;
    timeDeltaMinutes: number;
  };
  pumpDispatchQueue: PumpDispatchOrder[];
  segmentHazards: Array<{
    segmentId: string;
    segmentName: string;
    waterDepthCm: number;
    hazardScore: number;
    riskTier: SegmentHazard['riskTier'];
    isImpassable: boolean;
  }>;
}

/** Full structured incident report for city command centers (JSON). */
export function buildIncidentReport(
  network: CityNetwork,
  hazards: Map<string, SegmentHazard>,
  routes: RouteComparison | null,
  vehicle: VehicleProfile,
  weather: WeatherSnapshot,
  effectiveRainfallMmHr: number
): IncidentReportPayload {
  let criticalSegments = 0;
  let highRiskSegments = 0;
  let activeClosures = 0;
  let peakWaterDepthCm = 0;
  let peakHazardScore = 0;
  const segmentHazards: IncidentReportPayload['segmentHazards'] = [];

  for (const segment of network.segments) {
    const hazard = hazards.get(segment.id);
    if (!hazard) continue;
    if (hazard.riskTier === 'CRITICAL') criticalSegments += 1;
    if (hazard.riskTier === 'HIGH') highRiskSegments += 1;
    if (hazard.isImpassableForVehicle) activeClosures += 1;
    peakWaterDepthCm = Math.max(peakWaterDepthCm, hazard.waterDepthCm);
    peakHazardScore = Math.max(peakHazardScore, hazard.hazardScore);
    segmentHazards.push({
      segmentId: segment.id,
      segmentName: segment.name,
      waterDepthCm: hazard.waterDepthCm,
      hazardScore: hazard.hazardScore,
      riskTier: hazard.riskTier,
      isImpassable: hazard.isImpassableForVehicle,
    });
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  return {
    reportId: `AQUA-${network.id.toUpperCase()}-${stamp}`,
    generatedAtIso: new Date().toISOString(),
    city: { id: network.id, name: network.name, state: network.state },
    weather: {
      source: weather.source,
      rainfallMmHr: round(effectiveRainfallMmHr, 2),
      temperatureC: weather.current.temperatureC,
      humidityPct: weather.current.humidityPct,
      windSpeedKmh: weather.current.windSpeedKmh,
      usAqi: weather.current.usAqi,
      pm25: weather.current.pm25,
    },
    networkSummary: {
      totalSegments: network.segments.length,
      criticalSegments,
      highRiskSegments,
      activeClosures,
      peakWaterDepthCm: round(peakWaterDepthCm, 1),
      peakHazardScore: round(peakHazardScore, 1),
    },
    vehicleProfile: { id: vehicle.id, label: vehicle.label, maxSafeWadingCm: vehicle.maxSafeWadingCm },
    routes: {
      fastest: routes && routes.fastestRoute.segments.length > 0
        ? {
            etaMinutes: routes.fastestRoute.etaMinutes,
            distanceKm: routes.fastestRoute.totalDistanceKm,
            peakHazard: routes.fastestRoute.peakHazardScore,
            maxDepthCm: routes.fastestRoute.maxWaterDepthCm,
            stallRiskPct: routes.fastestRoute.stallProbabilityPct,
          }
        : null,
      safe: routes && routes.safeRoute.segments.length > 0
        ? {
            etaMinutes: routes.safeRoute.etaMinutes,
            distanceKm: routes.safeRoute.totalDistanceKm,
            peakHazard: routes.safeRoute.peakHazardScore,
            maxDepthCm: routes.safeRoute.maxWaterDepthCm,
            stallRiskPct: routes.safeRoute.stallProbabilityPct,
          }
        : null,
      riskReductionPct: routes?.riskReductionPct ?? 0,
      timeDeltaMinutes: routes?.timeDeltaMinutes ?? 0,
    },
    pumpDispatchQueue: rankPumpDispatchOrders(network, hazards, 3),
    segmentHazards,
  };
}

export function buildIncidentReportJson(
  network: CityNetwork,
  hazards: Map<string, SegmentHazard>,
  routes: RouteComparison | null,
  vehicle: VehicleProfile,
  weather: WeatherSnapshot,
  effectiveRainfallMmHr: number
): string {
  return JSON.stringify(
    buildIncidentReport(network, hazards, routes, vehicle, weather, effectiveRainfallMmHr),
    null,
    2
  );
}

export function buildIncidentReportCsv(
  network: CityNetwork,
  hazards: Map<string, SegmentHazard>,
  effectiveRainfallMmHr: number
): string {
  const header = [
    'segment_id',
    'segment_name',
    'rainfall_mm_hr',
    'water_depth_cm',
    'hazard_score',
    'risk_tier',
    'is_impassable',
    'drainage_capacity',
    'traffic_index',
  ].join(',');

  const rows = network.segments.map((segment) => {
    const hazard = hazards.get(segment.id);
    const depth = hazard ? hazard.waterDepthCm.toFixed(1) : '0.0';
    const score = hazard ? hazard.hazardScore.toFixed(1) : '0.0';
    const tier = hazard ? hazard.riskTier : 'UNKNOWN';
    const impassable = hazard ? (hazard.isImpassableForVehicle ? 'YES' : 'NO') : 'UNKNOWN';
    const name = `"${segment.name.replace(/"/g, '""')}"`;
    return [segment.id, name, effectiveRainfallMmHr.toFixed(1), depth, score, tier, impassable, segment.drainageCapacity, segment.baseTrafficIndex.toFixed(2)].join(',');
  });

  return [header, ...rows].join('\n');
}

/** Trigger a browser download for the generated report text. */
export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
