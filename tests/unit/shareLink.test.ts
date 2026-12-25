import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildShareUrl,
  decodeShareHash,
  encodeShareHash,
  shareStateToSettings,
  type ShareViewState,
} from '../../src/engine/shareLink.ts';

const SAMPLE: ShareViewState = {
  lat: 44.52,
  lon: 10.84,
  distance: 26.4,
  tiltDeg: 48,
  azDeg: 24.5,
  projection: 'plane',
  shadingStyle: 'swissImhof',
  exag: 145,
  drainWater: true,
  reliefContours: true,
  reliefHachures: false,
  analemma: 'off',
  terrainMode: 'terrain',
  historicalMap: 'piriReis1513',
  showFlights: true,
  showPeaks: true,
  showCities: true,
  playing: false,
  timeMs: Date.UTC(2026, 11, 25, 16, 45, 0),
};

test('shareable view hash round-trips camera, shading, exaggeration, overlays, and UTC time', () => {
  const hash = encodeShareHash(SAMPLE);
  assert.ok(hash.startsWith('#lat=44.52'));
  const parsed = decodeShareHash(hash);
  assert.ok(parsed);
  assert.equal(parsed.lat, 44.52);
  assert.equal(parsed.lon, 10.84);
  assert.equal(parsed.distance, 26.4);
  assert.equal(parsed.tiltDeg, 48);
  assert.equal(parsed.azDeg, 24.5);
  assert.equal(parsed.projection, 'plane');
  assert.equal(parsed.shadingStyle, 'swissImhof');
  assert.equal(parsed.exag, 145);
  assert.equal(parsed.drainWater, true);
  assert.equal(parsed.reliefContours, true);
  assert.equal(parsed.reliefHachures, false);
  assert.equal(parsed.historicalMap, 'piriReis1513');
  assert.equal(parsed.showFlights, true);
  assert.equal(parsed.showPeaks, true);
  assert.equal(parsed.showCities, true);
  assert.equal(parsed.playing, false);
  assert.equal(parsed.timeMs, SAMPLE.timeMs);

  const patch = shareStateToSettings(parsed);
  assert.equal(patch.shadingStyle, 'swissImhof');
  assert.equal(patch.flightExag, 145);
  assert.equal(patch.drainWater, true);
  assert.equal(patch.historicalMap, 'piriReis1513');
});

test('decodeShareHash safely clamps out-of-range numbers and rejects malformed hashes', () => {
  assert.equal(decodeShareHash(''), null);
  assert.equal(decodeShareHash('#no-equals'), null);
  assert.equal(decodeShareHash('#lat=abc&lon=10'), null);
  const clamped = decodeShareHash('#lat=120&lon=210&d=9999&t=-10&x=999&p=invalid&s=bad&w=1&an=moonGlobe');
  assert.ok(clamped);
  assert.equal(clamped.lat, 90);
  assert.equal(clamped.lon, -150);
  assert.equal(clamped.distance, 620);
  assert.equal(clamped.tiltDeg, 0);
  assert.equal(clamped.exag, 500);
  assert.equal(clamped.projection, 'globe');
  assert.equal(clamped.shadingStyle, 'eduardWarm');
  assert.equal(clamped.drainWater, false);
  assert.equal(clamped.analemma, 'moonGlobe');
});

test('buildShareUrl replaces prior fragment cleanly', () => {
  const url = buildShareUrl('https://example.com/atlas#old=1', SAMPLE);
  assert.ok(url.startsWith('https://example.com/atlas#lat='));
  assert.ok(!url.includes('old=1'));
});
