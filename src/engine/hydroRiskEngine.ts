/**
 * hydroRiskEngine.ts
 * Vehicle wading profiles + the Hydro-Mobility Hazard Index:
 * estimates segment water depth (cm) from rainfall intensity, antecedent
 * saturation, underpass vulnerability and drainage capacity, then composes a
 * 0-100 hazard score with risk tiers and vehicle impasse/stall flags.
 */

import { DRAINAGE_FACTORS, type RoadSegment } from './citiesData';
import type { WeatherSnapshot } from './telemetryService';

export type VehicleProfileId = 'AMBULANCE_108' | 'SEDAN_EV' | 'TWO_WHEELER' | 'LOGISTICS_VAN';

export interface VehicleProfile {
  id: VehicleProfileId;
  label: string;
  shortLabel: string;
  /** Maximum safe wading depth in cm. */
  maxSafeWadingCm: number;
  /** Multiplier applied to the composite hazard score. */
  hazardSensitivity: number;
  description: string;
}

export const VEHICLE_PROFILES: Record<VehicleProfileId, VehicleProfile> = {
  AMBULANCE_108: {
    id: 'AMBULANCE_108',
    label: '108 Emergency Ambulance',
    shortLabel: '108 Ambulance',
    maxSafeWadingCm: 25,
    hazardSensitivity: 1.15,
    description: 'Life-critical response priority with zero engine-stall tolerance.',
  },
  SEDAN_EV: {
    id: 'SEDAN_EV',
    label: 'Standard Sedan / EV',
    shortLabel: 'Sedan / EV',
    maxSafeWadingCm: 15,
    hazardSensitivity: 1.2,
    description: 'High battery-pack and hydro-lock sensitivity in flooded corridors.',
  },
  TWO_WHEELER: {
    id: 'TWO_WHEELER',
    label: 'Commuter Two-Wheeler',
    shortLabel: 'Two-Wheeler',
    maxSafeWadingCm: 10,
    hazardSensitivity: 1.3,
    description: 'High slip, wind-gust and air-quality exposure sensitivity.',
  },
  LOGISTICS_VAN: {
    id: 'LOGISTICS_VAN',
    label: 'Heavy Logistics / Rescue Truck',
    shortLabel: 'Logistics Van',
    maxSafeWadingCm: 45,
    hazardSensitivity: 0.85,
    description: 'High ground clearance; wades deeper water but slows in currents.',
  },
};

export const VEHICLE_ORDER: VehicleProfileId[] = [
  'AMBULANCE_108',
  'SEDAN_EV',
  'TWO_WHEELER',
  'LOGISTICS_VAN',
];

export type RiskTier = 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';

