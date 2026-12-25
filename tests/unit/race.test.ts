import test from 'node:test';
import assert from 'node:assert/strict';
import { RACE_TRACKS } from '../../src/data/raceTracks.ts';
import { TRACK_IDS } from '../../src/types/earth.ts';
import { RacePath } from '../../src/engine/racePath.ts';
import { RaceSim, hash } from '../../src/engine/raceSim.ts';
import { RACE_STORAGE_KEY, getBestMs, recordKey, saveIfBest } from '../../src/engine/raceRecords.ts';
import { greatCircleKm } from '../../src/engine/projection.ts';

test('all 13 tracks have valid sub-routes', () => {
  assert.deepEqual(RACE_TRACKS.map((t) => t.id), [...TRACK_IDS]);
  for (const t of RACE_TRACKS) {
    assert.ok(t.subRoutes.length >= 2, t.id); assert.equal(new Set(t.subRoutes.map((s) => s.id)).size, t.subRoutes.length);
    for (const s of t.subRoutes) {
      assert.ok(s.waypoints.length >= 5, `${t.id}/${s.id}`);
      for (const w of s.waypoints) assert.ok(Math.abs(w.lat) <= 89 && Math.abs(w.lon) <= 180 && w.name && w.fact.length > 20, `${s.id} ${w.name}`);
    }
  }
});
test('paths are finite, smooth and pass near every waypoint on plane and globe', () => {
  for (const t of RACE_TRACKS) for (const s of t.subRoutes) {
    const p = new RacePath(s, !!t.underside); p.drape(() => 0, 0.05, 0.1, null);
    for (const m of [0, 0.5, 1]) { p.reproject(m); for (const arr of [p.pos, p.up, p.tan, p.right, p.curve]) assert.ok(arr.every(Number.isFinite), `${s.id} ${m}`); assert.ok(p.length > 1, s.id); }
    let maxTurn = 0; for (let i = 6; i < p.n; i++) maxTurn = Math.max(maxTurn, 1 - (p.tan[i * 3]! * p.tan[i * 3 - 3]! + p.tan[i * 3 + 1]! * p.tan[i * 3 - 2]! + p.tan[i * 3 + 2]! * p.tan[i * 3 - 1]!));
    assert.ok(maxTurn < 0.06, `${s.id} kink ${maxTurn}`);
    s.waypoints.forEach((w, i) => { const k = p.wpIndex[i]!; const d = greatCircleKm(w, { lat: p.lat[k]!, lon: p.lon[k]! }); assert.ok(d < p.totalKm * 0.02 + 5, `${s.id} ${w.name} ${d.toFixed(0)} km off`); });
    for (const f of [0, 0.3, 0.99]) assert.ok(Math.abs(p.fracAt(p.indexAt(f)) - f) < 1e-6);
  }
});
/** Simple bot: steers to the centre line (or to orbs) and boosts when it can */
function run(difficulty: 'chill' | 'standard' | 'turbo', bot = true): RaceSim {
  const s = new RaceSim({ seed: hash('t'), difficulty, checkpoints: [0.2, 0.5, 1], playerColor: '#fff' });
  for (let i = 0; i < 60 * 400 && s.phase !== 'finished'; i++) {
    if (bot) { const n = s.items.find((x) => !x.taken && x.p > s.player.p); const g = n ? (n.kind === 'hazard' ? (n.x > 0 ? n.x - 0.4 : n.x + 0.4) : n.x) : 0; s.steer = Math.max(-1, Math.min(1, (g - s.player.x) * 4)); s.throttle = 1; s.boostKey = s.charge > 30; }
    s.step(1 / 60);
  }
  return s;
}
test('a race can be finished on every difficulty in a sensible time', () => {
  for (const d of ['chill', 'standard', 'turbo'] as const) {
    const s = run(d); assert.equal(s.phase, 'finished'); assert.equal(s.checkpoint, 3); assert.ok(s.timeMs > 45000 && s.timeMs < 120000, `${d} ${s.timeMs}`);
    assert.ok(s.position >= 1 && s.position <= 6); console.log(d, 'bot', (s.timeMs / 1000).toFixed(1), 'pos', s.position, '| hands-off', (run(d, false).timeMs / 1000).toFixed(1), 'pos', run(d, false).position);
  }
});
test('walls clamp, pausing freezes', () => {
  const s = new RaceSim({ seed: 1, difficulty: 'standard', checkpoints: [1], playerColor: '#fff' }); s.steer = 1; for (let i = 0; i < 600; i++) s.step(1 / 60);
  assert.ok(s.player.x <= 1.281 && s.offTrack); const t = s.timeMs; s.setPaused(true); s.step(1); assert.equal(s.timeMs, t); s.setPaused(false); assert.equal(s.phase, 'racing');
});
test('records are keyed track::sub::difficulty and keep the best', () => {
  const m = new Map<string, string>(); Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } });
  assert.equal(recordKey('iss-orbit', 'a', 'turbo'), 'iss-orbit::a::turbo'); assert.ok(saveIfBest('iss-orbit', 'a', 'turbo', 9000)); assert.ok(!saveIfBest('iss-orbit', 'a', 'turbo', 9500)); assert.ok(saveIfBest('iss-orbit', 'a', 'turbo', 8000));
  assert.equal(getBestMs('iss-orbit', 'a', 'turbo'), 8000); assert.equal(getBestMs('iss-orbit', 'a', 'chill'), null); assert.deepEqual(JSON.parse(m.get(RACE_STORAGE_KEY)!), { 'iss-orbit::a::turbo': 8000 });
});
