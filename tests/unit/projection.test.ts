import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DISK_R, GLOBE_R, flatChordKm, greatCircleKm, projectTo, unproject, destination, bearingDeg } from '../../src/engine/projection.ts';
test('project/unproject round-trips through the morph', () => {
  for (const m of [0, 0.02, 0.5, 1]) for (const [lat, lon] of [[48.2, 16.4], [-53.2, -70.9], [0, 179], [-80, 10]] as const) {
    const r = unproject(projectTo(lat, lon, 0, m, new Vector3()), m);
    assert.ok(Math.abs(r.lat - lat) < 1e-6 && Math.abs(r.lon - lon) < 1e-6, `${m} ${lat} ${lon} → ${r.lat} ${r.lon}`);
  }
});
test('endpoints', () => {
  assert.ok(Math.abs(projectTo(-90, 0, 0, 0, new Vector3()).length() - DISK_R) < 1e-9);
  assert.ok(Math.abs(projectTo(-33, 151, 0, 1, new Vector3()).length() - GLOBE_R) < 1e-9);
});
test('distances', () => {
  const scl = { lat: -33.39, lon: -70.79 }, syd = { lat: -33.95, lon: 151.18 };
  assert.ok(Math.abs(greatCircleKm(scl, syd) - 11340) < 60);
  assert.ok(flatChordKm(scl, syd) > 24000);
  const p = destination(scl, bearingDeg(scl, syd), greatCircleKm(scl, syd));
  assert.ok(greatCircleKm(p, syd) < 0.01);
});
