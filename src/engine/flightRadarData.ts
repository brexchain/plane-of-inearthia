/**
 * Pure Flight Radar math, global airport hub directory, and deterministic 1,400-flight
 * 24-hour global wave schedule. All paths are computed as exact 3D unit-sphere SLERP
 * great circles on the globe, then projected to the flat azimuthal-equidistant plane
 * via projection.ts so polar crossings remain mathematically true through the morph.
 */
import type { FlightPhase, LatLon, RadarAircraft } from '../types/earth.ts';
import { clamp, DEG, KM_PER_UNIT, RAD, bearingDeg, flatChordKm, greatCircleKm } from './projection.ts';
import { compareJetRoute, jetWindAt, type JetRouteComparison, type JetWindSample } from './jetStreamData.ts';
import { seabedDisplacementFactor, surfaceElevationForMode } from './vehicleLod.ts';

export const DAILY_FLIGHT_COUNT = 1400;
export const SECONDS_PER_DAY = 86400;
export const POLAR_LAT_DEG = 66.5;
export const FLIGHT_EXAG_MIN = 1;
export const FLIGHT_EXAG_MAX = 500;
export const DEFAULT_FLIGHT_EXAG = 100;
export const TERRAIN_SYNC_EXAG_MAX = 500;
export const FLIGHT_EXAG_PRESETS = [
  { id: 1, label: '1× True' },
  { id: 32, label: '32×' },
  { id: 100, label: '100×' },
  { id: 200, label: '200×' },
  { id: 350, label: '350×' },
  { id: 500, label: '500× Max' },
] as const;

export const WAVE_SPEED_PRESETS = [
  { id: 1, label: '1×' },
  { id: 10, label: '10×' },
  { id: 60, label: '60×' },
  { id: 300, label: '300×' },
  { id: 900, label: '900×' },
  { id: 3600, label: '3600×' },
] as const;

/** Exact true altitude above sea level (m) scaled by vertical exaggeration into world units. */
export const flightHeightUnits = (altM: number, exag: number): number =>
  (Math.max(0, altM) / 1000 / KM_PER_UNIT) * clamp(exag, FLIGHT_EXAG_MIN, FLIGHT_EXAG_MAX);

/** Terrain relief exaggeration tracks the slider all the way from 1× up to 500×. */
export const terrainSyncExag = (flightExag: number): number =>
  clamp(flightExag, FLIGHT_EXAG_MIN, TERRAIN_SYNC_EXAG_MAX);

/** Rendered surface elevation in world units matching earthSurface.ts vertex displacement. */
export function terrainHeightUnits(elevM: number, drainWater: boolean, exag: number): number {
  const e = terrainSyncExag(exag);
  const hM = surfaceElevationForMode(elevM, drainWater);
  const dispM = hM < 0 ? hM * seabedDisplacementFactor(drainWater) : hM;
  return (dispM / 1000 / KM_PER_UNIT) * e;
}

/**
 * Scale factor matching spatial-averaged DEM mountain heights (where Mount Everest averages ~5,093–5,814 m
 * on the 20 km grid vs 8,849 m true summit), so commercial jets at FL350–FL390 fly at their true
 * relative proportion (~15–28% higher than Himalayan peaks) instead of towering above them.
 */
export const DEM_PEAK_SCALE = 0.58;

/**
 * Radar plane altitude and ground stem anchor in world units scaled by exaggeration.
 * Keeps every aircraft at its true relative height above the exaggerated ground (never clipping
 * through mountains) while dropping its stem down to the exact surface (including drained trenches).
 */
export function flightRenderAltUnits(
  altM: number,
  groundElevM: number,
  drainWater: boolean,
  exag: number,
  minClearanceU = 0.012,
  terrainPeakScale = 1,
): { planeU: number; groundU: number } {
  const groundU = terrainHeightUnits(groundElevM, drainWater, exag);
  const mslPlaneU = flightHeightUnits(altM * terrainPeakScale, exag);
  const landSurfaceU = terrainHeightUnits(Math.max(0, groundElevM), drainWater, exag);
  const planeU = Math.max(landSurfaceU + minClearanceU, mslPlaneU);
  return { planeU, groundU };
}

/** Exact 3D unit-sphere coordinates (same frame as projection.ts: +Y north, +Z lon 0, +X lon 90E). */
export function latLonToUnitVec(lat: number, lon: number, out: [number, number, number]): [number, number, number] {
  const la = lat * RAD;
  const lo = lon * RAD;
  const cl = Math.cos(la);
  out[0] = cl * Math.sin(lo);
  out[1] = Math.sin(la);
  out[2] = cl * Math.cos(lo);
  return out;
}

