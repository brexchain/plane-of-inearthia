/** Headless race rules. Distances are progress (0..1 of the whole race), lateral positions in ribbon half-widths. No three.js, no DOM. */
import type { RaceDifficulty, RacePhase } from '../types/earth';
import { NOMINAL_S } from './racePath.ts';

export interface RaceItem { kind: 'pad' | 'orb' | 'hazard'; p: number; x: number; taken: boolean }
export interface Racer { id: string; name: string; color: string; isPlayer: boolean; p: number; x: number; v: number; steer: number; boost: number; slow: number; skill: number; lane: number; laneTimer: number; finishedMs: number }
/** player speed, AI base speed, rubber-band strength, AI max catch-up/hold-back */
const DIFF: Record<RaceDifficulty, { speed: number; ai: number; band: number; max: number; hazards: number }> = {
  chill: { speed: 0.95, ai: 0.84, band: 2.2, max: 0.1, hazards: 0.4 }, standard: { speed: 1.05, ai: 1.02, band: 3, max: 0.12, hazards: 0.8 }, turbo: { speed: 1.28, ai: 1.3, band: 3.6, max: 0.14, hazards: 1.2 },
};
export const WALL = 1.28;
const RIVALS: [string, string][] = [['Aurora', '#f472b6'], ['Boreas', '#60a5fa'], ['Cyra', '#a3e635'], ['Dune', '#fb923c'], ['Echo', '#c084fc']];
/** Small deterministic generator, so every run of a track has the same layout */
export function rng(seed: number): () => number { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

export class RaceSim {
  phase: RacePhase = 'countdown'; countdown = 3; timeMs = 0; charge = 40; throttle = 0; steer = 0; boostKey = false; position = 1; checkpoint = 0;
  readonly racers: Racer[]; readonly player: Racer; readonly items: RaceItem[] = []; checkpoints: number[]; readonly difficulty: RaceDifficulty;
  /** bumps whenever an item is taken or a checkpoint passed, so renderers know what to refresh */
  itemsVersion = 0; offTrack = false; bump = 0;
  private resumePhase: RacePhase = 'countdown'; private readonly rand: () => number; private readonly curveAt: (p: number) => number;

  constructor(o: { seed: number; difficulty: RaceDifficulty; checkpoints: number[]; playerColor: string; curveAt?: (p: number) => number }) {
    this.difficulty = o.difficulty; this.checkpoints = o.checkpoints; this.rand = rng(o.seed); this.curveAt = o.curveAt ?? (() => 0);
    const mk = (id: string, name: string, color: string, isPlayer: boolean, i: number): Racer => ({ id, name, color, isPlayer, p: 0.004 - i * 0.0012 + (isPlayer ? 0.0012 : 0), x: isPlayer ? 0 : -0.75 + (i % 4) * 0.5, v: 0, steer: 0, boost: 0, slow: 0, skill: isPlayer ? 0 : 1 - i * 0.012, lane: 0, laneTimer: 0, finishedMs: 0 });
    this.player = mk('you', 'You', o.playerColor, true, 3);
    this.racers = [this.player, ...RIVALS.map(([n, c], i) => mk(n.toLowerCase(), n, c === o.playerColor ? '#f8fafc' : c, false, i))];
    const gap = 2.1 / NOMINAL_S;
    for (let p = 0.045; p < 0.985; p += gap * (0.75 + this.rand() * 0.5)) {
      const r = this.rand(), h = DIFF[o.difficulty].hazards * 0.32; this.items.push({ kind: r < h ? 'hazard' : r < h + 0.42 ? 'orb' : 'pad', p, x: (this.rand() * 2 - 1) * 0.75, taken: false });
    }
  }
  setPaused(on: boolean): void { if (on && (this.phase === 'racing' || this.phase === 'countdown')) { this.resumePhase = this.phase; this.phase = 'paused'; } else if (!on && this.phase === 'paused') this.phase = this.resumePhase; }
  /** Keep everyone at the same geographic place when the projection changes */
  remap(f: (p: number) => number, checkpoints: number[]): void { for (const r of this.racers) if (r.p > 0 && r.p < 1) r.p = f(r.p); for (const i of this.items) i.p = f(i.p); this.checkpoints = checkpoints; this.itemsVersion++; }

  step(dt: number): void {
    if (this.phase === 'paused' || this.phase === 'idle') return;
    if (this.phase === 'countdown') { this.countdown = Math.max(0, this.countdown - dt); if (this.countdown === 0) this.phase = 'racing'; return; }
    const D = DIFF[this.difficulty], me = this.player; if (this.phase === 'racing') this.timeMs += dt * 1000;
    this.bump = Math.max(0, this.bump - dt * 3);
    for (const r of this.racers) {
      if (r.isPlayer) this.drivePlayer(r, dt, D.speed); else this.driveAi(r, dt, D, me);
      r.boost = Math.max(0, r.boost - dt); r.slow = Math.max(0, r.slow - dt);
      const before = r.p; r.p = Math.min(1, r.p + (r.v * dt) / NOMINAL_S);
      for (const it of this.items) if (!it.taken && it.p > before && it.p <= r.p && Math.abs(it.x - r.x) < (it.kind === 'hazard' ? 0.17 : 0.24)) this.hit(r, it);
      if (r.p >= 1 && !r.finishedMs) r.finishedMs = Math.max(1, this.timeMs);
    }
    this.separate();
    let pos = 1; for (const r of this.racers) if (!r.isPlayer && (me.finishedMs ? r.finishedMs > 0 && r.finishedMs < me.finishedMs : r.finishedMs > 0 || r.p > me.p)) pos++;
    this.position = pos;
    while (this.checkpoint < this.checkpoints.length && me.p >= this.checkpoints[this.checkpoint]!) { this.checkpoint++; this.itemsVersion++; }
    if (me.finishedMs) this.phase = 'finished';
  }
  private hit(r: Racer, it: RaceItem): void {
    if (it.kind === 'hazard') { r.slow = 0.9; if (r.isPlayer) this.bump = 1; }
    else if (it.kind === 'pad') r.boost = Math.max(r.boost, 1.1);
    else { if (r.isPlayer) this.charge = Math.min(100, this.charge + 34); else r.boost = Math.max(r.boost, 0.5); it.taken = true; this.itemsVersion++; }
  }
  private drivePlayer(r: Racer, dt: number, speed: number): void {
    r.steer += (this.steer - r.steer) * Math.min(1, dt * 9);
    const curve = Math.max(-1.6, Math.min(1.6, this.curveAt(r.p)));
    r.x += (r.steer * 1.35 - curve * 0.32 * r.v) * dt; this.offTrack = Math.abs(r.x) > 1;
    if (Math.abs(r.x) > WALL) { r.x = Math.sign(r.x) * WALL; if (this.bump < 0.2) { this.bump = 1; r.v *= 0.72; } }
    const boosting = this.boostKey && this.charge > 0; if (boosting) { this.charge = Math.max(0, this.charge - 30 * dt); r.boost = Math.max(r.boost, 0.12); } else this.charge = Math.min(100, this.charge + 3.5 * dt);
    let t = speed * (this.throttle >= 0 ? 0.94 + 0.08 * this.throttle : 0.94 + 0.6 * this.throttle);
    if (r.boost > 0) t *= 1.38; if (this.offTrack) t *= 0.55; if (r.slow > 0) t *= 0.55;
    if (this.phase === 'finished') t = 0.3;
    r.v += (t - r.v) * Math.min(1, dt * (t > r.v ? 1.7 : 3));
  }
  private driveAi(r: Racer, dt: number, D: (typeof DIFF)[RaceDifficulty], me: Racer): void {
    r.laneTimer -= dt; if (r.laneTimer <= 0) { r.laneTimer = 1.5 + this.rand() * 2.5; r.lane = (this.rand() * 2 - 1) * 0.7; }
    const want = Math.max(-1, Math.min(1, (r.lane - r.x) * 2)); r.steer += (want - r.steer) * Math.min(1, dt * 4); r.x += r.steer * 0.7 * dt;
    const band = Math.max(-D.max, Math.min(D.max, (me.p - r.p) * D.band));
    let t = D.ai * r.skill * (1 + band); if (r.boost > 0) t *= 1.2; if (r.slow > 0) t *= 0.7;
    r.v += (t - r.v) * Math.min(1, dt * 1.6);
  }
  private separate(): void {
    const L = 0.17 / NOMINAL_S;
    for (let i = 0; i < this.racers.length; i++) for (let j = i + 1; j < this.racers.length; j++) {
      const a = this.racers[i]!, b = this.racers[j]!, dx = a.x - b.x; if (Math.abs(a.p - b.p) > L || Math.abs(dx) > 0.24) continue;
      const push = (0.24 - Math.abs(dx)) * 0.5 * (dx >= 0 ? 1 : -1); a.x += push; b.x -= push; const back = a.p < b.p ? a : b; back.v *= 0.985;
    }
  }
}
