/**
 * safeRouter.ts
 * Dijkstra shortest-path routing over the city road graph producing two
 * distinct routes: the "blind" Standard Fastest Route (distance + traffic
 * only) and the AquaRoute Safe Corridor (multi-objective cost with
 * non-linear flood penalties and wading-depth hard constraints).
 */

import { getNode, type CityNetwork, type RoadSegment } from './citiesData';
import type { SegmentHazard, VehicleProfile } from './hydroRiskEngine';

export type RouteId = 'fastestRoute' | 'safeRoute';

export interface RouteSegmentBreakdown {
  segmentId: string;
  segmentName: string;
  fromNodeId: string;
  toNodeId: string;
  distanceKm: number;
  etaMinutes: number;
  hazardScore: number;
  riskTier: SegmentHazard['riskTier'];
  waterDepthCm: number;
  isImpassable: boolean;
  stallProbabilityPct: number;
}

export interface RouteTelemetry {
  routeId: RouteId;
  label: string;
  nodeIds: string[];
  segments: RouteSegmentBreakdown[];
  totalDistanceKm: number;
  etaMinutes: number;
  avgHazardScore: number;
  peakHazardScore: number;
  maxWaterDepthCm: number;
  stallProbabilityPct: number;
  impassableSegmentCount: number;
}

export interface RouteComparison {
  originId: string;
  destinationId: string;
  vehicleId: string;
  fastestRoute: RouteTelemetry;
  safeRoute: RouteTelemetry;
  /** Peak-hazard reduction of the safe corridor vs the fastest route, %. */
  riskReductionPct: number;
  /** Extra minutes the safe corridor takes (negative means it is faster). */
  timeDeltaMinutes: number;
  fastestRouteExists: boolean;
  safeRouteExists: boolean;
}

interface AdjacencyEdge {
  segment: RoadSegment;
  toNodeId: string;
  hazard: SegmentHazard;
}

const URBAN_SPEED_KMH = 40;

function baseTravelMinutes(segment: RoadSegment): number {
  const congestion = 1 + 1.6 * segment.baseTrafficIndex;
  return (segment.distanceKm / URBAN_SPEED_KMH) * 60 * congestion;
}

function safeEdgeCost(edge: AdjacencyEdge, vehicle: VehicleProfile): number {
  const travel = baseTravelMinutes(edge.segment);
  const hazard = edge.hazard.hazardScore;
  // Non-linear hazard penalty: quadratic escalation past MODERATE tier.
  const hazardPenalty = travel * Math.pow(hazard / 25, 2);
  // Hard wading-depth constraint: forbid impasse unless no alternative exists.
  const wadingViolationCm = Math.max(0, edge.hazard.waterDepthCm - vehicle.maxSafeWadingCm);
  const depthPenalty = wadingViolationCm * 120 + (edge.hazard.isImpassableForVehicle ? 100000 : 0);
  const stallPenalty = edge.hazard.stallProbabilityPct * 0.6;
  return travel + hazardPenalty + depthPenalty + stallPenalty;
}

function buildAdjacency(
  network: CityNetwork,
  hazards: Map<string, SegmentHazard>,
  predicate: (edge: AdjacencyEdge) => boolean
): Map<string, AdjacencyEdge[]> {
  const adjacency = new Map<string, AdjacencyEdge[]>();
  for (const node of network.nodes) {
    adjacency.set(node.id, []);
  }
  for (const segment of network.segments) {
    const hazard = hazards.get(segment.id);
    if (!hazard) continue;
    const forward: AdjacencyEdge = { segment, toNodeId: segment.to, hazard };
    const backward: AdjacencyEdge = { segment, toNodeId: segment.from, hazard };
    if (predicate(forward)) {
      adjacency.get(segment.from)?.push(forward);
    }
    if (predicate(backward)) {
      adjacency.get(segment.to)?.push(backward);
    }
  }
  return adjacency;
}

interface DijkstraResult {
  nodeIds: string[];
  segmentIds: string[];
  totalCost: number;
}

