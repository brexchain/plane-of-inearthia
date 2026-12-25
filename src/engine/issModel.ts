/**
 * Circular-orbit model of the ISS: inclination, period and J2 nodal regression are realistic, the phase is an arbitrary
 * reference. Positions are MODELLED, not tracked: use NASA's tracker for real passes.
 */
import type { LatLon } from '../types/earth';
import { daysJ2000 } from './astronomy.ts';
import { DEG, EARTH_R_KM, RAD, wrapLon } from './projection.ts';
export const ISS_INCLINATION = 51.64;
export const ISS_PERIOD_MIN = 92.9;
const MU = 398600.4418, J2 = 1.08263e-3, RE = 6378.137, T = ISS_PERIOD_MIN * 60;
export const ISS_SEMI_MAJOR_KM = Math.cbrt((MU * T * T) / (4 * Math.PI ** 2));
export const ISS_ALTITUDE_KM = ISS_SEMI_MAJOR_KM - EARTH_R_KM;
export const ISS_SPEED_KMH = ((2 * Math.PI * ISS_SEMI_MAJOR_KM) / T) * 3600;
/** Westward drift of the orbital plane, degrees per day (negative) */
export const ISS_NODE_RATE = -1.5 * J2 * (RE / ISS_SEMI_MAJOR_KM) ** 2 * ((2 * Math.PI) / T) * Math.cos(ISS_INCLINATION * RAD) * 86400 * DEG;
/** Reference epoch 2026-01-01T00:00Z with node and phase 0 */
const EPOCH = Date.UTC(2026, 0, 1), NODE0 = 0;
const SI = Math.sin(ISS_INCLINATION * RAD), CI = Math.cos(ISS_INCLINATION * RAD);
export function issPosition(ms: number, out: LatLon = { lat: 0, lon: 0 }): LatLon {
  const dt = (ms - EPOCH) / 1000, u = ((dt % T) / T) * 2 * Math.PI, node = NODE0 + (ISS_NODE_RATE * dt) / 86400, gmst = 280.46061837 + ((360.98564736629 * daysJ2000(ms)) % 360);
  out.lat = Math.asin(SI * Math.sin(u)) * DEG; out.lon = wrapLon(Math.atan2(CI * Math.sin(u), Math.cos(u)) * DEG + node - gmst); return out;
}