/**
 * Exact 3D unit-sphere SLERP great-circle interpolation.
 * Unlike bearing/destination or linear lat/lon, this has zero singularity at the North Pole (lat = 90°),
 * South Pole (lat = -90°), or antimeridian (±180°).
 */
export function slerpGreatCircle(a: LatLon, b: LatLon, t: number, out: LatLon = { lat: 0, lon: 0 }): LatLon {
  const u = clamp(t, 0, 1);
  if (u <= 0) { out.lat = a.lat; out.lon = a.lon; return out; }
  if (u >= 1) { out.lat = b.lat; out.lon = b.lon; return out; }
  const ax = Math.cos(a.lat * RAD) * Math.sin(a.lon * RAD);
  const ay = Math.sin(a.lat * RAD);
  const az = Math.cos(a.lat * RAD) * Math.cos(a.lon * RAD);
  const bx = Math.cos(b.lat * RAD) * Math.sin(b.lon * RAD);
  const by = Math.sin(b.lat * RAD);
  const bz = Math.cos(b.lat * RAD) * Math.cos(b.lon * RAD);
  const dot = clamp(ax * bx + ay * by + az * bz, -1, 1);
  const omega = Math.acos(dot);
  let x: number; let y: number; let z: number;
  if (omega < 1e-6) {
    x = ax + (bx - ax) * u;
    y = ay + (by - ay) * u;
    z = az + (bz - az) * u;
  } else {
    const sinOm = Math.sin(omega);
    const wa = Math.sin((1 - u) * omega) / sinOm;
    const wb = Math.sin(u * omega) / sinOm;
    x = wa * ax + wb * bx;
    y = wa * ay + wb * by;
    z = wa * az + wb * bz;
  }
  const len = Math.hypot(x, y, z) || 1;
  out.lat = Math.asin(clamp(y / len, -1, 1)) * DEG;
  out.lon = Math.atan2(x, z) * DEG;
  return out;
}

/** SLERP directly from precomputed unit vectors (zero trig for endpoints — fast for 1,400 aircraft per frame). */
export function slerpUnitVecs(
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  omega: number, sinOm: number,
  t: number, out: LatLon,
): LatLon {
  const u = clamp(t, 0, 1);
  let x: number; let y: number; let z: number;
  if (omega < 1e-6 || sinOm < 1e-7) {
    x = ax + (bx - ax) * u;
    y = ay + (by - ay) * u;
    z = az + (bz - az) * u;
  } else {
    const wa = Math.sin((1 - u) * omega) / sinOm;
    const wb = Math.sin(u * omega) / sinOm;
    x = wa * ax + wb * bx;
    y = wa * ay + wb * by;
    z = wa * az + wb * bz;
  }
  const len = Math.hypot(x, y, z) || 1;
  out.lat = Math.asin(clamp(y / len, -1, 1)) * DEG;
  out.lon = Math.atan2(x, z) * DEG;
  return out;
}

/** Maximum latitude reached along the exact great-circle arc from a to b. */
export function maxGreatCircleLat(a: LatLon, b: LatLon): number {
  let maxLat = Math.max(a.lat, b.lat);
  const tmp: LatLon = { lat: 0, lon: 0 };
  for (let i = 1; i < 32; i++) {
    slerpGreatCircle(a, b, i / 32, tmp);
    if (tmp.lat > maxLat) maxLat = tmp.lat;
  }
  // Refine around the peak with a ternary search for sub-0.01° accuracy near the North Pole
  let lo = 0; let hi = 1;
  for (let i = 0; i < 16; i++) {
    const m1 = lo + (hi - lo) / 3;
    const m2 = hi - (hi - lo) / 3;
    const l1 = slerpGreatCircle(a, b, m1, tmp).lat;
    const l2 = slerpGreatCircle(a, b, m2, tmp).lat;
    if (l1 < l2) lo = m1; else hi = m2;
  }
  const peak = slerpGreatCircle(a, b, (lo + hi) * 0.5, tmp).lat;
  return Math.max(maxLat, peak);
}