function dijkstra(
  adjacency: Map<string, AdjacencyEdge[]>,
  costFn: (edge: AdjacencyEdge) => number,
  originId: string,
  destinationId: string,
  /** How an edge cost extends the accumulated path cost. */
  combine: (accumulated: number, edgeCost: number) => number = (acc, cost) => acc + cost
): DijkstraResult | null {
  const dist = new Map<string, number>();
  const prevNode = new Map<string, string>();
  const prevSegment = new Map<string, string>();
  const visited = new Set<string>();

  for (const nodeId of adjacency.keys()) {
    dist.set(nodeId, Number.POSITIVE_INFINITY);
  }
  dist.set(originId, 0);

  while (visited.size < adjacency.size) {
    let currentId: string | null = null;
    let currentDist = Number.POSITIVE_INFINITY;
    for (const [nodeId, d] of dist) {
      if (!visited.has(nodeId) && d < currentDist) {
        currentId = nodeId;
        currentDist = d;
      }
    }
    if (currentId === null || currentDist === Number.POSITIVE_INFINITY) break;
    visited.add(currentId);
    if (currentId === destinationId) break;

    for (const edge of adjacency.get(currentId) ?? []) {
      if (visited.has(edge.toNodeId)) continue;
      const candidate = combine(currentDist, costFn(edge));
      if (candidate < (dist.get(edge.toNodeId) ?? Number.POSITIVE_INFINITY)) {
        dist.set(edge.toNodeId, candidate);
        prevNode.set(edge.toNodeId, currentId);
        prevSegment.set(edge.toNodeId, edge.segment.id);
      }
    }
  }

  if (!visited.has(destinationId) || (dist.get(destinationId) ?? Number.POSITIVE_INFINITY) === Number.POSITIVE_INFINITY) {
    return null;
  }

  const nodeIds: string[] = [destinationId];
  const segmentIds: string[] = [];
  let cursor = destinationId;
  while (cursor !== originId) {
    const prev = prevNode.get(cursor);
    const segId = prevSegment.get(cursor);
    if (prev === undefined || segId === undefined) return null;
    segmentIds.unshift(segId);
    nodeIds.unshift(prev);
    cursor = prev;
  }

  return { nodeIds, segmentIds, totalCost: dist.get(destinationId) ?? 0 };
}

function buildRouteTelemetry(
  network: CityNetwork,
  result: DijkstraResult | null,
  routeId: RouteId,
  label: string,
  hazards: Map<string, SegmentHazard>
): RouteTelemetry {
  const empty: RouteTelemetry = {
    routeId,
    label,
    nodeIds: [],
    segments: [],
    totalDistanceKm: 0,
    etaMinutes: 0,
    avgHazardScore: 0,
    peakHazardScore: 0,
    maxWaterDepthCm: 0,
    stallProbabilityPct: 0,
    impassableSegmentCount: 0,
  };
  if (!result || result.nodeIds.length === 0) return empty;

  const segments: RouteSegmentBreakdown[] = [];
  for (let i = 0; i < result.segmentIds.length; i += 1) {
    const segmentId = result.segmentIds[i]!;
    const segment = network.segments.find((s) => s.id === segmentId);
    const hazard = hazards.get(segmentId);
    if (!segment || !hazard) continue;
    // Segments are bidirectional: report traversal direction, not data order.
    const fromNodeId = result.nodeIds[i] ?? segment.from;
    const toNodeId = result.nodeIds[i + 1] ?? segment.to;
    segments.push({
      segmentId: segment.id,
      segmentName: segment.name,
      fromNodeId,
      toNodeId,
      distanceKm: segment.distanceKm,
      etaMinutes: Math.round(baseTravelMinutes(segment) * 10) / 10,
      hazardScore: hazard.hazardScore,
      riskTier: hazard.riskTier,
      waterDepthCm: hazard.waterDepthCm,
      isImpassable: hazard.isImpassableForVehicle,
      stallProbabilityPct: hazard.stallProbabilityPct,
    });
  }

  if (segments.length === 0) return empty;

  const totalDistanceKm = segments.reduce((sum, s) => sum + s.distanceKm, 0);
  const etaMinutes = segments.reduce((sum, s) => sum + s.etaMinutes, 0);
  const avgHazardScore = segments.reduce((sum, s) => sum + s.hazardScore, 0) / segments.length;
  const peakHazardScore = segments.reduce((max, s) => Math.max(max, s.hazardScore), 0);
  const maxWaterDepthCm = segments.reduce((max, s) => Math.max(max, s.waterDepthCm), 0);
  const combinedNoStall = segments.reduce((prod, s) => prod * (1 - s.stallProbabilityPct / 100), 1);
  const stallProbabilityPct = (1 - combinedNoStall) * 100;
  const impassableSegmentCount = segments.filter((s) => s.isImpassable).length;

  return {
    routeId,
    label,
    nodeIds: result.nodeIds,
    segments,
    totalDistanceKm: Math.round(totalDistanceKm * 100) / 100,
    etaMinutes: Math.round(etaMinutes * 10) / 10,
    avgHazardScore: Math.round(avgHazardScore * 10) / 10,
    peakHazardScore: Math.round(peakHazardScore * 10) / 10,
    maxWaterDepthCm: Math.round(maxWaterDepthCm * 10) / 10,
    stallProbabilityPct: Math.round(stallProbabilityPct * 10) / 10,
    impassableSegmentCount,
  };
}

