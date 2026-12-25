/** Discoveries and badges, persisted in localStorage. Pure logic apart from load/save. */
import { BADGES, LANDMARKS, type Badge, type BadgeId } from '../data/flightCatalog.ts';
import { AIRCRAFT_IDS, type AircraftId } from '../types/earth.ts';

export interface FlightProgress { discovered: string[]; badges: BadgeId[]; flown: AircraftId[]; topKmh: number; topAltM: number; slowSeconds: number }
const KEY = 'gtairoplane6.progress.v1';
export const emptyProgress = (): FlightProgress => ({ discovered: [], badges: [], flown: [], topKmh: 0, topAltM: 0, slowSeconds: 0 });

export function parseProgress(raw: string | null): FlightProgress {
  const p = emptyProgress(); if (!raw) return p;
  try {
    const j = JSON.parse(raw) as Partial<Record<keyof FlightProgress, unknown>>;
    const list = <T extends string>(v: unknown, ok: readonly T[]): T[] => (Array.isArray(v) ? ok.filter((x) => (v as unknown[]).includes(x)) : []);
    const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0);
    p.discovered = list(j.discovered, LANDMARKS.map((x) => x.id)); p.badges = list(j.badges, BADGES.map((x) => x.id)); p.flown = list(j.flown, AIRCRAFT_IDS);
    p.topKmh = num(j.topKmh); p.topAltM = num(j.topAltM); p.slowSeconds = num(j.slowSeconds);
  } catch { /* corrupt storage: start fresh */ }
  return p;
}
export function loadProgress(): FlightProgress { try { return parseProgress(localStorage.getItem(KEY)); } catch { return emptyProgress(); } }
export function saveProgress(p: FlightProgress): void { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode or quota */ } }

/** Awards everything newly earned (mutates p) and returns the new badges. */
export function awardBadges(p: FlightProgress): Badge[] {
  const n = (...c: string[]): number => LANDMARKS.reduce((s, l) => s + (c.includes(l.category) && p.discovered.includes(l.id) ? 1 : 0), 0);
  const earned: Record<BadgeId, boolean> = {
    'polar-pilot': n('polar') >= 3, 'skyline-climber': n('peaks') >= 5, 'outback-flyer': n('australia') >= 4, 'ancient-detective': n('pyramids', 'archaeology') >= 6,
    'world-explorer': n('continents') >= 7, 'speed-demon': p.topKmh > 2000, 'space-cadet': p.topAltM > 100000, 'slow-sightseer': p.slowSeconds >= 90,
    'master-aviator': p.flown.length === AIRCRAFT_IDS.length && p.discovered.length >= 30,
  };
  const fresh = BADGES.filter((b) => earned[b.id] && !p.badges.includes(b.id)); for (const b of fresh) p.badges.push(b.id); return fresh;
}
