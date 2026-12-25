import test from 'node:test';
import assert from 'node:assert/strict';
import { getAncientSiteDetail, listInspectableSites } from '../../src/data/ancientSiteDetails';
import { LIDAR_SITES, lidarSiteById } from '../../src/data/lidarSites';
import { VOLCANOES, VOLCANIC_BELTS, ringOfFireLengthKm, volcanoById, volcanoesInRingOfFire } from '../../src/data/volcanoes';
import { decodeShareHash, encodeShareHash, type ShareViewState } from '../../src/engine/shareLink';

test('ancient sites catalog covers Giza, Stonehenge, Carnac, Nazca, and Chilean geoglyphs', () => {
  const required = [
    ['pyramid', 'giza'],
    ['pyramid', 'chichen-itza'],
    ['pyramid', 'meroe'],
    ['lidar', 'stonehenge'],
    ['lidar', 'carnac'],
    ['lidar', 'nazca'],
    ['lidar', 'atacama-giant'],
    ['lidar', 'pintados'],
    ['lidar', 'sajama'],
    ['lidar', 'machu-picchu'],
    ['lidar', 'easter-island'],
    ['lidar', 'gobekli-tepe'],
    ['lidar', 'petra'],
  ] as const;

  for (const [kind, id] of required) {
    const d = getAncientSiteDetail(kind, id);
    assert.ok(d, `Missing detailed record for ${kind}:${id}`);
    assert.ok(d.deepFacts.length >= 3, `${id} should have rich deepFacts`);
    assert.ok(d.scaleM > 0, `${id} scaleM must be positive`);
    assert.ok(Math.abs(d.lat) <= 90 && Math.abs(d.lon) <= 180, `${id} coords out of range`);
  }
  assert.ok(listInspectableSites().length >= 14);
});

test('LIDAR_SITES includes Nazca Lines and Atacama Giant in Chile', () => {
  assert.ok(LIDAR_SITES.length >= 16);
  const nazca = lidarSiteById('nazca');
  const atacama = lidarSiteById('atacama-giant');
  const pintados = lidarSiteById('pintados');
  assert.equal(nazca?.cc, 'PE');
  assert.equal(atacama?.cc, 'CL');
  assert.equal(pintados?.cc, 'CL');
});

test('volcanoes dataset has unique IDs, valid coordinates, and realistic Ring of Fire length', () => {
  const ids = new Set<string>();
  for (const v of VOLCANOES) {
    assert.ok(!ids.has(v.id), `Duplicate volcano id: ${v.id}`);
    ids.add(v.id);
    assert.ok(Math.abs(v.lat) <= 90 && Math.abs(v.lon) <= 180, `${v.id} invalid coords`);
    assert.ok(v.elevationM > -11000 && v.elevationM < 9000, `${v.id} invalid elevation`);
    assert.ok(v.facts.length >= 1, `${v.id} missing facts`);
  }
  assert.ok(VOLCANOES.length >= 40);
  assert.ok(volcanoById('fuji')?.ringOfFire === true);
  assert.ok(volcanoById('yellowstone')?.status === 'supervolcano');
  assert.ok(volcanoesInRingOfFire().length >= 20);
  assert.ok(VOLCANIC_BELTS.filter((b) => b.primary).length >= 2);
  const km = ringOfFireLengthKm();
  assert.ok(km > 32000 && km < 55000, `Unexpected Ring of Fire length: ${km} km`);
});

test('shareLink roundtrips showVolcanoes cleanly', () => {
  const state: ShareViewState = {
    lat: 35.36,
    lon: 138.73,
    distance: 42,
    tiltDeg: 52,
    azDeg: 138.7,
    projection: 'globe',
    shadingStyle: 'eduardWarm',
    exag: 100,
    drainWater: true,
    reliefContours: true,
    reliefHachures: true,
    analemma: 'off',
    terrainMode: 'terrain',
    historicalMap: null,
    showFlights: false,
    showPeaks: true,
    showCities: true,
    showVolcanoes: true,
    playing: false,
  };
  const hash = encodeShareHash(state);
  assert.ok(hash.includes('vf=1'));
  const decoded = decodeShareHash(hash);
  assert.equal(decoded?.showVolcanoes, true);
});