/** Realistic vertical flight profile: climb -> step-cruise -> descent, in metres MSL. */
export function flightAltitudeAtProgress(
  progress: number,
  distanceKm: number,
  cruiseAltM: number,
  originElevM = 0,
  destElevM = 0,
): { altM: number; phase: FlightPhase; verticalRateMs: number } {
  const p = clamp(progress, 0, 1);
  if (p <= 0 || p >= 1) {
    return { altM: p <= 0 ? originElevM : destElevM, phase: 'ground', verticalRateMs: 0 };
  }
  // Climb/descent span ~190 km on long-haul, clamped for short hops
  const climbFrac = clamp(190 / Math.max(400, distanceKm), 0.03, 0.22);
  const descFrac = clamp(220 / Math.max(400, distanceKm), 0.04, 0.25);
  if (p < climbFrac) {
    const u = p / climbFrac;
    const ease = 1 - (1 - u) * (1 - u); // steeper initial climb, levels off approaching TOC
    return { altM: originElevM + (cruiseAltM - originElevM) * ease, phase: 'climb', verticalRateMs: 11 * (1 - u * 0.7) };
  }
  if (p > 1 - descFrac) {
    const u = (1 - p) / descFrac;
    const topAlt = distanceKm > 6500 ? cruiseAltM + 610 : cruiseAltM;
    const ease = u * u * (3 - 2 * u);
    return { altM: destElevM + (topAlt - destElevM) * ease, phase: 'descent', verticalRateMs: -9.5 * (0.3 + 0.7 * u) };
  }
  // Ultra-long-haul step climb (+2,000 ft / 610 m) once past 60% fuel burn
  if (distanceKm > 6500) {
    const step = clamp((p - 0.58) / 0.05, 0, 1);
    return { altM: cruiseAltM + 610 * step, phase: step > 0 && step < 1 ? 'climb' : 'cruise', verticalRateMs: step > 0 && step < 1 ? 2.5 : 0 };
  }
  return { altM: cruiseAltM, phase: 'cruise', verticalRateMs: 0 };
}

export interface RadarHub extends LatLon {
  iata: string;
  city: string;
  country: string;
  cc: string;
  elevM: number;
  weight: number;
  /** Offset from UTC in hours for realistic diurnal departure waves. */
  tzOffsetH: number;
  featured?: boolean;
}

const h = (
  iata: string, city: string, country: string, cc: string,
  lat: number, lon: number, elevM: number, tzOffsetH: number, weight: number, featured = false,
): RadarHub => ({ iata, city, country, cc, lat, lon, elevM, tzOffsetH, weight, featured });

