/**
 * citiesData.ts
 * Geographically accurate urban road sub-networks for 4 flood-prone Indian metros.
 * Each network: 12 nodes, 18 bidirectional segments with elevation/underpass
 * vulnerability (0.1 elevated flyover .. 0.95 sunken railway underpass),
 * drainage capacity ratings and baseline traffic congestion weights.
 */

export type CityId = 'bengaluru' | 'chennai' | 'mumbai' | 'coimbatore';

export type DrainageCapacity = 'EXCELLENT' | 'GOOD' | 'MODERATE' | 'POOR';

export type RoadType = 'FLYOVER' | 'ARTERIAL' | 'SUBWAY_UNDERPASS' | 'CAUSEWAY' | 'SURFACE';

export interface CityNode {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** Ground elevation in metres above sea level. */
  elevationM: number;
  /** 0 = normal surface junction, 1 = sunken flood-prone node. */
  floodProneNodeScore: number;
}

export interface RoadSegment {
  id: string;
  name: string;
  from: string;
  to: string;
  distanceKm: number;
  /** 0 (free flow) .. 1 (gridlock) baseline congestion weight. */
  baseTrafficIndex: number;
  /** 0.1 elevated flyover .. 0.95 sunken railway underpass. */
  underpassVulnerability: number;
  drainageCapacity: DrainageCapacity;
  roadType: RoadType;
}

export interface CityNetwork {
  id: CityId;
  name: string;
  state: string;
  /** Representative city-centre coordinates used for Open-Meteo queries. */
  lat: number;
  lon: number;
  nodes: CityNode[];
  segments: RoadSegment[];
}

/** Fraction of rainfall instantly drained away, per drainage rating. */
export const DRAINAGE_FACTORS: Record<DrainageCapacity, number> = {
  EXCELLENT: 0.85,
  GOOD: 0.65,
  MODERATE: 0.45,
  POOR: 0.25,
};

