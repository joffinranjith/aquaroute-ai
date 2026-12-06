import { describe, expect, it } from 'vitest';
import { CITIES, type CityNetwork } from '../engine/citiesData';
import { VEHICLE_PROFILES, computeNetworkHazards, type VehicleProfile } from '../engine/hydroRiskEngine';
import { computeRoutes } from '../engine/safeRouter';
import { makeWeatherSnapshot } from './helpers';

function hazardsFor(network: CityNetwork, rainMmHr: number, vehicle: VehicleProfile) {
  return computeNetworkHazards(network.segments, makeWeatherSnapshot(rainMmHr), vehicle, rainMmHr);
}

describe('safeRouter — path connectivity across all 4 cities', () => {
  for (const network of Object.values(CITIES)) {
    it(`finds valid connected paths between every node pair in ${network.name}`, () => {
      const vehicle = VEHICLE_PROFILES.SEDAN_EV;
      const hazards = hazardsFor(network, 25, vehicle);
      for (const origin of network.nodes) {
        for (const destination of network.nodes) {
          if (origin.id === destination.id) continue;
          const comparison = computeRoutes(network, hazards, origin.id, destination.id, vehicle);
          expect(comparison.fastestRouteExists).toBe(true);
          expect(comparison.safeRouteExists).toBe(true);
          expect(comparison.fastestRoute.nodeIds[0]).toBe(origin.id);
          expect(comparison.fastestRoute.nodeIds[comparison.fastestRoute.nodeIds.length - 1]).toBe(destination.id);
          // Every consecutive node pair must be joined by a real segment.
          for (let i = 0; i < comparison.fastestRoute.segments.length; i += 1) {
            const step = comparison.fastestRoute.segments[i]!;
            expect(step.fromNodeId).toBe(comparison.fastestRoute.nodeIds[i]);
            expect(step.toNodeId).toBe(comparison.fastestRoute.nodeIds[i + 1]);
          }
        }
      }
    });
  }
});

describe('safeRouter — flood resilience guarantees', () => {
  for (const network of Object.values(CITIES)) {
    it(`safe corridor never exceeds fastest-route peak hazard under a 95 mm/hr cloudburst in ${network.name}`, () => {
      for (const vehicle of [VEHICLE_PROFILES.AMBULANCE_108, VEHICLE_PROFILES.TWO_WHEELER]) {
        const hazards = hazardsFor(network, 95, vehicle);
        for (const origin of network.nodes) {
          for (const destination of network.nodes) {
            if (origin.id === destination.id) continue;
            const comparison = computeRoutes(network, hazards, origin.id, destination.id, vehicle);
            expect(comparison.safeRoute.peakHazardScore).toBeLessThanOrEqual(
              comparison.fastestRoute.peakHazardScore + 0.05
            );
          }
        }
      }
    });
  }

  it('dynamically bypasses flooded underpasses in the winning demo scenario', () => {
    const network = CITIES.bengaluru;
    const vehicle = VEHICLE_PROFILES.AMBULANCE_108;
    const hazards = hazardsFor(network, 68, vehicle);
    const comparison = computeRoutes(network, hazards, 'koramangala', 'marathahalli', vehicle);
    expect(comparison.fastestRoute.impassableSegmentCount).toBeGreaterThan(0);
    expect(comparison.safeRoute.impassableSegmentCount).toBe(0);
    expect(comparison.safeRoute.peakHazardScore).toBeLessThan(comparison.fastestRoute.peakHazardScore);
    expect(comparison.riskReductionPct).toBeGreaterThan(0);
    // The safe corridor must not traverse any segment impassable for an ambulance.
    for (const step of comparison.safeRoute.segments) {
      expect(step.isImpassable).toBe(false);
      expect(step.waterDepthCm).toBeLessThanOrEqual(vehicle.maxSafeWadingCm);
    }
  });
});

describe('safeRouter — degenerate cases', () => {
  it('handles origin equal to destination gracefully', () => {
    const network = CITIES.bengaluru;
    const vehicle = VEHICLE_PROFILES.SEDAN_EV;
    const hazards = hazardsFor(network, 68, vehicle);
    const comparison = computeRoutes(network, hazards, 'koramangala', 'koramangala', vehicle);
    expect(comparison.fastestRoute.nodeIds).toEqual(['koramangala']);
    expect(comparison.safeRoute.nodeIds).toEqual(['koramangala']);
    expect(comparison.fastestRoute.segments).toHaveLength(0);
    expect(comparison.timeDeltaMinutes).toBe(0);
    expect(comparison.riskReductionPct).toBe(0);
  });

  it('produces equal or safer stall exposure on the safe corridor under cloudburst', () => {
    const network = CITIES.chennai;
    const vehicle = VEHICLE_PROFILES.AMBULANCE_108;
    const hazards = hazardsFor(network, 90, vehicle);
    const comparison = computeRoutes(network, hazards, 'velachery', 'tnagar', vehicle);
    expect(comparison.safeRoute.stallProbabilityPct).toBeLessThanOrEqual(
      comparison.fastestRoute.stallProbabilityPct + 0.5
    );
  });

  it('routes remain consistent when the rain clears (0 mm/hr)', () => {
    const network = CITIES.mumbai;
    const vehicle = VEHICLE_PROFILES.SEDAN_EV;
    const hazards = hazardsFor(network, 0, vehicle);
    const comparison = computeRoutes(network, hazards, 'sion', 'bandra', vehicle);
    expect(comparison.fastestRoute.segments.length).toBeGreaterThan(0);
    expect(comparison.safeRoute.maxWaterDepthCm).toBeLessThanOrEqual(comparison.fastestRoute.maxWaterDepthCm + 0.05);
  });
});