/**
 * Compute the Standard Fastest Route and the AquaRoute Safe Corridor between
 * two nodes. The safe corridor first excludes segments impassable for the
 * selected vehicle; if no such path exists, it routes through them with
 * heavy penalties so a best-possible answer is always produced.
 */
export function computeRoutes(
  network: CityNetwork,
  hazards: Map<string, SegmentHazard>,
  originId: string,
  destinationId: string,
  vehicle: VehicleProfile
): RouteComparison {
  getNode(network, originId);
  getNode(network, destinationId);

  const fastestLabel = 'Standard Fastest Route';
  const safeLabel = 'AquaRoute Safe Corridor';

  if (originId === destinationId) {
    const trivial: RouteTelemetry = {
      routeId: 'fastestRoute',
      label: fastestLabel,
      nodeIds: [originId],
      segments: [],
      totalDistanceKm: 0,
      etaMinutes: 0,
      avgHazardScore: 0,
      peakHazardScore: 0,
      maxWaterDepthCm: 0,
      stallProbabilityPct: 0,
      impassableSegmentCount: 0,
    };
    const trivialSafe: RouteTelemetry = { ...trivial, routeId: 'safeRoute', label: safeLabel };
    return {
      originId,
      destinationId,
      vehicleId: vehicle.id,
      fastestRoute: trivial,
      safeRoute: trivialSafe,
      riskReductionPct: 0,
      timeDeltaMinutes: 0,
      fastestRouteExists: true,
      safeRouteExists: true,
    };
  }

  const fullAdjacency = buildAdjacency(network, hazards, () => true);

  // --- Standard Fastest Route: blind to weather, minimizes travel time only.
  const fastestResult = dijkstra(fullAdjacency, (edge) => baseTravelMinutes(edge.segment), originId, destinationId);
  const fastestRoute = buildRouteTelemetry(network, fastestResult, 'fastestRoute', fastestLabel, hazards);

  // --- AquaRoute Safe Corridor: two-phase lexicographic optimization.
  // Phase 1 minimizes the worst-segment hazard (bottleneck), so the safe
  // corridor's peak hazard is provably <= the fastest route's peak (the
  // fastest route is itself a bottleneck candidate).
  // Phase 2 minimizes the multi-objective cost (travel + non-linear hazard
  // penalties + wading constraints) restricted to those peak-optimal edges.
  const passablePredicate = (edge: AdjacencyEdge) =>
    !edge.hazard.isImpassableForVehicle || edge.hazard.waterDepthCm <= vehicle.maxSafeWadingCm;

  let safeResult: DijkstraResult | null = null;
  const passableAdjacency = buildAdjacency(network, hazards, passablePredicate);
  const bottleneck = dijkstra(
    passableAdjacency,
    (edge) => edge.hazard.hazardScore,
    originId,
    destinationId,
    (acc, cost) => Math.max(acc, cost)
  );

  if (bottleneck) {
    const peakTolerance = 0.01;
    const restrictedAdjacency = buildAdjacency(
      network,
      hazards,
      (edge) => passablePredicate(edge) && edge.hazard.hazardScore <= bottleneck.totalCost + peakTolerance
    );
    safeResult = dijkstra(restrictedAdjacency, (edge) => safeEdgeCost(edge, vehicle), originId, destinationId);
  }

  if (!safeResult) {
    // All corridors breached the wading limit — choose the least-bad path
    // over the full graph, still minimizing the worst-segment hazard first.
    const fullBottleneck = dijkstra(
      fullAdjacency,
      (edge) => edge.hazard.hazardScore,
      originId,
      destinationId,
      (acc, cost) => Math.max(acc, cost)
    );
    if (fullBottleneck) {
      const restrictedFull = buildAdjacency(
        network,
        hazards,
        (edge) => edge.hazard.hazardScore <= fullBottleneck.totalCost + 0.01
      );
      safeResult = dijkstra(restrictedFull, (edge) => safeEdgeCost(edge, vehicle), originId, destinationId);
    }
  }
  const safeRoute = buildRouteTelemetry(network, safeResult, 'safeRoute', safeLabel, hazards);

  const denominator = Math.max(fastestRoute.peakHazardScore, 1);
  const riskReductionPct =
    fastestRoute.segments.length > 0
      ? Math.round(((fastestRoute.peakHazardScore - safeRoute.peakHazardScore) / denominator) * 1000) / 10
      : 0;
  const timeDeltaMinutes =
    fastestRoute.segments.length > 0 && safeRoute.segments.length > 0
      ? Math.round((safeRoute.etaMinutes - fastestRoute.etaMinutes) * 10) / 10
      : 0;

  return {
    originId,
    destinationId,
    vehicleId: vehicle.id,
    fastestRoute,
    safeRoute,
    riskReductionPct,
    timeDeltaMinutes,
    fastestRouteExists: fastestResult !== null,
    safeRouteExists: safeResult !== null,
  };
}