export const RADAR_HUBS: readonly RadarHub[] = [
  // Featured global + polar hubs
  h('JFK', 'New York', 'United States', 'US', 40.6398, -73.7789, 4, -5, 10, true),
  h('LHR', 'London', 'United Kingdom', 'GB', 51.4706, -0.4619, 25, 0, 10, true),
  h('DXB', 'Dubai', 'UAE', 'AE', 25.2528, 55.3644, 19, 4, 10, true),
  h('SIN', 'Singapore', 'Singapore', 'SG', 1.3592, 103.9894, 7, 8, 9, true),
  h('HND', 'Tokyo', 'Japan', 'JP', 35.5523, 139.78, 11, 9, 9, true),
  h('LAX', 'Los Angeles', 'United States', 'US', 33.9425, -118.4081, 38, -8, 9, true),
  h('SFO', 'San Francisco', 'United States', 'US', 37.619, -122.3748, 4, -8, 8, true),
  h('FRA', 'Frankfurt', 'Germany', 'DE', 50.0333, 8.5706, 111, 1, 8, true),
  h('HKG', 'Hong Kong', 'China', 'HK', 22.308, 113.9185, 9, 8, 8, true),
  h('SYD', 'Sydney', 'Australia', 'AU', -33.9461, 151.1772, 6, 11, 7, true),
  h('ORD', 'Chicago', 'United States', 'US', 41.9742, -87.9073, 205, -6, 8, true),
  h('DEL', 'Delhi', 'India', 'IN', 28.5562, 77.1, 237, 5.5, 8, true),
  h('DOH', 'Doha', 'Qatar', 'QA', 25.2731, 51.6081, 4, 3, 7, true),
  h('ANC', 'Anchorage', 'United States', 'US', 61.1744, -149.9964, 46, -9, 5, true),
  h('KEF', 'Reykjavík', 'Iceland', 'IS', 63.985, -22.6056, 52, 0, 5, true),
  h('SCL', 'Santiago', 'Chile', 'CL', -33.393, -70.7858, 474, -3, 5, true),
  // Additional major global hubs
  h('EWR', 'Newark', 'United States', 'US', 40.6895, -74.1745, 5, -5, 6),
  h('ATL', 'Atlanta', 'United States', 'US', 33.6407, -84.4277, 313, -5, 8),
  h('DFW', 'Dallas', 'United States', 'US', 32.8998, -97.0403, 185, -6, 7),
  h('DEN', 'Denver', 'United States', 'US', 39.8561, -104.6737, 1655, -7, 6),
  h('SEA', 'Seattle', 'United States', 'US', 47.4502, -122.3088, 132, -8, 6),
  h('MIA', 'Miami', 'United States', 'US', 25.7959, -80.287, 2, -5, 6),
  h('YYZ', 'Toronto', 'Canada', 'CA', 43.6777, -79.6248, 173, -5, 6),
  h('YVR', 'Vancouver', 'Canada', 'CA', 49.1967, -123.1815, 4, -8, 5),
  h('MEX', 'Mexico City', 'Mexico', 'MX', 19.4363, -99.0721, 2230, -6, 6),
  h('GRU', 'São Paulo', 'Brazil', 'BR', -23.4356, -46.4731, 750, -3, 7),
  h('EZE', 'Buenos Aires', 'Argentina', 'AR', -34.8222, -58.5358, 20, -3, 5),
  h('BOG', 'Bogotá', 'Colombia', 'CO', 4.7016, -74.1469, 2548, -5, 4),
  h('PUQ', 'Punta Arenas', 'Chile', 'CL', -53.0026, -70.8546, 42, -3, 2),
  h('CDG', 'Paris', 'France', 'FR', 49.0097, 2.5479, 119, 1, 9),
  h('AMS', 'Amsterdam', 'Netherlands', 'NL', 52.3105, 4.7683, -3, 1, 8),
  h('MAD', 'Madrid', 'Spain', 'ES', 40.4936, -3.5668, 610, 1, 7),
  h('VIE', 'Vienna', 'Austria', 'AT', 48.1103, 16.5697, 183, 1, 5),
  h('ZRH', 'Zurich', 'Switzerland', 'CH', 47.4647, 8.5492, 432, 1, 5),
  h('FCO', 'Rome', 'Italy', 'IT', 41.8003, 12.2389, 5, 1, 6),
  h('IST', 'Istanbul', 'Turkey', 'TR', 41.2753, 28.7519, 99, 3, 8),
  h('OSL', 'Oslo', 'Norway', 'NO', 60.1939, 11.1004, 208, 1, 4),
  h('ARN', 'Stockholm', 'Sweden', 'SE', 59.6498, 17.9238, 42, 1, 4),
  h('HEL', 'Helsinki', 'Finland', 'FI', 60.3172, 24.9633, 55, 2, 5),
  h('CAI', 'Cairo', 'Egypt', 'EG', 30.1219, 31.4056, 116, 2, 5),
  h('ADD', 'Addis Ababa', 'Ethiopia', 'ET', 8.9779, 38.7993, 2334, 3, 5),
  h('NBO', 'Nairobi', 'Kenya', 'KE', -1.3192, 36.9278, 1624, 3, 4),
  h('LOS', 'Lagos', 'Nigeria', 'NG', 6.5774, 3.3212, 41, 1, 4),
  h('JNB', 'Johannesburg', 'South Africa', 'ZA', -26.1392, 28.246, 1694, 2, 6),
  h('CPT', 'Cape Town', 'South Africa', 'ZA', -33.9648, 18.6017, 46, 2, 4),
  h('BOM', 'Mumbai', 'India', 'IN', 19.0896, 72.8656, 11, 5.5, 6),
  h('BKK', 'Bangkok', 'Thailand', 'TH', 13.69, 100.7501, 2, 7, 7),
  h('KUL', 'Kuala Lumpur', 'Malaysia', 'MY', 2.7456, 101.7099, 21, 8, 5),
  h('CGK', 'Jakarta', 'Indonesia', 'ID', -6.1256, 106.6559, 10, 7, 5),
  h('MNL', 'Manila', 'Philippines', 'PH', 14.5086, 121.0198, 23, 8, 5),
  h('TPE', 'Taipei', 'Taiwan', 'TW', 25.0777, 121.2328, 33, 8, 6),
  h('PEK', 'Beijing', 'China', 'CN', 40.0799, 116.6031, 35, 8, 8),
  h('PVG', 'Shanghai', 'China', 'CN', 31.1443, 121.8083, 4, 8, 8),
  h('ICN', 'Seoul', 'South Korea', 'KR', 37.4602, 126.4407, 7, 9, 8),
  h('NRT', 'Tokyo Narita', 'Japan', 'JP', 35.7647, 140.3864, 43, 9, 7),
  h('PER', 'Perth', 'Australia', 'AU', -31.9403, 115.9669, 20, 8, 5),
  h('MEL', 'Melbourne', 'Australia', 'AU', -37.669, 144.841, 132, 11, 5),
  h('AKL', 'Auckland', 'New Zealand', 'NZ', -37.0081, 174.7917, 7, 13, 6, true),
];

export const FEATURED_HUBS: readonly RadarHub[] = RADAR_HUBS.filter((x) => x.featured);
export const HUB_BY_IATA: Readonly<Record<string, RadarHub>> = Object.fromEntries(RADAR_HUBS.map((x) => [x.iata, x]));

