import { describe, expect, it } from 'vitest';
import { CITIES, getSegment } from '../engine/citiesData';
import {
  VEHICLE_PROFILES,
  calculateSegmentHazard,
  calculateVehicleSegmentHazard,
  computeAntecedentSaturation,
  computeNetworkHazards,
  estimateWaterDepthCm,
  stallProbabilityPct,
  tierForScore,
} from '../engine/hydroRiskEngine';
import { makeWeatherSnapshot } from './helpers';

const bengaluru = CITIES.bengaluru;
const causeway = getSegment(bengaluru, 'blr_seg_09'); // Sarjapur Road Lake Causeway (vuln 0.92, POOR drainage)
const flyover = getSegment(bengaluru, 'blr_seg_16'); // Airport Road Elevated Strip (vuln 0.1, EXCELLENT)

describe('hydroRiskEngine — hazard scoring monotonicity', () => {
  it('hazard score increases monotonically with rainfall intensity', () => {
    const rains = [0, 5, 15, 22, 40, 68, 95, 100];
    const scores = rains.map((r) => {
      const weather = makeWeatherSnapshot(r);
      return calculateVehicleSegmentHazard(causeway, weather, VEHICLE_PROFILES.SEDAN_EV).hazardScore;
    });
    for (let i = 1; i < scores.length; i += 1) {
      expect(scores[i]!).toBeGreaterThanOrEqual(scores[i - 1]!);
    }
  });

  it('estimated water depth increases monotonically with rainfall', () => {
    const weather = makeWeatherSnapshot(0);
    let previous = -1;
    for (const rain of [0, 10, 30, 60, 100]) {
      const depth = estimateWaterDepthCm(causeway, rain, computeAntecedentSaturation(weather, rain));
      expect(depth).toBeGreaterThanOrEqual(previous);
      previous = depth;
    }
  });

  it('elevated flyover with excellent drainage stays drier than a sunken causeway at equal rainfall', () => {
    const weather = makeWeatherSnapshot(68);
    const flyoverHazard = calculateVehicleSegmentHazard(flyover, weather, VEHICLE_PROFILES.SEDAN_EV);
    const causewayHazard = calculateVehicleSegmentHazard(causeway, weather, VEHICLE_PROFILES.SEDAN_EV);
    expect(flyoverHazard.waterDepthCm).toBeLessThan(causewayHazard.waterDepthCm);
    expect(flyoverHazard.hazardScore).toBeLessThan(causewayHazard.hazardScore);
  });
});

describe('hydroRiskEngine — vehicle wading-depth threshold enforcement', () => {
  it('blocks the Sedan at 18 cm standing water while the Logistics Van passes', () => {
    const weather = makeWeatherSnapshot(68);
    const sedan = calculateVehicleSegmentHazard(causeway, weather, VEHICLE_PROFILES.SEDAN_EV);
    const van = calculateVehicleSegmentHazard(causeway, weather, VEHICLE_PROFILES.LOGISTICS_VAN);
    expect(sedan.waterDepthCm).toBeGreaterThan(18);
    expect(sedan.isImpassableForVehicle).toBe(true);
    expect(van.isImpassableForVehicle).toBe(false);
  });

  it('blocks the two-wheeler well before the 108 ambulance', () => {
    const weather = makeWeatherSnapshot(30);
    const twoWheeler = calculateVehicleSegmentHazard(causeway, weather, VEHICLE_PROFILES.TWO_WHEELER);
    const ambulance = calculateVehicleSegmentHazard(causeway, weather, VEHICLE_PROFILES.AMBULANCE_108);
    if (twoWheeler.waterDepthCm > VEHICLE_PROFILES.TWO_WHEELER.maxSafeWadingCm) {
      expect(twoWheeler.isImpassableForVehicle).toBe(true);
    }
    expect(ambulance.isImpassableForVehicle).toBe(twoWheeler.waterDepthCm > VEHICLE_PROFILES.AMBULANCE_108.maxSafeWadingCm);
  });

  it('stall probability is 0 below half the wading depth and rises past the limit', () => {
    expect(stallProbabilityPct(5, 15)).toBe(0);
    expect(stallProbabilityPct(7, 15)).toBe(0);
    const atLimit = stallProbabilityPct(15, 15);
    expect(atLimit).toBeGreaterThan(0);
    const doubleLimit = stallProbabilityPct(30, 15);
    expect(doubleLimit).toBeGreaterThan(atLimit);
    expect(doubleLimit).toBeLessThanOrEqual(99);
  });
});

describe('hydroRiskEngine — edge cases', () => {
  it('handles 0 mm/hr: zero depth, low tier, no stall risk', () => {
    const weather = makeWeatherSnapshot(0);
    const hazard = calculateVehicleSegmentHazard(causeway, weather, VEHICLE_PROFILES.SEDAN_EV, 0);
    expect(hazard.waterDepthCm).toBe(0);
    expect(hazard.riskTier).toBe('LOW');
    expect(hazard.isImpassableForVehicle).toBe(false);
    expect(hazard.stallProbabilityPct).toBe(0);
    expect(hazard.hazardScore).toBeLessThan(25);
  });

  it('handles 100 mm/hr cloudburst: deep flooding on the causeway, critical tier', () => {
    const weather = makeWeatherSnapshot(100);
    const hazard = calculateVehicleSegmentHazard(causeway, weather, VEHICLE_PROFILES.SEDAN_EV, 100);
    expect(hazard.waterDepthCm).toBeGreaterThan(30);
    expect(hazard.riskTier).toBe('CRITICAL');
    expect(hazard.isImpassableForVehicle).toBe(true);
    expect(hazard.hazardScore).toBeLessThanOrEqual(100);
  });

  it('keeps hazard scores bounded in the 0-100 range for every segment across all cities', () => {
    for (const network of Object.values(CITIES)) {
      const hazards = computeNetworkHazards(
        network.segments,
        makeWeatherSnapshot(95),
        VEHICLE_PROFILES.TWO_WHEELER,
        95
      );
      for (const hazard of hazards.values()) {
        expect(hazard.hazardScore).toBeGreaterThanOrEqual(0);
        expect(hazard.hazardScore).toBeLessThanOrEqual(100);
        expect(hazard.waterDepthCm).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('maps scores to the correct risk tiers', () => {
    expect(tierForScore(0)).toBe('LOW');
    expect(tierForScore(24.9)).toBe('LOW');
    expect(tierForScore(25)).toBe('MODERATE');
    expect(tierForScore(49.9)).toBe('MODERATE');
    expect(tierForScore(50)).toBe('HIGH');
    expect(tierForScore(74.9)).toBe('HIGH');
    expect(tierForScore(75)).toBe('CRITICAL');
    expect(tierForScore(100)).toBe('CRITICAL');
  });

  it('uses the rainfall override over the live snapshot value', () => {
    const weather = makeWeatherSnapshot(2);
    const overridden = calculateSegmentHazard(causeway, weather, weather.current.usAqi, 80);
    const live = calculateSegmentHazard(causeway, weather, weather.current.usAqi, null);
    expect(overridden.effectiveRainfallMmHr).toBe(80);
    expect(overridden.hazardScore).toBeGreaterThan(live.hazardScore);
  });
});
