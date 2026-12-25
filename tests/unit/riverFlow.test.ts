import test from 'node:test';
import assert from 'node:assert/strict';
import { RIVERS } from '../../src/data/worldGeography.ts';
import {
  advanceFlowProgress,
  buildRiverSampleTable,
  countMissingContinentRivers,
  riverFlowDotCount,
  sampleRiverAt,
} from '../../src/engine/riverFlow.ts';

test('every inhabited continent has its major rivers present with valid source→mouth paths', () => {
  const missing = countMissingContinentRivers(RIVERS);
  assert.deepEqual(missing, [], `Missing continental rivers: ${missing.join(', ')}`);
  assert.ok(RIVERS.length >= 36, `Expected >= 36 rivers, got ${RIVERS.length}`);
  for (const r of RIVERS) {
    assert.ok(r.path && r.path.length >= 5, `River ${r.id} path too short`);
    const tbl = buildRiverSampleTable(r.id, r.path);
    assert.ok(tbl.lengthKm > 150, `River ${r.id} length unexpectedly short: ${tbl.lengthKm}`);
  }
});

test('sampleRiverAt interpolates monotonically from source (t=0) to mouth (t=1)', () => {
  const nile = RIVERS.find((r) => r.id === 'nile')!;
  const tbl = buildRiverSampleTable(nile.id, nile.path!);
  const start = sampleRiverAt(tbl, 0);
  const mid = sampleRiverAt(tbl, 0.5);
  const end = sampleRiverAt(tbl, 1);

  assert.ok(Math.abs(start.lat - nile.path![0]!.lat) < 1e-6);
  assert.ok(Math.abs(end.lat - nile.path![nile.path!.length - 1]!.lat) < 1e-6);
  // Nile flows south → north (Lake Victoria ~0.4°N to Mediterranean Delta ~31.4°N)
  assert.ok(start.lat < mid.lat && mid.lat < end.lat, `Expected Nile to flow north: ${start.lat} -> ${mid.lat} -> ${end.lat}`);
});

test('riverFlowDotCount scales with length and advanceFlowProgress wraps downstream', () => {
  assert.equal(riverFlowDotCount(300, 4, 14), 4);
  assert.equal(riverFlowDotCount(6650, 4, 14), 14);
  const next = advanceFlowProgress(0.95, 1.0, 2000, 400);
  assert.ok(next >= 0 && next < 0.25, `Expected wrap near start, got ${next}`);
});