/** Real-world polar & iconic ultra-long-haul / jet-stream routes guaranteed in the 24h Day set. */
const PINNED_PAIRS: readonly [string, string, string, string, string][] = [
  ['DXB', 'SFO', 'UAE', 'Emirates', 'A388'],
  ['SFO', 'DXB', 'UAE', 'Emirates', 'A388'],
  ['SIN', 'JFK', 'SIA', 'Singapore Airlines', 'A359'],
  ['JFK', 'SIN', 'SIA', 'Singapore Airlines', 'A359'],
  ['DXB', 'LAX', 'UAE', 'Emirates', 'A388'],
  ['LAX', 'DXB', 'UAE', 'Emirates', 'A388'],
  ['HKG', 'JFK', 'CPA', 'Cathay Pacific', 'A35K'],
  ['JFK', 'HKG', 'CPA', 'Cathay Pacific', 'A35K'],
  ['PEK', 'EWR', 'CCA', 'Air China', 'B789'],
  ['DOH', 'LAX', 'QTR', 'Qatar Airways', 'A35K'],
  ['DEL', 'SFO', 'AIC', 'Air India', 'B77W'],
  ['ORD', 'HKG', 'UAL', 'United Airlines', 'B77W'],
  ['HND', 'LHR', 'ANA', 'All Nippon Airways', 'B77W'],
  ['ICN', 'JFK', 'KAL', 'Korean Air', 'A359'],
  ['PER', 'LHR', 'QFA', 'Qantas', 'B789'],
  ['SYD', 'SCL', 'QFA', 'Qantas', 'B789'],
  ['SCL', 'SYD', 'LAN', 'LATAM', 'B789'],
  ['SCL', 'AKL', 'LAN', 'LATAM', 'B789'],
  ['AKL', 'SCL', 'ANZ', 'Air New Zealand', 'B789'],
  ['SCL', 'MEL', 'LAN', 'LATAM', 'B789'],
  ['MEL', 'SCL', 'QFA', 'Qantas', 'B789'],
  ['JFK', 'LHR', 'BAW', 'British Airways', 'A35K'],
  ['LHR', 'JFK', 'BAW', 'British Airways', 'B77W'],
  ['HND', 'LAX', 'ANA', 'All Nippon Airways', 'B77W'],
  ['LAX', 'HND', 'UAL', 'United Airlines', 'B789'],
  ['SYD', 'JNB', 'QFA', 'Qantas', 'A388'],
  ['DXB', 'AKL', 'UAE', 'Emirates', 'A388'],
  ['AKL', 'DOH', 'QTR', 'Qatar Airways', 'A35K'],
  ['VIE', 'NRT', 'AUA', 'Austrian Airlines', 'B772'],
  ['FRA', 'CPT', 'DLH', 'Lufthansa', 'A343'],
  ['ANC', 'HND', 'FDX', 'FedEx Express', 'B77F'],
  ['LHR', 'KEF', 'ICE', 'Icelandair', 'B38M'],
  ['SCL', 'PUQ', 'LAN', 'LATAM', 'A321'],
  ['JFK', 'DEL', 'AIC', 'Air India', 'A359'],
];

const AIRLINES: readonly { code: string; name: string; fleets: readonly string[] }[] = [
  { code: 'DLH', name: 'Lufthansa', fleets: ['A359', 'B748', 'A321', 'A333'] },
  { code: 'BAW', name: 'British Airways', fleets: ['A35K', 'B789', 'B77W', 'A388'] },
  { code: 'UAE', name: 'Emirates', fleets: ['A388', 'B77W', 'A359'] },
  { code: 'QTR', name: 'Qatar Airways', fleets: ['A35K', 'B77W', 'B789', 'A388'] },
  { code: 'SIA', name: 'Singapore Airlines', fleets: ['A359', 'B77W', 'A388', 'B78X'] },
  { code: 'UAL', name: 'United Airlines', fleets: ['B789', 'B77W', 'B764', 'A321'] },
  { code: 'DAL', name: 'Delta Air Lines', fleets: ['A359', 'A339', 'B763', 'A321'] },
  { code: 'AAL', name: 'American Airlines', fleets: ['B77W', 'B789', 'B788', 'A321'] },
  { code: 'AFR', name: 'Air France', fleets: ['A359', 'B77W', 'B789', 'A332'] },
  { code: 'KLM', name: 'KLM', fleets: ['B78X', 'B77W', 'A333', 'B738'] },
  { code: 'THY', name: 'Turkish Airlines', fleets: ['A359', 'B789', 'B77W', 'A321'] },
  { code: 'ANA', name: 'All Nippon Airways', fleets: ['B77W', 'B789', 'B78X', 'A321'] },
  { code: 'JAL', name: 'Japan Airlines', fleets: ['A35K', 'B77W', 'B789', 'B763'] },
  { code: 'CPA', name: 'Cathay Pacific', fleets: ['A35K', 'A359', 'B77W', 'A333'] },
  { code: 'KAL', name: 'Korean Air', fleets: ['A359', 'B77W', 'B789', 'A333'] },
  { code: 'QFA', name: 'Qantas', fleets: ['B789', 'A388', 'A333', 'B738'] },
  { code: 'AIC', name: 'Air India', fleets: ['A359', 'B77W', 'B788', 'A320'] },
  { code: 'CCA', name: 'Air China', fleets: ['B789', 'A359', 'B748', 'B77W'] },
  { code: 'ETH', name: 'Ethiopian Airlines', fleets: ['A359', 'B789', 'B77L', 'B738'] },
  { code: 'LAN', name: 'LATAM', fleets: ['B789', 'B763', 'A321', 'A320'] },
  { code: 'AUA', name: 'Austrian Airlines', fleets: ['B772', 'B789', 'A320'] },
  { code: 'SWR', name: 'Swiss', fleets: ['B77W', 'A343', 'A333', 'A223'] },
  { code: 'FIN', name: 'Finnair', fleets: ['A359', 'A333', 'A321'] },
  { code: 'ICE', name: 'Icelandair', fleets: ['B38M', 'B763', 'B752'] },
];

