/**
 * Pure math helpers for river flow-direction dots (source → mouth downstream sampling)
 * and terrain-matched GLSL elevation decoding shared by GPU-draped overlays.
 * Zero Three.js or DOM dependencies so every helper is unit-testable with node:test.
 */
import type { GeoFeature, LatLon } from '../types/earth.ts';
import { greatCircleKm } from './projection.ts';

export interface RiverFlowDot {
  /** Normalized position [0, 1) along the river from source (0) to mouth (1). */
  t: number;
  /** Downstream lat/lon interpolated at t. */
  lat: number;
  lon: number;
  /** Unit-normalized river length weight so short and long rivers flow at natural speed. */
  speedMul: number;
}

export interface RiverSampleTable {
  id: string;
  lengthKm: number;
  cumKm: number[];
  path: LatLon[];
}

/** Build cumulative great-circle arc-length table for a source → mouth polyline. */
export function buildRiverSampleTable(id: string, path: readonly LatLon[]): RiverSampleTable {
  const cumKm: number[] = [0];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    total += greatCircleKm(path[i - 1]!, path[i]!);
    cumKm.push(total);
  }
  return { id, lengthKm: total, cumKm, path: [...path] };
}

/**
 * Sample a point and downstream heading tangent at normalized position t ∈ [0, 1].
 * Guaranteed monotonic source → mouth (t = 0 is source, t = 1 is mouth).
 */
export function sampleRiverAt(table: RiverSampleTable, t: number): { lat: number; lon: number; nextLat: number; nextLon: number } {
  const n = table.path.length;
  if (n === 0) return { lat: 0, lon: 0, nextLat: 0, nextLon: 0 };
  if (n === 1 || table.lengthKm <= 1e-6) {
    const p = table.path[0]!;
    return { lat: p.lat, lon: p.lon, nextLat: p.lat, nextLon: p.lon };
  }
  const u = Math.max(0, Math.min(1, t));
  const targetKm = u * table.lengthKm;
  let hi = 1;
  while (hi < n - 1 && table.cumKm[hi]! < targetKm) hi++;
  const lo = hi - 1;
  const d0 = table.cumKm[lo]!;
  const d1 = table.cumKm[hi]!;
  const frac = d1 > d0 ? (targetKm - d0) / (d1 - d0) : 0;
  const a = table.path[lo]!;
  const b = table.path[hi]!;
  let dLon = b.lon - a.lon;
  if (dLon > 180) dLon -= 360;
  else if (dLon < -180) dLon += 360;
  return {
    lat: a.lat + (b.lat - a.lat) * frac,
    lon: a.lon + dLon * frac,
    nextLat: b.lat,
    nextLon: b.lon,
  };
}

/** Choose number of flowing droplets proportional to river length (clamped to keep GPU light & readable). */
export function riverFlowDotCount(lengthKm: number, minDots = 4, maxDots = 16): number {
  return Math.max(minDots, Math.min(maxDots, Math.round(lengthKm / 420)));
}

/** Advance a normalized flow position downstream by dt seconds (wraps cleanly mouth → source). */
export function advanceFlowProgress(t: number, dt: number, lengthKm: number, visualKmPerSec = 520): number {
  if (lengthKm <= 1e-6) return 0;
  const next = (t + (dt * visualKmPerSec) / lengthKm) % 1;
  return next < 0 ? next + 1 : next;
}

/** Group river IDs by rough continent band so unit tests confirm every inhabited continent has major rivers. */
export const CONTINENT_RIVER_IDS = {
  europe: ['volga', 'danube', 'dnieper', 'rhine', 'loire', 'thames'],
  africa: ['nile', 'congo', 'niger', 'zambezi', 'orange', 'limpopo'],
  southAmerica: ['amazon', 'parana', 'orinoco', 'sao-francisco'],
  northAmerica: ['mississippi', 'missouri', 'mackenzie', 'yukon', 'st-lawrence', 'colorado'],
  asia: ['yangtze', 'yellow', 'yenisei', 'ob', 'lena', 'amur', 'mekong', 'ganges', 'indus', 'euphrates'],
  oceania: ['murray', 'darling', 'sepik', 'waikato'],
} as const;

export function countMissingContinentRivers(rivers: readonly GeoFeature[]): string[] {
  const ids = new Set(rivers.map((r) => r.id));
  const missing: string[] = [];
  for (const list of Object.values(CONTINENT_RIVER_IDS)) {
    for (const id of list) if (!ids.has(id)) missing.push(id);
  }
  return missing;
}

/** Shared GLSL snippet matching earthSurface.ts vertex displacement for exact draping at 1×–500× exaggeration. */
export const TERRAIN_HEIGHT_GLSL = /* glsl */ `
float overlayTerrainU(vec2 ll, sampler2D reliefTex, float exagU, float drain){
  vec3 t = texture2D(reliefTex, vec2(fract((ll.y + 180.0) / 360.0), clamp((ll.x + 90.0) / 180.0, 0.001, 0.999))).rgb;
  float seaFactor = mix(0.55, 0.92, drain);
  float hM = t.r * t.r * 8849.0 - t.g * t.g * 10935.0 * seaFactor;
  if (drain < 0.5 && hM < 0.0) hM = 0.0;
  return hM * exagU;
}
`;