export interface SegmentHazard {
  segmentId: string;
  /** Estimated standing water depth on the segment, in cm. */
  waterDepthCm: number;
  /** Composite Hydro-Mobility Hazard Index, 0-100. */
  hazardScore: number;
  riskTier: RiskTier;
  isImpassableForVehicle: boolean;
  /** Probability (%) that the selected vehicle stalls on this segment. */
  stallProbabilityPct: number;
  /** Effective rainfall intensity used, mm/hr. */
  effectiveRainfallMmHr: number;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function tierForScore(score: number): RiskTier {
  if (score < 25) return 'LOW';
  if (score < 50) return 'MODERATE';
  if (score < 75) return 'HIGH';
  return 'CRITICAL';
}

/**
 * Antecedent soil saturation factor (0-1) from humidity and antecedent rain.
 */
export function computeAntecedentSaturation(weather: WeatherSnapshot, rainfallMmHr: number): number {
  const humidityFactor = clamp01(weather.current.humidityPct / 100) * 0.5;
  const antecedentRainMm = weather.hourly
    .slice(0, Math.max(weather.hourly.length - 1, 0))
    .reduce((sum, p) => sum + p.precipitationMmHr, 0);
  const rainFactor = clamp01(antecedentRainMm / 60) * 0.3;
  const currentFactor = clamp01(rainfallMmHr / 80) * 0.2;
  return clamp01(0.15 + humidityFactor + rainFactor + currentFactor);
}

/**
 * Estimated standing-water depth (cm) for a segment.
 *
 * depth = R * (1 - D*(1 - 0.35*S)) * V * 0.8
 *   R = rainfall intensity (mm/hr)
 *   D = drainage capacity factor (0.25 poor .. 0.85 excellent)
 *   S = antecedent saturation (0-1), which degrades drainage effectiveness
 *   V = underpass / elevation vulnerability (0.1 flyover .. 0.95 sunken underpass)
 */
export function estimateWaterDepthCm(
  segment: RoadSegment,
  rainfallMmHr: number,
  antecedentSaturation: number
): number {
  const drainageFactor = DRAINAGE_FACTORS[segment.drainageCapacity];
  const drainageEffectiveness = drainageFactor * (1 - 0.35 * antecedentSaturation);
  const runoff = rainfallMmHr * (1 - drainageEffectiveness);
  const depth = runoff * segment.underpassVulnerability * 0.8;
  return clamp(depth, 0, 400);
}

/**
 * Stall probability (%) for a vehicle given water depth.
 * 0 below half the wading limit, rising non-linearly past the safe limit.
 */
export function stallProbabilityPct(waterDepthCm: number, maxSafeWadingCm: number): number {
  const ratio = waterDepthCm / maxSafeWadingCm;
  if (ratio <= 0.5) return 0;
  const normalized = (ratio - 0.5) / 1.5;
  return Math.round(clamp(Math.pow(normalized, 1.3), 0, 1) * 100 * 99) / 100;
}

/**
 * Composite Hydro-Mobility Hazard Index (0-100) with vehicle-specific flags.
 *
 * score = min(100, (72*(1 - e^(-depth/16))          // water depth term
 *                 + 16*min(1, R/80)                 // rainfall intensity term
 *                 + 12*traffic                      // congestion term
 *                 + AQI exposure term (two-wheelers)
 *                ) * vehicleSensitivity)
 */
export function calculateSegmentHazard(
  segment: RoadSegment,
  weather: WeatherSnapshot,
  aqi: number = weather.current.usAqi,
  rainfallOverrideMmHr: number | null = null
): SegmentHazard {
  const effectiveRainfall = rainfallOverrideMmHr ?? weather.current.precipitationMmHr;
  const saturation = computeAntecedentSaturation(weather, effectiveRainfall);
  const waterDepthCm = estimateWaterDepthCm(segment, effectiveRainfall, saturation);

  const depthComponent = 72 * (1 - Math.exp(-waterDepthCm / 16));
  const rainComponent = 16 * clamp01(effectiveRainfall / 80);
  const trafficComponent = 12 * segment.baseTrafficIndex;
  const aqiComponent = 6 * clamp01((aqi - 100) / 200) * (segment.roadType === 'SUBWAY_UNDERPASS' ? 1.2 : 1);

  const raw = depthComponent + rainComponent + trafficComponent + aqiComponent;

  return {
    segmentId: segment.id,
    waterDepthCm: Math.round(waterDepthCm * 10) / 10,
    hazardScore: Math.round(clamp(raw, 0, 100) * 10) / 10,
    riskTier: tierForScore(raw),
    isImpassableForVehicle: false,
    stallProbabilityPct: 0,
    effectiveRainfallMmHr: Math.round(effectiveRainfall * 10) / 10,
  };
}

/**
 * Vehicle-aware hazard computation: wraps the base hazard index and applies
 * the selected vehicle's wading limit and sensitivity multiplier.
 */
export function calculateVehicleSegmentHazard(
  segment: RoadSegment,
  weather: WeatherSnapshot,
  vehicle: VehicleProfile,
  rainfallOverrideMmHr: number | null = null
): SegmentHazard {
  const base = calculateSegmentHazard(segment, weather, weather.current.usAqi, rainfallOverrideMmHr);
  const saturation = computeAntecedentSaturation(weather, base.effectiveRainfallMmHr);
  const waterDepthCm = estimateWaterDepthCm(segment, base.effectiveRainfallMmHr, saturation);

  const depthComponent = 72 * (1 - Math.exp(-waterDepthCm / 16));
  const rainComponent = 16 * clamp01(base.effectiveRainfallMmHr / 80);
  const trafficComponent = 12 * segment.baseTrafficIndex;
  const aqiComponent = 6 * clamp01((weather.current.usAqi - 100) / 200) * (segment.roadType === 'SUBWAY_UNDERPASS' ? 1.2 : 1);

  const adjusted = clamp((depthComponent + rainComponent + trafficComponent + aqiComponent) * vehicle.hazardSensitivity, 0, 100);
  const impassable = waterDepthCm > vehicle.maxSafeWadingCm;

  return {
    segmentId: segment.id,
    waterDepthCm: Math.round(waterDepthCm * 10) / 10,
    hazardScore: Math.round(adjusted * 10) / 10,
    riskTier: tierForScore(adjusted),
    isImpassableForVehicle: impassable,
    stallProbabilityPct: stallProbabilityPct(waterDepthCm, vehicle.maxSafeWadingCm),
    effectiveRainfallMmHr: base.effectiveRainfallMmHr,
  };
}

/** Compute hazards for every segment of a network at once. */
export function computeNetworkHazards(
  segments: RoadSegment[],
  weather: WeatherSnapshot,
  vehicle: VehicleProfile,
  rainfallOverrideMmHr: number | null = null
): Map<string, SegmentHazard> {
  const map = new Map<string, SegmentHazard>();
  for (const segment of segments) {
    map.set(segment.id, calculateVehicleSegmentHazard(segment, weather, vehicle, rainfallOverrideMmHr));
  }
  return map;
}