export interface DayFlightDef {
  index: number;
  id: string;
  callsign: string;
  airline: string;
  aircraftType: string;
  from: RadarHub;
  to: RadarHub;
  /** Precomputed unit-sphere vectors & central angle for fast SLERP */
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
  omega: number; sinOm: number;
  distanceKm: number;
  flatChordKm: number;
  maxLatDeg: number;
  isPolar: boolean;
  cruiseKmh: number;
  cruiseAltM: number;
  departSec: number;
  durationSec: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeDayFlight(
  index: number,
  from: RadarHub,
  to: RadarHub,
  callsign: string,
  airline: string,
  aircraftType: string,
  cruiseKmh: number,
  cruiseAltM: number,
  departSec: number,
): DayFlightDef {
  const va = latLonToUnitVec(from.lat, from.lon, [0, 0, 0]);
  const vb = latLonToUnitVec(to.lat, to.lon, [0, 0, 0]);
  const dot = clamp(va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2], -1, 1);
  const omega = Math.acos(dot);
  const distanceKm = greatCircleKm(from, to);
  const chordKm = flatChordKm(from, to);
  const maxLatDeg = maxGreatCircleLat(from, to);
  const durationSec = Math.max(1800, (distanceKm / cruiseKmh + 0.45) * 3600);
  return {
    index,
    id: `day-${String(index).padStart(4, '0')}`,
    callsign,
    airline,
    aircraftType,
    from,
    to,
    ax: va[0], ay: va[1], az: va[2],
    bx: vb[0], by: vb[1], bz: vb[2],
    omega,
    sinOm: Math.sin(omega),
    distanceKm,
    flatChordKm: chordKm,
    maxLatDeg,
    isPolar: maxLatDeg >= POLAR_LAT_DEG,
    cruiseKmh,
    cruiseAltM,
    departSec: ((departSec % SECONDS_PER_DAY) + SECONDS_PER_DAY) % SECONDS_PER_DAY,
    durationSec,
  };
}

