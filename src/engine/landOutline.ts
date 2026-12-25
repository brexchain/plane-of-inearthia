/**
 * Lightweight Mini-Map Land Coastlines & Projection Geometry.
 * Loads `/data/land-110m.json` once via `topojson-client` for crisp continent outlines,
 * and provides exact orthographic (Globe) & azimuthal-equidistant (Plane) projections
 * for the interactive Flight Mini-Map.
 */
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { RAD, clamp, destination } from './projection.ts';

export type LandRing = readonly (readonly [number, number])[]; // [lon, lat][]

let cachedRings: LandRing[] | null = null;
let loadPromise: Promise<LandRing[]> | null = null;

function extractRings(geom: { type: string; coordinates?: unknown } | null): LandRing[] {
  if (!geom || !geom.coordinates) return [];
  const out: LandRing[] = [];
  if (geom.type === 'Polygon') {
    const poly = geom.coordinates as [number, number][][];
    if (poly[0] && poly[0].length > 2) out.push(poly[0]);
  } else if (geom.type === 'MultiPolygon') {
    const mpoly = geom.coordinates as [number, number][][][];
    for (const poly of mpoly) {
      if (poly[0] && poly[0].length > 2) out.push(poly[0]);
    }
  }
  return out;
}

export function getCachedLandPolygons(): LandRing[] | null {
  return cachedRings;
}

export function loadLandPolygons(): Promise<LandRing[]> {
  if (cachedRings) return Promise.resolve(cachedRings);
  if (loadPromise) return loadPromise;
  loadPromise = fetch('/data/land-110m.json')
    .then((r) => r.json() as Promise<Topology<{ land: GeometryCollection }>>)
    .then((topo) => {
      const geo = feature(topo, topo.objects.land) as unknown as {
        type: string;
        features?: { geometry: { type: string; coordinates?: unknown } }[];
        geometry?: { type: string; coordinates?: unknown };
      };
      const rings: LandRing[] = [];
      if (geo.type === 'FeatureCollection' && Array.isArray(geo.features)) {
        for (const f of geo.features) rings.push(...extractRings(f.geometry));
      } else if (geo.geometry) {
        rings.push(...extractRings(geo.geometry));
      }
      cachedRings = rings;
      return rings;
    })
    .catch(() => []);
  return loadPromise;
}

export interface MiniPoint {
  x: number;
  y: number;
  visible: boolean;
}

/** Orthographic Globe projection centered on (centerLat, centerLon). */
export function projectMiniGlobe(
  lat: number,
  lon: number,
  centerLat: number,
  centerLon: number,
  radius: number,
  cx: number,
  cy: number,
): MiniPoint {
  const phi = lat * RAD;
  const phi0 = clamp(centerLat, -89.5, 89.5) * RAD;
  const dLon = (lon - centerLon) * RAD;
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const sinPhi0 = Math.sin(phi0);
  const cosPhi0 = Math.cos(phi0);
  const cosC = sinPhi0 * sinPhi + cosPhi0 * cosPhi * Math.cos(dLon);
  const x = cx + radius * cosPhi * Math.sin(dLon);
  const y = cy - radius * (cosPhi0 * sinPhi - sinPhi0 * cosPhi * Math.cos(dLon));
  return { x, y, visible: cosC >= -0.02 };
}

/**
 * Azimuthal-Equidistant North-Pole-centered flat disk projection
 * matching the 3D Plane Earth (`r = ((90 - lat) / 180) * radius`).
 */
export function projectMiniPlane(
  lat: number,
  lon: number,
  radius: number,
  cx: number,
  cy: number,
): MiniPoint {
  const r = clamp((90 - lat) / 180, 0, 1) * radius;
  const theta = lon * RAD;
  return {
    x: cx + r * Math.sin(theta),
    y: cy + r * Math.cos(theta),
    visible: true,
  };
}

export function projectMiniPoint(
  mode: 'globe' | 'plane',
  lat: number,
  lon: number,
  centerLat: number,
  centerLon: number,
  radius: number,
  cx: number,
  cy: number,
): MiniPoint {
  return mode === 'globe'
    ? projectMiniGlobe(lat, lon, centerLat, centerLon, radius, cx, cy)
    : projectMiniPlane(lat, lon, radius, cx, cy);
}

/** Screen-space canvas rotation angle (radians, 0 = pointing UP) for an aircraft heading. */
export function miniHeadingAngleRad(
  mode: 'globe' | 'plane',
  lat: number,
  lon: number,
  headingDeg: number,
  centerLat: number,
  centerLon: number,
): number {
  const step = destination({ lat, lon }, headingDeg, 90);
  const p0 = projectMiniPoint(mode, lat, lon, centerLat, centerLon, 100, 0, 0);
  const p1 = projectMiniPoint(mode, step.lat, step.lon, centerLat, centerLon, 100, 0, 0);
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  if (Math.hypot(dx, dy) < 1e-6) return 0;
  // Standard canvas rotation where angle=0 is up (-Y)
  return Math.atan2(dx, -dy);
}