export const CITIES: Record<CityId, CityNetwork> = {
  bengaluru: {
    id: 'bengaluru',
    name: 'Bengaluru',
    state: 'Karnataka',
    lat: 12.9352,
    lon: 77.6245,
    nodes: [
      { id: 'silk_board', name: 'Silk Board Junction', lat: 12.9172, lon: 77.6229, elevationM: 912, floodProneNodeScore: 0.9 },
      { id: 'madiwala', name: 'Madiwala Checkpost', lat: 12.9226, lon: 77.618, elevationM: 915, floodProneNodeScore: 0.6 },
      { id: 'koramangala', name: 'Koramangala 5th Block', lat: 12.9352, lon: 77.6245, elevationM: 918, floodProneNodeScore: 0.4 },
      { id: 'hsr_layout', name: 'HSR Layout Sector 1', lat: 12.9116, lon: 77.647, elevationM: 914, floodProneNodeScore: 0.55 },
      { id: 'agara', name: 'Agara Lake Junction', lat: 12.9214, lon: 77.6602, elevationM: 910, floodProneNodeScore: 0.7 },
      { id: 'bellandur', name: 'Bellandur Lake Causeway', lat: 12.926, lon: 77.6762, elevationM: 904, floodProneNodeScore: 0.95 },
      { id: 'kadubeesanahalli', name: 'Kadubeesanahalli Flyover', lat: 12.9407, lon: 77.697, elevationM: 916, floodProneNodeScore: 0.15 },
      { id: 'marathahalli', name: 'Marathahalli Bridge', lat: 12.9569, lon: 77.7011, elevationM: 917, floodProneNodeScore: 0.5 },
      { id: 'domlur', name: 'Domlur Flyover', lat: 12.9608, lon: 77.638, elevationM: 921, floodProneNodeScore: 0.12 },
      { id: 'indiranagar', name: 'Indiranagar 100ft Road', lat: 12.9784, lon: 77.6408, elevationM: 919, floodProneNodeScore: 0.35 },
      { id: 'kr_puram', name: 'KR Puram Railway Underpass', lat: 13.0122, lon: 77.6781, elevationM: 905, floodProneNodeScore: 0.95 },
      { id: 'tin_factory', name: 'Tin Factory Junction', lat: 13.008, lon: 77.695, elevationM: 908, floodProneNodeScore: 0.75 },
    ],
    segments: [
      { id: 'blr_seg_01', name: 'Silk Board ORR Ramp', from: 'silk_board', to: 'madiwala', distanceKm: 1.2, baseTrafficIndex: 0.92, underpassVulnerability: 0.8, drainageCapacity: 'POOR', roadType: 'ARTERIAL' },
      { id: 'blr_seg_02', name: '80 Ft Road Koramangala', from: 'silk_board', to: 'koramangala', distanceKm: 2.3, baseTrafficIndex: 0.78, underpassVulnerability: 0.55, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'blr_seg_03', name: 'HSR Service Road Link', from: 'silk_board', to: 'hsr_layout', distanceKm: 2.0, baseTrafficIndex: 0.7, underpassVulnerability: 0.5, drainageCapacity: 'MODERATE', roadType: 'SURFACE' },
      { id: 'blr_seg_04', name: 'St Johns Hospital Road', from: 'madiwala', to: 'koramangala', distanceKm: 1.6, baseTrafficIndex: 0.66, underpassVulnerability: 0.45, drainageCapacity: 'MODERATE', roadType: 'SURFACE' },
      { id: 'blr_seg_05', name: 'Madiwala-Agara Sarjapur Rd', from: 'madiwala', to: 'agara', distanceKm: 3.4, baseTrafficIndex: 0.72, underpassVulnerability: 0.6, drainageCapacity: 'POOR', roadType: 'ARTERIAL' },
      { id: 'blr_seg_06', name: 'Koramangala-Domlur Intermediate Ring', from: 'koramangala', to: 'domlur', distanceKm: 3.4, baseTrafficIndex: 0.8, underpassVulnerability: 0.3, drainageCapacity: 'GOOD', roadType: 'ARTERIAL' },
      { id: 'blr_seg_07', name: 'Koramangala-Agara Main Rd', from: 'koramangala', to: 'agara', distanceKm: 2.1, baseTrafficIndex: 0.75, underpassVulnerability: 0.5, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'blr_seg_08', name: '27th Main HSR Corridor', from: 'hsr_layout', to: 'agara', distanceKm: 2.2, baseTrafficIndex: 0.68, underpassVulnerability: 0.55, drainageCapacity: 'MODERATE', roadType: 'SURFACE' },
      { id: 'blr_seg_09', name: 'Sarjapur Road Lake Causeway', from: 'agara', to: 'bellandur', distanceKm: 2.4, baseTrafficIndex: 0.7, underpassVulnerability: 0.92, drainageCapacity: 'POOR', roadType: 'CAUSEWAY' },
      { id: 'blr_seg_10', name: 'ORR Bellandur Stretch', from: 'bellandur', to: 'kadubeesanahalli', distanceKm: 2.8, baseTrafficIndex: 0.7, underpassVulnerability: 0.45, drainageCapacity: 'GOOD', roadType: 'ARTERIAL' },
      { id: 'blr_seg_11', name: 'Bellandur-Marathahalli Lake Rd', from: 'bellandur', to: 'marathahalli', distanceKm: 3.1, baseTrafficIndex: 0.65, underpassVulnerability: 0.85, drainageCapacity: 'POOR', roadType: 'CAUSEWAY' },
      { id: 'blr_seg_12', name: 'ORR Marathahalli Stretch', from: 'kadubeesanahalli', to: 'marathahalli', distanceKm: 1.9, baseTrafficIndex: 0.6, underpassVulnerability: 0.35, drainageCapacity: 'GOOD', roadType: 'ARTERIAL' },
      { id: 'blr_seg_13', name: 'Marathahalli-KR Puram Rd', from: 'marathahalli', to: 'kr_puram', distanceKm: 6.2, baseTrafficIndex: 0.62, underpassVulnerability: 0.6, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'blr_seg_14', name: 'Domlur-Indiranagar 100ft Rd', from: 'domlur', to: 'indiranagar', distanceKm: 2.1, baseTrafficIndex: 0.74, underpassVulnerability: 0.4, drainageCapacity: 'GOOD', roadType: 'ARTERIAL' },
      { id: 'blr_seg_15', name: 'Old Madras Rd Indiranagar Stretch', from: 'indiranagar', to: 'kr_puram', distanceKm: 4.6, baseTrafficIndex: 0.66, underpassVulnerability: 0.5, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'blr_seg_16', name: 'Airport Road Elevated Strip', from: 'domlur', to: 'bellandur', distanceKm: 4.6, baseTrafficIndex: 0.5, underpassVulnerability: 0.1, drainageCapacity: 'EXCELLENT', roadType: 'FLYOVER' },
      { id: 'blr_seg_17', name: 'KR Puram Railway Underpass', from: 'kr_puram', to: 'tin_factory', distanceKm: 1.8, baseTrafficIndex: 0.82, underpassVulnerability: 0.95, drainageCapacity: 'POOR', roadType: 'SUBWAY_UNDERPASS' },
      { id: 'blr_seg_18', name: 'Kundalahalli ORR Stretch', from: 'tin_factory', to: 'marathahalli', distanceKm: 3.3, baseTrafficIndex: 0.72, underpassVulnerability: 0.5, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
    ],
  },

  chennai: {
    id: 'chennai',
    name: 'Chennai',
    state: 'Tamil Nadu',
    lat: 13.0067,
    lon: 80.257,
    nodes: [
      { id: 'velachery', name: 'Velachery MRTS Junction', lat: 12.9791, lon: 80.2209, elevationM: 8, floodProneNodeScore: 0.85 },
      { id: 'kathipara', name: 'Kathipara Flyover Cloverleaf', lat: 12.9926, lon: 80.2012, elevationM: 14, floodProneNodeScore: 0.1 },
      { id: 'guindy', name: 'Guindy Racecourse Junction', lat: 12.9863, lon: 80.2204, elevationM: 10, floodProneNodeScore: 0.45 },
      { id: 'adyar', name: 'Adyar Signal Corridor', lat: 13.0067, lon: 80.257, elevationM: 6, floodProneNodeScore: 0.8 },
      { id: 'madley', name: 'Madley Subway', lat: 13.0089, lon: 80.2337, elevationM: 5, floodProneNodeScore: 0.95 },
      { id: 'tnagar', name: 'T. Nagar Panagal Park', lat: 13.0418, lon: 80.2341, elevationM: 11, floodProneNodeScore: 0.6 },
      { id: 'anna_salai', name: 'Anna Salai Cathedral Stretch', lat: 13.0604, lon: 80.2496, elevationM: 12, floodProneNodeScore: 0.4 },
      { id: 'saidapet', name: 'Saidapet Bridge Head', lat: 13.021, lon: 80.223, elevationM: 7, floodProneNodeScore: 0.7 },
      { id: 'little_mount', name: 'Little Mount Junction', lat: 13.0147, lon: 80.226, elevationM: 8, floodProneNodeScore: 0.5 },
      { id: 'ash_pillar', name: 'Ash Pillar Junction', lat: 13.0089, lon: 80.2403, elevationM: 9, floodProneNodeScore: 0.45 },
      { id: 'perungudi', name: 'Perungudi Toll Plaza', lat: 12.9655, lon: 80.2449, elevationM: 9, floodProneNodeScore: 0.6 },
      { id: 'tharamani', name: 'Tharamani Junction', lat: 12.9907, lon: 80.2478, elevationM: 8, floodProneNodeScore: 0.65 },
    ],
    segments: [
      { id: 'che_seg_01', name: 'Velachery Bypass ORR', from: 'velachery', to: 'perungudi', distanceKm: 3.0, baseTrafficIndex: 0.76, underpassVulnerability: 0.7, drainageCapacity: 'POOR', roadType: 'ARTERIAL' },
      { id: 'che_seg_02', name: 'Tharamani Link Road', from: 'velachery', to: 'tharamani', distanceKm: 2.0, baseTrafficIndex: 0.7, underpassVulnerability: 0.65, drainageCapacity: 'POOR', roadType: 'SURFACE' },
      { id: 'che_seg_03', name: 'Guindy-Velachery Road', from: 'velachery', to: 'guindy', distanceKm: 1.9, baseTrafficIndex: 0.74, underpassVulnerability: 0.6, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'che_seg_04', name: 'Kathipara Cloverleaf Ramp', from: 'kathipara', to: 'guindy', distanceKm: 1.4, baseTrafficIndex: 0.6, underpassVulnerability: 0.1, drainageCapacity: 'EXCELLENT', roadType: 'FLYOVER' },
      { id: 'che_seg_05', name: 'GST Road Kathipara Stretch', from: 'kathipara', to: 'saidapet', distanceKm: 4.0, baseTrafficIndex: 0.72, underpassVulnerability: 0.35, drainageCapacity: 'GOOD', roadType: 'ARTERIAL' },
      { id: 'che_seg_06', name: 'Anna Salai South Saidapet', from: 'guindy', to: 'saidapet', distanceKm: 3.6, baseTrafficIndex: 0.68, underpassVulnerability: 0.45, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'che_seg_07', name: 'Taramani 100ft Road', from: 'guindy', to: 'tharamani', distanceKm: 1.6, baseTrafficIndex: 0.62, underpassVulnerability: 0.5, drainageCapacity: 'MODERATE', roadType: 'SURFACE' },
      { id: 'che_seg_08', name: 'Sardar Patel Road', from: 'tharamani', to: 'adyar', distanceKm: 2.2, baseTrafficIndex: 0.64, underpassVulnerability: 0.55, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'che_seg_09', name: 'Perungudi-Tharamani Corridor', from: 'tharamani', to: 'perungudi', distanceKm: 2.8, baseTrafficIndex: 0.58, underpassVulnerability: 0.6, drainageCapacity: 'POOR', roadType: 'SURFACE' },
      { id: 'che_seg_10', name: 'Lattice Bridge Road', from: 'adyar', to: 'madley', distanceKm: 2.6, baseTrafficIndex: 0.7, underpassVulnerability: 0.6, drainageCapacity: 'POOR', roadType: 'ARTERIAL' },
      { id: 'che_seg_11', name: 'Madley Subway-Usman Rd', from: 'madley', to: 'tnagar', distanceKm: 3.7, baseTrafficIndex: 0.82, underpassVulnerability: 0.9, drainageCapacity: 'POOR', roadType: 'SUBWAY_UNDERPASS' },
      { id: 'che_seg_12', name: 'Anna Salai Madley Stretch', from: 'madley', to: 'anna_salai', distanceKm: 5.8, baseTrafficIndex: 0.66, underpassVulnerability: 0.5, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'che_seg_13', name: 'Usman Rd Anna Salai Link', from: 'tnagar', to: 'anna_salai', distanceKm: 2.6, baseTrafficIndex: 0.8, underpassVulnerability: 0.55, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'che_seg_14', name: 'Little Mount Anna Salai', from: 'saidapet', to: 'little_mount', distanceKm: 1.1, baseTrafficIndex: 0.7, underpassVulnerability: 0.5, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'che_seg_15', name: 'Lattice Bridge Little Mount', from: 'little_mount', to: 'adyar', distanceKm: 1.4, baseTrafficIndex: 0.66, underpassVulnerability: 0.6, drainageCapacity: 'POOR', roadType: 'CAUSEWAY' },
      { id: 'che_seg_16', name: 'Anna Salai Climb Stretch', from: 'little_mount', to: 'anna_salai', distanceKm: 5.0, baseTrafficIndex: 0.6, underpassVulnerability: 0.3, drainageCapacity: 'GOOD', roadType: 'ARTERIAL' },
      { id: 'che_seg_17', name: 'Ash Pillar-T Nagar Link', from: 'ash_pillar', to: 'tnagar', distanceKm: 3.7, baseTrafficIndex: 0.74, underpassVulnerability: 0.5, drainageCapacity: 'MODERATE', roadType: 'SURFACE' },
      { id: 'che_seg_18', name: 'Greenways Road Link', from: 'ash_pillar', to: 'adyar', distanceKm: 2.0, baseTrafficIndex: 0.6, underpassVulnerability: 0.45, drainageCapacity: 'GOOD', roadType: 'SURFACE' },
    ],
  },

  mumbai: {
    id: 'mumbai',
    name: 'Mumbai',
    state: 'Maharashtra',
    lat: 19.0433,
    lon: 72.8561,
    nodes: [
      { id: 'sion', name: 'Sion Junction', lat: 19.04, lon: 72.856, elevationM: 6, floodProneNodeScore: 0.85 },
      { id: 'hindmata', name: 'Hindmata Low-Lying Pocket', lat: 19.023, lon: 72.8442, elevationM: 3, floodProneNodeScore: 0.98 },
      { id: 'dadar', name: 'Dadar TT Circle', lat: 19.0183, lon: 72.8562, elevationM: 5, floodProneNodeScore: 0.7 },
      { id: 'bandra', name: 'Bandra Station West', lat: 19.0596, lon: 72.8401, elevationM: 8, floodProneNodeScore: 0.4 },
      { id: 'worli_sea_link', name: 'Bandra-Worli Sea Link Toll', lat: 19.045, lon: 72.8215, elevationM: 16, floodProneNodeScore: 0.05 },
      { id: 'matunga', name: 'Matunga Circle', lat: 19.033, lon: 72.857, elevationM: 6, floodProneNodeScore: 0.55 },
      { id: 'king_circle', name: 'King Circle Junction', lat: 19.03, lon: 72.839, elevationM: 5, floodProneNodeScore: 0.65 },
      { id: 'mahim', name: 'Mahim Causeway', lat: 19.0434, lon: 72.8429, elevationM: 4, floodProneNodeScore: 0.9 },
      { id: 'dharavi', name: 'Dharavi Junction', lat: 19.041, lon: 72.855, elevationM: 5, floodProneNodeScore: 0.75 },
      { id: 'wadala', name: 'Wadala Depot Junction', lat: 19.019, lon: 72.857, elevationM: 5, floodProneNodeScore: 0.6 },
      { id: 'kurla', name: 'Kurla West Junction', lat: 19.065, lon: 72.883, elevationM: 7, floodProneNodeScore: 0.7 },
      { id: 'bkc', name: 'Bandra Kurla Complex', lat: 19.066, lon: 72.867, elevationM: 6, floodProneNodeScore: 0.55 },
    ],
    segments: [
      { id: 'mum_seg_01', name: 'Sion-Dharavi Road', from: 'sion', to: 'dharavi', distanceKm: 1.3, baseTrafficIndex: 0.8, underpassVulnerability: 0.7, drainageCapacity: 'POOR', roadType: 'ARTERIAL' },
      { id: 'mum_seg_02', name: 'Sion-Matunga Circle Rd', from: 'sion', to: 'matunga', distanceKm: 1.5, baseTrafficIndex: 0.72, underpassVulnerability: 0.55, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'mum_seg_03', name: 'Sion-Mahim Causeway Rd', from: 'sion', to: 'mahim', distanceKm: 2.2, baseTrafficIndex: 0.78, underpassVulnerability: 0.8, drainageCapacity: 'POOR', roadType: 'CAUSEWAY' },
      { id: 'mum_seg_04', name: 'Dharavi-Mahim 90ft Rd', from: 'dharavi', to: 'mahim', distanceKm: 1.6, baseTrafficIndex: 0.7, underpassVulnerability: 0.65, drainageCapacity: 'POOR', roadType: 'SURFACE' },
      { id: 'mum_seg_05', name: 'Dharavi-Wadala Road', from: 'dharavi', to: 'wadala', distanceKm: 2.9, baseTrafficIndex: 0.64, underpassVulnerability: 0.6, drainageCapacity: 'POOR', roadType: 'SURFACE' },
      { id: 'mum_seg_06', name: 'Dharavi-BKC Link Road', from: 'dharavi', to: 'bkc', distanceKm: 2.7, baseTrafficIndex: 0.62, underpassVulnerability: 0.5, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'mum_seg_07', name: 'Lady Jamshedji Rd Hindmata', from: 'mahim', to: 'hindmata', distanceKm: 2.4, baseTrafficIndex: 0.76, underpassVulnerability: 0.95, drainageCapacity: 'POOR', roadType: 'CAUSEWAY' },
      { id: 'mum_seg_08', name: 'Mahim Causeway', from: 'mahim', to: 'bandra', distanceKm: 2.0, baseTrafficIndex: 0.74, underpassVulnerability: 0.88, drainageCapacity: 'POOR', roadType: 'CAUSEWAY' },
      { id: 'mum_seg_09', name: 'Hindmata-Dadar FF Road', from: 'hindmata', to: 'dadar', distanceKm: 1.5, baseTrafficIndex: 0.82, underpassVulnerability: 0.95, drainageCapacity: 'POOR', roadType: 'CAUSEWAY' },
      { id: 'mum_seg_10', name: 'Hindmata-King Circle Rd', from: 'hindmata', to: 'king_circle', distanceKm: 1.7, baseTrafficIndex: 0.7, underpassVulnerability: 0.85, drainageCapacity: 'POOR', roadType: 'CAUSEWAY' },
      { id: 'mum_seg_11', name: 'Dadar-Wadala Road', from: 'dadar', to: 'wadala', distanceKm: 2.4, baseTrafficIndex: 0.66, underpassVulnerability: 0.55, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'mum_seg_12', name: 'Dadar TT-Matunga Stretch', from: 'dadar', to: 'matunga', distanceKm: 1.6, baseTrafficIndex: 0.74, underpassVulnerability: 0.5, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'mum_seg_13', name: 'King Circle-Matunga Rd', from: 'king_circle', to: 'matunga', distanceKm: 1.9, baseTrafficIndex: 0.66, underpassVulnerability: 0.5, drainageCapacity: 'MODERATE', roadType: 'SURFACE' },
      { id: 'mum_seg_14', name: 'Worli Sea Face Road', from: 'king_circle', to: 'worli_sea_link', distanceKm: 3.6, baseTrafficIndex: 0.58, underpassVulnerability: 0.4, drainageCapacity: 'GOOD', roadType: 'ARTERIAL' },
      { id: 'mum_seg_15', name: 'BKC-Bandra Link Road', from: 'bandra', to: 'bkc', distanceKm: 2.9, baseTrafficIndex: 0.6, underpassVulnerability: 0.35, drainageCapacity: 'GOOD', roadType: 'ARTERIAL' },
      { id: 'mum_seg_16', name: 'BKC-Kurla Corridor', from: 'bkc', to: 'kurla', distanceKm: 1.7, baseTrafficIndex: 0.68, underpassVulnerability: 0.45, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'mum_seg_17', name: 'Kurla-Sion Road 24', from: 'kurla', to: 'sion', distanceKm: 4.4, baseTrafficIndex: 0.78, underpassVulnerability: 0.9, drainageCapacity: 'POOR', roadType: 'CAUSEWAY' },
      { id: 'mum_seg_18', name: 'Bandra-Worli Sea Link', from: 'bandra', to: 'worli_sea_link', distanceKm: 5.6, baseTrafficIndex: 0.5, underpassVulnerability: 0.1, drainageCapacity: 'EXCELLENT', roadType: 'FLYOVER' },
    ],
  },

  coimbatore: {
    id: 'coimbatore',
    name: 'Coimbatore',
    state: 'Tamil Nadu',
    lat: 11.0168,
    lon: 76.9558,
    nodes: [
      { id: 'avinashi_flyover', name: 'Avinashi Road Flyover', lat: 11.03, lon: 77.028, elevationM: 402, floodProneNodeScore: 0.12 },
      { id: 'gandhipuram', name: 'Gandhipuram Bus Stand', lat: 11.0183, lon: 76.9658, elevationM: 398, floodProneNodeScore: 0.5 },
      { id: 'ukkadam', name: 'Ukkadam Tank Bund', lat: 10.994, lon: 76.965, elevationM: 394, floodProneNodeScore: 0.85 },
      { id: 'singanallur', name: 'Singanallur Junction', lat: 10.992, lon: 77.029, elevationM: 393, floodProneNodeScore: 0.7 },
      { id: 'peelamedu', name: 'Peelamedu Avinashi Rd', lat: 11.04, lon: 77.036, elevationM: 405, floodProneNodeScore: 0.35 },
      { id: 'lanka_corner', name: 'Lanka Corner Underpass', lat: 11.001, lon: 77.014, elevationM: 391, floodProneNodeScore: 0.95 },
      { id: 'townhall', name: 'Townhall Junction', lat: 11.002, lon: 76.963, elevationM: 396, floodProneNodeScore: 0.55 },
      { id: 'rs_puram', name: 'R.S. Puram Junction', lat: 11.005, lon: 76.958, elevationM: 397, floodProneNodeScore: 0.4 },
      { id: 'hope_college', name: 'Hope College Junction', lat: 11.027, lon: 77.005, elevationM: 400, floodProneNodeScore: 0.3 },
      { id: 'kalapatti', name: 'Kalapatti Junction', lat: 11.07, lon: 77.032, elevationM: 408, floodProneNodeScore: 0.4 },
      { id: 'saibaba_colony', name: 'Saibaba Colony', lat: 11.026, lon: 76.948, elevationM: 399, floodProneNodeScore: 0.35 },
      { id: 'ganapathy', name: 'Ganapathy Junction', lat: 11.058, lon: 76.97, elevationM: 401, floodProneNodeScore: 0.45 },
    ],
    segments: [
      { id: 'cbe_seg_01', name: 'Avinashi Road Elevated Strip', from: 'avinashi_flyover', to: 'hope_college', distanceKm: 2.6, baseTrafficIndex: 0.6, underpassVulnerability: 0.1, drainageCapacity: 'EXCELLENT', roadType: 'FLYOVER' },
      { id: 'cbe_seg_02', name: 'Avinashi Rd Peelamedu Stretch', from: 'avinashi_flyover', to: 'peelamedu', distanceKm: 2.0, baseTrafficIndex: 0.64, underpassVulnerability: 0.3, drainageCapacity: 'GOOD', roadType: 'ARTERIAL' },
      { id: 'cbe_seg_03', name: 'Hope College 100ft Road', from: 'hope_college', to: 'gandhipuram', distanceKm: 4.2, baseTrafficIndex: 0.72, underpassVulnerability: 0.45, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'cbe_seg_04', name: 'Trichy Rd Hope Stretch', from: 'hope_college', to: 'singanallur', distanceKm: 4.0, baseTrafficIndex: 0.66, underpassVulnerability: 0.5, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'cbe_seg_05', name: 'Peelamedu-Kalapatti Rd', from: 'peelamedu', to: 'kalapatti', distanceKm: 3.6, baseTrafficIndex: 0.58, underpassVulnerability: 0.4, drainageCapacity: 'GOOD', roadType: 'SURFACE' },
      { id: 'cbe_seg_06', name: 'Gandhipuram-Ganapathy Rd', from: 'gandhipuram', to: 'ganapathy', distanceKm: 4.6, baseTrafficIndex: 0.62, underpassVulnerability: 0.4, drainageCapacity: 'GOOD', roadType: 'SURFACE' },
      { id: 'cbe_seg_07', name: '100ft Rd Cross Cut Link', from: 'gandhipuram', to: 'rs_puram', distanceKm: 2.4, baseTrafficIndex: 0.7, underpassVulnerability: 0.45, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'cbe_seg_08', name: 'RS Puram-Townhall Rd', from: 'rs_puram', to: 'townhall', distanceKm: 1.2, baseTrafficIndex: 0.68, underpassVulnerability: 0.4, drainageCapacity: 'MODERATE', roadType: 'SURFACE' },
      { id: 'cbe_seg_09', name: 'Townhall-Ukkadam Rd', from: 'townhall', to: 'ukkadam', distanceKm: 1.6, baseTrafficIndex: 0.7, underpassVulnerability: 0.6, drainageCapacity: 'POOR', roadType: 'ARTERIAL' },
      { id: 'cbe_seg_10', name: 'Lanka Corner Railway Underpass', from: 'townhall', to: 'lanka_corner', distanceKm: 5.2, baseTrafficIndex: 0.72, underpassVulnerability: 0.95, drainageCapacity: 'POOR', roadType: 'SUBWAY_UNDERPASS' },
      { id: 'cbe_seg_11', name: 'Ukkadam Tank Bund Road', from: 'ukkadam', to: 'lanka_corner', distanceKm: 5.0, baseTrafficIndex: 0.68, underpassVulnerability: 0.85, drainageCapacity: 'POOR', roadType: 'CAUSEWAY' },
      { id: 'cbe_seg_12', name: 'Ukkadam Bypass West', from: 'ukkadam', to: 'saibaba_colony', distanceKm: 4.4, baseTrafficIndex: 0.56, underpassVulnerability: 0.4, drainageCapacity: 'GOOD', roadType: 'SURFACE' },
      { id: 'cbe_seg_13', name: 'Singanallur Trichy Rd Stretch', from: 'singanallur', to: 'lanka_corner', distanceKm: 1.9, baseTrafficIndex: 0.66, underpassVulnerability: 0.7, drainageCapacity: 'POOR', roadType: 'ARTERIAL' },
      { id: 'cbe_seg_14', name: 'Avinashi Rd Singanallur Stretch', from: 'singanallur', to: 'avinashi_flyover', distanceKm: 4.4, baseTrafficIndex: 0.74, underpassVulnerability: 0.5, drainageCapacity: 'MODERATE', roadType: 'ARTERIAL' },
      { id: 'cbe_seg_15', name: 'Saibaba Colony-Ganapathy Rd', from: 'saibaba_colony', to: 'ganapathy', distanceKm: 3.8, baseTrafficIndex: 0.6, underpassVulnerability: 0.4, drainageCapacity: 'GOOD', roadType: 'SURFACE' },
      { id: 'cbe_seg_16', name: 'Ganapathy-Kalapatti Rd', from: 'ganapathy', to: 'kalapatti', distanceKm: 4.2, baseTrafficIndex: 0.6, underpassVulnerability: 0.45, drainageCapacity: 'GOOD', roadType: 'SURFACE' },
      { id: 'cbe_seg_17', name: 'RS Puram-Hope College Cross', from: 'rs_puram', to: 'hope_college', distanceKm: 3.4, baseTrafficIndex: 0.64, underpassVulnerability: 0.4, drainageCapacity: 'GOOD', roadType: 'ARTERIAL' },
      { id: 'cbe_seg_18', name: 'West Boulevard Link', from: 'saibaba_colony', to: 'townhall', distanceKm: 3.9, baseTrafficIndex: 0.58, underpassVulnerability: 0.4, drainageCapacity: 'GOOD', roadType: 'SURFACE' },
    ],
  },
};

export const CITY_ORDER: CityId[] = ['bengaluru', 'chennai', 'mumbai', 'coimbatore'];

export function getNetwork(cityId: CityId): CityNetwork {
  return CITIES[cityId];
}

export function getNode(network: CityNetwork, nodeId: string): CityNode {
  const node = network.nodes.find((n) => n.id === nodeId);
  if (!node) {
    throw new Error(`Unknown node "${nodeId}" in network "${network.id}"`);
  }
  return node;
}

export function getSegment(network: CityNetwork, segmentId: string): RoadSegment {
  const segment = network.segments.find((s) => s.id === segmentId);
  if (!segment) {
    throw new Error(`Unknown segment "${segmentId}" in network "${network.id}"`);
  }
  return segment;
}
