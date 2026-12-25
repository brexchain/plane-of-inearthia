/**
 * Plane ⇄ globe projection (lead-owned). The surface is "unrolled": for morph m (0 plane, 1 globe) the Earth is a
 * spherical cap of curvature m/GLOBE_R, so meridian lengths stay constant through the whole morph.
 * North pole at centre, +Y up, lon 0 towards +Z, east counter-clockwise seen from above.
 */
import { Vector3 } from 'three';
import type { LatLon } from '../types/earth';

export const DISK_R = 100;
export const GLOBE_R = DISK_R / Math.PI;
export const EARTH_R_KM = 6371.0088;
export const KM_PER_UNIT = EARTH_R_KM / GLOBE_R;
export const RAD = Math.PI / 180;
export const DEG = 180 / Math.PI;
/** Vertical exaggeration of relief in the overview */
export const RELIEF_EXAGGERATION = 32;
/** metres → relief height in units, exaggerated */
export const reliefUnits = (m: number): number => (m / 1000 / KM_PER_UNIT) * RELIEF_EXAGGERATION;

export function projectTo(lat: number, lon: number, alt: number, morph: number, out: Vector3): Vector3 {
  const s = (90 - lat) * RAD * GLOBE_R;
  const l = lon * RAD;
  if (morph < 1e-4) return out.set(s * Math.sin(l), alt, s * Math.cos(l));
  const rho = GLOBE_R / morph, phi = s / rho, sp = Math.sin(phi), cp = Math.cos(phi);
  const rad = (rho + alt) * sp;
  return out.set(rad * Math.sin(l), (rho + alt) * cp - rho + GLOBE_R * morph, rad * Math.cos(l));
}
export function normalAt(lat: number, lon: number, morph: number, out: Vector3): Vector3 {
  const phi = (90 - lat) * RAD * morph, l = lon * RAD, sp = Math.sin(phi);
  return out.set(sp * Math.sin(l), Math.cos(phi), sp * Math.cos(l));
}
/** World-group local tangent basis: north and east unit vectors. */
export function tangentAt(lat: number, lon: number, morph: number, north: Vector3, east: Vector3): void {
  const phi = (90 - lat) * RAD * morph, l = lon * RAD, cp = Math.cos(phi);
  north.set(-cp * Math.sin(l), Math.sin(phi), -cp * Math.cos(l));
  east.set(Math.cos(l), 0, -Math.sin(l));
}
/** Inverse for a point (altitude ignored). */
export function unproject(p: Vector3, morph: number): LatLon {
  const lon = Math.atan2(p.x, p.z) * DEG, h = Math.hypot(p.x, p.z);
  if (morph < 1e-4) return { lat: 90 - (h / GLOBE_R) * DEG, lon };
  const rho = GLOBE_R / morph, phi = Math.atan2(h, p.y + rho - GLOBE_R * morph);
  return { lat: 90 - ((phi * rho) / GLOBE_R) * DEG, lon };
}
/** GLSL twin of projectTo / normalAt. Needs `uniform float uMorph;`. ll = (lat, lon) degrees. */
export const PROJECTION_GLSL = /* glsl */ `
const float P_GR = ${GLOBE_R.toFixed(6)};
vec3 earthProject(vec2 ll, float alt, float m) {
  float s = radians(90.0 - ll.x) * P_GR; float l = radians(ll.y);
  if (m < 0.0005) return vec3(s * sin(l), alt, s * cos(l));
  float rho = P_GR / m; float phi = s / rho; float rad = (rho + alt) * sin(phi);
  // cos-1 written as -2 sin^2 to stay precise when rho is huge
  float h = sin(phi * 0.5);
  return vec3(rad * sin(l), -2.0 * rho * h * h + alt * cos(phi) + P_GR * m, rad * cos(l));
}
vec3 earthNormal(vec2 ll, float m) {
  float phi = radians(90.0 - ll.x) * m; float l = radians(ll.y);
  return vec3(sin(phi) * sin(l), cos(phi), sin(phi) * cos(l));
}
`;

// ───────── geodesy
export const wrapLon = (lon: number): number => ((((lon + 180) % 360) + 360) % 360) - 180;
export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
export function greatCircleKm(a: LatLon, b: LatLon): number {
  const s1 = Math.sin(((b.lat - a.lat) * RAD) / 2), s2 = Math.sin(((b.lon - a.lon) * RAD) / 2);
  return 2 * EARTH_R_KM * Math.asin(Math.min(1, Math.sqrt(s1 * s1 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * s2 * s2)));
}
/** Straight-line length on the azimuthal-equidistant disk, in disk kilometres. */
export function flatChordKm(a: LatLon, b: LatLon): number {
  const ra = 90 - a.lat, rb = 90 - b.lat;
  return Math.sqrt(Math.max(0, ra * ra + rb * rb - 2 * ra * rb * Math.cos((a.lon - b.lon) * RAD))) * RAD * EARTH_R_KM;
}
export function bearingDeg(a: LatLon, b: LatLon): number {
  const d = (b.lon - a.lon) * RAD, la = a.lat * RAD, lb = b.lat * RAD;
  return (Math.atan2(Math.sin(d) * Math.cos(lb), Math.cos(la) * Math.sin(lb) - Math.sin(la) * Math.cos(lb) * Math.cos(d)) * DEG + 360) % 360;
}
export function destination(p: LatLon, bearing: number, km: number): LatLon {
  const d = km / EARTH_R_KM, t = bearing * RAD, la = p.lat * RAD;
  const s = Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(t);
  return { lat: Math.asin(clamp(s, -1, 1)) * DEG, lon: wrapLon(p.lon + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * s) * DEG) };
}
export function interpolateGreatCircle(a: LatLon, b: LatLon, t: number): LatLon {
  const d = greatCircleKm(a, b);
  return d < 1e-6 ? { lat: a.lat, lon: a.lon } : destination(a, bearingDeg(a, b), d * t);
}
