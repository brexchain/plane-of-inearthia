import test from 'node:test';
import assert from 'node:assert/strict';
import { LANDMARKS, QUESTS, BADGES } from '../../src/data/flightCatalog.ts';
import { awardBadges, emptyProgress, parseProgress } from '../../src/engine/flightProgress.ts';
import { advance, altToUnits, unitsToAlt, visualBearing, EDGE_LAT } from '../../src/engine/flightPhysics.ts';
import { greatCircleKm, KM_PER_UNIT, destination, bearingDeg } from '../../src/engine/projection.ts';
import { gravityToTilt, shapeAxis } from '../../src/hooks/gyroMath.ts';
test('catalog covers 7 categories with unique ids', () => {
  assert.equal(new Set(LANDMARKS.map((l) => l.id)).size, LANDMARKS.length);
  for (const c of Object.keys(QUESTS)) assert.ok(LANDMARKS.filter((l) => l.category === c).length >= 6, c);
  assert.equal(BADGES.length, 9);
});
test('altitude scale inverts', () => { for (const m of [0, 5000, 20000, 400000]) assert.ok(Math.abs(unitsToAlt(altToUnits(m)) - m) < 1e-3); });
test('globe flight follows a great circle, also over the pole', () => {
  const start = { lat: 60, lon: 10 }, m = { ...start, headingDeg: 20 }; for (let i = 0; i < 2500; i++) advance(m, 0.01, 1);
  const want = destination(start, 20, 25 * KM_PER_UNIT); assert.ok(greatCircleKm(m, want) < 5, `${greatCircleKm(m, want)}`);
});
test('plane flight is a straight line across the centre and stops at the rim', () => {
  const m = { lat: 80, lon: 0, headingDeg: 1 }; for (let i = 0; i < 3000; i++) advance(m, 0.02, 0);
  assert.ok(m.lat < 0 && Math.abs(Math.abs(m.lon) - 180) < 5, JSON.stringify(m));
  let rim = false; for (let i = 0; i < 6000; i++) rim = advance(m, 0.02, 0) || rim; assert.ok(rim && m.lat >= EDGE_LAT - 1e-9);
});
test('visual bearing equals great-circle bearing on the globe', () => {
  const a = { lat: 48, lon: 16 }, b = { lat: 35, lon: 139 }; assert.ok(Math.abs(visualBearing(a, b, 1) - bearingDeg(a, b)) < 1e-6);
  assert.ok(Math.abs(visualBearing(a, { lat: -90, lon: 0 }, 0) - 180) < 1e-6);
});
test('badges are awarded once and survive a corrupt store', () => {
  const p = emptyProgress(); p.topKmh = 2300; assert.deepEqual(awardBadges(p).map((b) => b.id), ['speed-demon']); assert.equal(awardBadges(p).length, 0);
  assert.deepEqual(parseProgress('{oops'), emptyProgress()); assert.deepEqual(parseProgress('{"discovered":["nope","everest",3]}').discovered, ['everest']);
});
test('gyro tilt is right-positive in portrait and landscape', () => {
  assert.ok(gravityToTilt(45, 20, 0).steer > 5); assert.ok(Math.abs(gravityToTilt(45, 0, 0).pitch - 45) < 1e-9);
  // landscape-primary, screen 45° up: device rolled so its +x edge is up; then dip the screen's right (device bottom)
  assert.ok(Math.abs(gravityToTilt(0, -45, 90).pitch - 45) < 1e-9); assert.ok(gravityToTilt(20, -45, 90).steer > 5);
  assert.equal(shapeAxis(2, 2.5, 28), 0); assert.equal(shapeAxis(-90, 2.5, 28), -1);
});
