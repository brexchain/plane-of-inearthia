/** Personal bests, keyed `trackId::subRouteId::difficulty` → milliseconds. */
import type { RaceDifficulty, TrackId } from '../types/earth';
export const RACE_STORAGE_KEY = 'plane-of-inertia.race-records.v1';
export const recordKey = (t: TrackId, sub: string, d: RaceDifficulty): string => `${t}::${sub}::${d}`;
function readAll(): Record<string, number> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(RACE_STORAGE_KEY) ?? '{}');
    return v && typeof v === 'object' ? (v as Record<string, number>) : {};
  } catch { return {}; }
}
export function getBestMs(t: TrackId, sub: string, d: RaceDifficulty): number | null {
  const v = readAll()[recordKey(t, sub, d)];
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
}
/** Stores the time if it beats the record; true when it is a new one. */
export function saveIfBest(t: TrackId, sub: string, d: RaceDifficulty, ms: number): boolean {
  const old = getBestMs(t, sub, d);
  if (old !== null && old <= ms) return false;
  try { localStorage.setItem(RACE_STORAGE_KEY, JSON.stringify({ ...readAll(), [recordKey(t, sub, d)]: Math.round(ms) })); } catch { /* private mode: record lives for this run only */ }
  return true;
}
