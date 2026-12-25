/** Core sub-point ephemeris (sun ~0.01°, moon ~0.05°, planets ~0.1°). Truncated Meeus series; mean equinox of date. */
import type { LatLon } from '../types/earth';
import { DEG, RAD, wrapLon } from './projection.ts';
export const daysJ2000 = (ms: number): number => ms / 86400000 - 10957.5;
const gmstDeg = (d: number): number => (280.46061837 + 360.98564736629 * d) % 360;
function eclToSub(lonDeg: number, latDeg: number, d: number): LatLon {
  const e = (23.4393 - 3.563e-7 * d) * RAD, l = lonDeg * RAD, b = latDeg * RAD;
  const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)) * DEG;
  const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)) * DEG;
  return { lat: dec, lon: wrapLon(ra - gmstDeg(d)) };
}
export function sunEclipticLon(d: number): number {
  const g = (357.529 + 0.98560028 * d) * RAD;
  return 280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g);
}
/** UT → TT, days (ΔT ≈ 69 s, fine for 1990–2050) */
const TT = 69.2 / 86400;
export const gmst = (ms: number): number => ((gmstDeg(daysJ2000(ms)) % 360) + 360) % 360;
export const subSolar = (ms: number): LatLon => { const d = daysJ2000(ms); return eclToSub(sunEclipticLon(d + TT), 0, d); };
// D, M (sun), M' (moon), F, sin coefficient in 1e-6 degrees (Meeus ch. 47, largest terms)
const LON_TERMS: readonly (readonly [number, number, number, number, number])[] = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618], [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332],
  [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066], [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720], [0, 1, 1, 0, -30383],
  [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528], [0, 0, 1, -2, 10980], [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888], [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
];
const LAT_TERMS: readonly (readonly [number, number, number, number, number])[] = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237], [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198], [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324], [2, 0, 1, 1, 4200],
];
/** Geocentric ecliptic longitude/latitude of the Moon; d = days since J2000 (TT). */
export function moonEcliptic(d: number): { lon: number; lat: number } {
  const D = (297.8501921 + 12.19074912 * d) * RAD, M = (357.5291092 + 0.98560028 * d) * RAD, Mp = (134.9633964 + 13.06499295 * d) * RAD, F = (93.272095 + 13.22935024 * d) * RAD;
  let lon = 0, lat = 0;
  for (const t of LON_TERMS) lon += t[4] * Math.sin(t[0] * D + t[1] * M + t[2] * Mp + t[3] * F);
  for (const t of LAT_TERMS) lat += t[4] * Math.sin(t[0] * D + t[1] * M + t[2] * Mp + t[3] * F);
  return { lon: 218.3164477 + 13.17639648 * d + lon * 1e-6, lat: lat * 1e-6 };
}
export const subLunar = (ms: number): LatLon => { const d = daysJ2000(ms), m = moonEcliptic(d + TT); return eclToSub(m.lon, m.lat, d); };
/** Mean-moon hour position; subLunar.lon − this traces the lunar analemma. */
export const meanLunarLon = (ms: number): number => { const d = daysJ2000(ms); return wrapLon(218.3164477 + 13.17639648 * d - gmstDeg(d)); };
export const SOLAR_DAY_MS = 86400000;
/** Mean lunar day (moon transit to moon transit): 24 h 50 m 28 s */
export const LUNAR_DAY_MS = 89428328;
const PHASES = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'] as const;
/** Moon − Sun ecliptic longitude, 0–360 (0 new, 180 full) */
export function moonElongation(ms: number): number { const d = daysJ2000(ms) + TT; return (((moonEcliptic(d).lon - sunEclipticLon(d)) % 360) + 360) % 360; }
export function moonPhase(ms: number): { name: string; illumination: number; ageDays: number; elongation: number } {
  const e = moonElongation(ms), lat = moonEcliptic(daysJ2000(ms) + TT).lat;
  const q = Math.min(Math.abs(e % 90), 90 - Math.abs(e % 90)) < 6.1; // principal phases last ~1 day
  const name = q ? PHASES[(Math.round(e / 90) * 2) % 8]! : PHASES[Math.floor(e / 90) * 2 + 1]!;
  return { name, illumination: (1 - Math.cos(e * RAD) * Math.cos(lat * RAD)) / 2, ageDays: (e / 360) * 29.530588, elongation: e };
}
// JPL approximate elements 1800–2050: a, e, I, L, long.peri, long.node and rates per century (J2000 ecliptic)
export type PlanetId = 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn';
const EL: Record<PlanetId | 'earth', readonly number[]> = {
  mercury: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  venus: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
  earth: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  mars: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  jupiter: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
};
export const PLANETS: readonly { id: PlanetId; name: string; color: number; size: number }[] = [
  { id: 'mercury', name: 'Mercury', color: 0xc9b9a6, size: 5 }, { id: 'venus', name: 'Venus', color: 0xfff4d0, size: 9 }, { id: 'mars', name: 'Mars', color: 0xff8a5c, size: 6.5 }, { id: 'jupiter', name: 'Jupiter', color: 0xffe3b8, size: 8 }, { id: 'saturn', name: 'Saturn', color: 0xe9d49b, size: 6.5 },
];
function helio(id: PlanetId | 'earth', T: number): [number, number, number] {
  const p = EL[id], v = (i: number): number => p[i]! + p[i + 6]! * T, a = v(0), e = v(1), I = v(2) * RAD, L = v(3), w = v(4), O = v(5);
  const M = ((L - w) % 360) * RAD, om = (w - O) * RAD, N = O * RAD; let E = M + e * Math.sin(M);
  for (let i = 0; i < 6; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), co = Math.cos(om), so = Math.sin(om), cN = Math.cos(N), sN = Math.sin(N), cI = Math.cos(I), sI = Math.sin(I);
  return [(co * cN - so * sN * cI) * x + (-so * cN - co * sN * cI) * y, (co * sN + so * cN * cI) * x + (-so * sN + co * cN * cI) * y, so * sI * x + co * sI * y];
}
/** Point on Earth with the planet at the zenith. */
export function subPlanet(id: PlanetId, ms: number): LatLon {
  const d = daysJ2000(ms), T = d / 36525, p = helio(id, T), e = helio('earth', T), x = p[0] - e[0], y = p[1] - e[1], z = p[2] - e[2];
  // + general precession in longitude since J2000
  return eclToSub(Math.atan2(y, x) * DEG + 1.39697 * T, Math.atan2(z, Math.hypot(x, y)) * DEG, d);
}
/** Altitude/azimuth (degrees, az from north clockwise) of a body with the given sub-point */
export function altAz(obs: LatLon, sub: LatLon): { altitude: number; azimuth: number } {
  const p = obs.lat * RAD, d = sub.lat * RAD, h = (obs.lon - sub.lon) * RAD;
  const alt = Math.asin(Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(h));
  const az = Math.atan2(-Math.cos(d) * Math.sin(h), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.cos(h) * Math.sin(p));
  return { altitude: alt * DEG, azimuth: (az * DEG + 360) % 360 };
}