function buildDaySchedule(): DayFlightDef[] {
  const rng = mulberry32(20261225);
  const totalWeight = RADAR_HUBS.reduce((s, x) => s + x.weight, 0);
  const pickHub = (): RadarHub => {
    let r = rng() * totalWeight;
    for (const hub of RADAR_HUBS) {
      r -= hub.weight;
      if (r <= 0) return hub;
    }
    return RADAR_HUBS[0]!;
  };

  const list: DayFlightDef[] = [];
  const usedCallsigns = new Set<string>();
  const uniqueCallsign = (prefix: string): string => {
    for (let attempt = 0; attempt < 20; attempt++) {
      const n = 10 + Math.floor(rng() * 980);
      const cs = `${prefix}${n}`;
      if (!usedCallsigns.has(cs)) { usedCallsigns.add(cs); return cs; }
    }
    const cs = `${prefix}${1000 + list.length}`;
    usedCallsigns.add(cs);
    return cs;
  };

  // Seed iconic polar & ultra-long-haul pairs first, staggered so several are airborne at every hour
  PINNED_PAIRS.forEach(([f, t, code, name, fleet], i) => {
    const from = HUB_BY_IATA[f]!;
    const to = HUB_BY_IATA[t]!;
    const d = greatCircleKm(from, to);
    const cruiseAltM = d > 9000 ? 11582 + (i % 4) * 305 : d > 3500 ? 10668 + (i % 4) * 305 : 9754 + (i % 3) * 305;
    const departSec = ((i * 3600 * 1.15) + 900) % SECONDS_PER_DAY;
    list.push(makeDayFlight(list.length, from, to, uniqueCallsign(code), name, fleet, 880 + (i % 5) * 12, cruiseAltM, departSec));
  });

  // Fill up to exactly 1,400 flights with weighted diurnal waves (peaks at 08:00–12:00 & 17:00–22:00 local time)
  while (list.length < DAILY_FLIGHT_COUNT) {
    const from = pickHub();
    let to = pickHub();
    for (let k = 0; k < 8 && (to.iata === from.iata || greatCircleKm(from, to) < 350); k++) to = pickHub();
    if (to.iata === from.iata) continue;
    const d = greatCircleKm(from, to);
    const al = AIRLINES[Math.floor(rng() * AIRLINES.length)]!;
    const fleet = al.fleets[Math.floor(rng() * al.fleets.length)]!;
    // Realistic cruise altitude by route length (FL290 short-haul to FL410 ultra-long-haul)
    const baseFt = d < 1200 ? 29000 + Math.floor(rng() * 5) * 1000
      : d < 4000 ? 33000 + Math.floor(rng() * 6) * 1000
        : d < 9000 ? 35000 + Math.floor(rng() * 6) * 1000
          : 36000 + Math.floor(rng() * 5) * 1000;
    const cruiseAltM = Math.round(baseFt * 0.3048);
    const cruiseKmh = d < 1200 ? 780 + rng() * 60 : 855 + rng() * 75;
    // Bi-modal local departure wave around morning & evening peaks
    const morningPeak = rng() < 0.52;
    const localHour = morningPeak
      ? 9.5 + (rng() - 0.5) * 6.5
      : 19.5 + (rng() - 0.5) * 7.0;
    const utcHour = ((localHour - from.tzOffsetH) % 24 + 24) % 24;
    const departSec = utcHour * 3600;
    list.push(makeDayFlight(list.length, from, to, uniqueCallsign(al.code), al.name, fleet, cruiseKmh, cruiseAltM, departSec));
  }
  return list;
}

export const DAY_FLIGHTS: readonly DayFlightDef[] = buildDaySchedule();

const _tmpA: LatLon = { lat: 0, lon: 0 };
const _tmpB: LatLon = { lat: 0, lon: 0 };

/**
 * Evaluate a scheduled flight at `waveTimeSec` (0..86400 UTC).
 * Flights wrap seamlessly across midnight so the 24-hour wave clock is continuous.
 * Writes into `out` when provided to keep the render loop allocation-free.
 */
export function sampleDayFlight(f: DayFlightDef, waveTimeSec: number, out: RadarAircraft): RadarAircraft {
  const now = ((waveTimeSec % SECONDS_PER_DAY) + SECONDS_PER_DAY) % SECONDS_PER_DAY;
  let elapsed = now - f.departSec;
  if (elapsed < 0) elapsed += SECONDS_PER_DAY;
  // Every route repeats smoothly if elapsed > durationSec (keeps ~500–750 airborne across the globe during waves)
  const rawProgress = elapsed / f.durationSec;
  const active = rawProgress >= 0 && rawProgress <= 1;
  const p = active ? rawProgress : 0;

  slerpUnitVecs(f.ax, f.ay, f.az, f.bx, f.by, f.bz, f.omega, f.sinOm, p, _tmpA);
  const eps = 0.002;
  const pNext = Math.min(1, p + eps);
  const pPrev = Math.max(0, p - eps);
  const hdg = p < 1
    ? bearingDeg(_tmpA, slerpUnitVecs(f.ax, f.ay, f.az, f.bx, f.by, f.bz, f.omega, f.sinOm, pNext, _tmpB))
    : bearingDeg(slerpUnitVecs(f.ax, f.ay, f.az, f.bx, f.by, f.bz, f.omega, f.sinOm, pPrev, _tmpB), _tmpA);

  const prof = active
    ? flightAltitudeAtProgress(p, f.distanceKm, f.cruiseAltM, f.from.elevM, f.to.elevM)
    : { altM: f.from.elevM, phase: 'ground' as FlightPhase, verticalRateMs: 0 };

  const headingClean = Number.isFinite(hdg) ? hdg : 0;
  const wind = active && prof.phase === 'cruise' ? jetWindAt(_tmpA.lat, _tmpA.lon, headingClean) : null;
  const windDelta = wind ? wind.tailwindKmh * 0.85 : 0;
  const speedKmh = !active ? 0
    : prof.phase === 'climb' ? f.cruiseKmh * 0.72
      : prof.phase === 'descent' ? f.cruiseKmh * 0.68
        : clamp(f.cruiseKmh + windDelta, 640, 1180);

  out.id = f.id;
  out.callsign = f.callsign;
  out.airline = f.airline;
  out.aircraftType = f.aircraftType;
  out.from = f.from.iata;
  out.to = f.to.iata;
  out.fromCity = f.from.city;
  out.toCity = f.to.city;
  out.source = 'day24h';
  out.lat = _tmpA.lat;
  out.lon = _tmpA.lon;
  out.altM = prof.altM;
  out.speedKmh = speedKmh;
  out.headingDeg = Number.isFinite(hdg) ? hdg : 0;
  out.verticalRateMs = prof.verticalRateMs;
  out.phase = prof.phase;
  out.progress = p;
  out.distanceKm = f.distanceKm;
  out.remainingKm = Math.max(0, f.distanceKm * (1 - p));
  out.flatChordKm = f.flatChordKm;
  out.maxLatDeg = f.maxLatDeg;
  out.isPolar = f.isPolar;
  out.originCountry = f.from.country;
  return out;
}

