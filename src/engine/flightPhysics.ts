/** Pure arcade flight maths: altitude scale and motion over the morphing surface. */
import { Vector3 } from 'three';
import type { LatLon } from '../types/earth';
import { DEG, DISK_R, KM_PER_UNIT, RAD, RELIEF_EXAGGERATION, projectTo, tangentAt, unproject } from './projection.ts';

/** Up to 20 km altitude uses the relief's exaggeration so mountains match; above, a gentler scale keeps orbit in view. */
const KNEE_M = 20000, LOW = RELIEF_EXAGGERATION / 1000 / KM_PER_UNIT, HIGH = 4 / 1000 / KM_PER_UNIT;
export const altToUnits = (m: number): number => (m <= KNEE_M ? m * LOW : KNEE_M * LOW + (m - KNEE_M) * HIGH);
export const unitsToAlt = (u: number): number => (u <= KNEE_M * LOW ? u / LOW : KNEE_M + (u - KNEE_M * LOW) / HIGH);

const p = new Vector3(), n = new Vector3(), e = new Vector3(), d = new Vector3(), q = new Vector3();
export const EDGE_LAT = -90 + (0.6 / DISK_R) * 180;
export interface Mover extends LatLon { headingDeg: number }
/** Moves m by `units` along its heading, straight on the current surface (a line on the plane, a great circle on the globe). Returns true at the map rim. */
export function advance(m: Mover, units: number, morph: number): boolean {
  projectTo(m.lat, m.lon, 0, morph, p); tangentAt(m.lat, m.lon, morph, n, e);
  const h = m.headingDeg * RAD; d.copy(n).multiplyScalar(Math.cos(h)).addScaledVector(e, Math.sin(h)); p.addScaledVector(d, units);
  const l = unproject(p, morph); let rim = false;
  if (morph < 0.5 && (l.lat < EDGE_LAT || !Number.isFinite(l.lat))) { l.lat = EDGE_LAT; rim = true; }
  m.lat = Math.max(-89.999, Math.min(89.999, l.lat)); m.lon = l.lon;
  tangentAt(m.lat, m.lon, morph, n, e); let c = d.dot(n), s = d.dot(e);
  // At the rim, bend the course along it and slightly inwards
  if (rim && c < 0.15) { c = 0.15; if (Math.abs(s) < 0.2) s = s < 0 ? -0.2 : 0.2; }
  m.headingDeg = (Math.atan2(s, c) * DEG + 360) % 360; return rim;
}
/** Direction to steer on the surface as currently drawn (degrees from north). */
export function visualBearing(from: LatLon, to: LatLon, morph: number): number {
  projectTo(from.lat, from.lon, 0, morph, p); tangentAt(from.lat, from.lon, morph, n, e);
  // A pole is one point on Earth but the whole rim on the plane: aim for the closest part of it
  projectTo(to.lat, to.lat === -90 && morph < 0.5 ? from.lon : to.lon, 0, morph, q).sub(p);
  return (Math.atan2(q.dot(e), q.dot(n)) * DEG + 360) % 360;
}