/** Generate a dense exact unit-sphere SLERP polyline with extra resolution near polar crossings. */
export function buildGreatCircleTrack(a: LatLon, b: LatLon, segments = 96): LatLon[] {
  const out: LatLon[] = [];
  for (let i = 0; i <= segments; i++) {
    out.push(slerpGreatCircle(a, b, i / segments, { lat: 0, lon: 0 }));
  }
  return out;
}

/** Search & filter airborne radar aircraft by callsign, airline, IATA code, city, or hub. */
export function searchRadarAircraft(
  items: readonly RadarAircraft[],
  query: string,
  opts: { hub?: string | null; polarOnly?: boolean; limit?: number } = {},
): RadarAircraft[] {
  const q = query.trim().toLowerCase();
  const hub = opts.hub ? opts.hub.toUpperCase() : null;
  const polarOnly = !!opts.polarOnly;
  const limit = opts.limit ?? 80;
  const matches: RadarAircraft[] = [];
  for (let i = 0; i < items.length; i++) {
    const f = items[i]!;
    if (f.phase === 'ground') continue;
    if (polarOnly && !f.isPolar && f.lat < POLAR_LAT_DEG) continue;
    if (hub && f.from !== hub && f.to !== hub) {
      // For live ADS-B aircraft without destination airport codes, match by proximity (within 1,600 km of the hub)
      const hPos = HUB_BY_IATA[hub];
      if (!hPos || f.source === 'day24h' || greatCircleKm(f, hPos) > 1600) continue;
    }
    if (q) {
      const hay = `${f.callsign} ${f.airline} ${f.from} ${f.to} ${f.fromCity} ${f.toCity} ${f.aircraftType} ${f.originCountry ?? ''}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    matches.push(f);
    if (matches.length >= limit) break;
  }
  return matches;
}

/** Format UTC seconds (0..86400) as HH:MM:SS. */
export function formatWaveClock(sec: number): string {
  const s = ((Math.floor(sec) % SECONDS_PER_DAY) + SECONDS_PER_DAY) % SECONDS_PER_DAY;
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export interface JetFlightDetails {
  wind: JetWindSample;
  tasKmh: number;
  comparison: JetRouteComparison | null;
  fromHub: RadarHub | null;
  toHub: RadarHub | null;
}

/** Compute live jet wind & Direct vs Jet-Optimized comparison for any radar aircraft. */
export function getJetFlightDetails(f: RadarAircraft): JetFlightDetails {
  const wind = jetWindAt(f.lat, f.lon, f.headingDeg);
  const fromHub = f.from ? (HUB_BY_IATA[f.from] ?? null) : null;
  const toHub = f.to ? (HUB_BY_IATA[f.to] ?? null) : null;
  const dayDef = f.source === 'day24h' ? DAY_FLIGHTS.find((x) => x.id === f.id) : undefined;
  const tasKmh = dayDef ? Math.round(dayDef.cruiseKmh) : Math.max(760, Math.round(f.speedKmh - wind.tailwindKmh * 0.85));
  const comparison = fromHub && toHub ? compareJetRoute(fromHub, toHub, tasKmh) : null;
  return { wind, tasKmh, comparison, fromHub, toHub };
}

/** Find a scheduled 24h flight matching an origin→destination IATA pair. */
export function findDayFlightPair(fromIata: string, toIata: string): DayFlightDef | undefined {
  const f = fromIata.toUpperCase();
  const t = toIata.toUpperCase();
  return DAY_FLIGHTS.find((x) => x.from.iata === f && x.to.iata === t);
}

