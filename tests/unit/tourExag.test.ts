import test from 'node:test';
import assert from 'node:assert/strict';
import { AIRCRAFT_IDS, DEFAULT_SETTINGS } from '../../src/types/earth.ts';
import { TOUR_PLAYLISTS, TOUR_STOPS, clampTourIndex, filterTourStops } from '../../src/data/tourStops.ts';
import { KM_PER_UNIT } from '../../src/engine/projection.ts';
import {
  DEFAULT_FLIGHT_EXAG,
  DEM_PEAK_SCALE,
  FLIGHT_EXAG_MAX,
  FLIGHT_EXAG_MIN,
  flightHeightUnits,
  flightRenderAltUnits,
  terrainHeightUnits,
  terrainSyncExag,
} from '../../src/engine/flightRadarData.ts';

test('default exaggeration is 100x, Kobayashi is disabled by default, and exag scales 1x to 500x', () => {
  assert.equal(DEFAULT_FLIGHT_EXAG, 100);
  assert.equal(DEFAULT_SETTINGS.flightExag, 100);
  assert.equal(DEFAULT_SETTINGS.showKobayashi, false);
  assert.equal(FLIGHT_EXAG_MIN, 1);
  assert.equal(FLIGHT_EXAG_MAX, 500);
  assert.equal(terrainSyncExag(0), 1);
  assert.equal(terrainSyncExag(100), 100);
  assert.equal(terrainSyncExag(500), 500);
  assert.equal(terrainSyncExag(999), 500);
});

test('DEM_PEAK_SCALE renders cruise jets at true proportional height above DEM Himalayan peaks', () => {
  const demCrestM = 5814; // max Himalayan cell height in downsampled relief.webp
  const demEverestCellM = 5093; // Mount Everest coordinate cell in relief.webp
  const jetCrest = flightRenderAltUnits(11278, demCrestM, true, 100, 0.012, DEM_PEAK_SCALE);
  const ratioCrest = jetCrest.planeU / jetCrest.groundU;
  const jetEverest = flightRenderAltUnits(11278, demEverestCellM, true, 100, 0.012, DEM_PEAK_SCALE);
  const ratioEverest = jetEverest.planeU / jetEverest.groundU;
  assert.ok(ratioCrest > 1.08 && ratioCrest < 1.25, `Expected ~1.13x crest ratio, got ${ratioCrest.toFixed(3)}x`);
  assert.ok(ratioEverest > 1.22 && ratioEverest < 1.34, `Expected ~1.28x Everest ratio, got ${ratioEverest.toFixed(3)}x`);
  const jet500 = flightRenderAltUnits(11278, demEverestCellM, true, 500, 0.012, DEM_PEAK_SCALE);
  assert.ok(Math.abs(jet500.planeU / jet500.groundU - ratioEverest) < 1e-6, 'Relative height ratio stays invariant across 100x-500x');
});

test('radar plane altitude stays at exact relative height above exaggerated ground and drained trenches', () => {
  // FL370 (11,278 m) over Mount Everest (8,849 m) at 500x exaggeration
  const everest = flightRenderAltUnits(11278, 8849, true, 500);
  const expectedGapU = ((11278 - 8849) / 1000 / KM_PER_UNIT) * 500;
  assert.ok(everest.planeU > everest.groundU, 'plane must stay above exaggerated Everest');
  assert.ok(Math.abs((everest.planeU - everest.groundU) - expectedGapU) < 1e-6, 'relative clearance must match exact 500x scale');

  // Low climb (1,500 m) over high plateau (2,400 m) never clips inside terrain
  const climb = flightRenderAltUnits(1500, 2400, true, 250);
  assert.ok(climb.planeU >= climb.groundU + 0.011, 'climbing aircraft must clear exaggerated terrain');

  // Over drained Mariana Trench (-10,935 m) at 500x exaggeration, stem drops to drained seabed floor
  const mariana = flightRenderAltUnits(11278, -10935, true, 500);
  assert.ok(Math.abs(mariana.groundU - terrainHeightUnits(-10935, true, 500)) < 1e-6);
  assert.ok(mariana.groundU < -25, 'drained Mariana Trench must plunge below -25 units at 500x');
  assert.ok(Math.abs(mariana.planeU - flightHeightUnits(11278, 500)) < 1e-6);

  // When water is restored, ocean floor is clamped at sea level (0)
  const flooded = flightRenderAltUnits(11278, -10935, false, 500);
  assert.equal(flooded.groundU, 0);
});

test('guided tour stops cover required regions with valid coordinates, angles, and aircraft', () => {
  assert.ok(TOUR_STOPS.length >= 8, 'tour should provide a rich set of curated stops');
  const ids = new Set<string>();
  const cats = new Set<string>();
  for (const s of TOUR_STOPS) {
    assert.ok(!ids.has(s.id), `duplicate tour id: ${s.id}`);
    ids.add(s.id);
    cats.add(s.category);
    assert.ok(s.target.lat >= -90 && s.target.lat <= 90, `${s.id} invalid lat`);
    assert.ok(s.target.lon >= -180 && s.target.lon <= 180, `${s.id} invalid lon`);
    assert.ok(s.distance > 0 && s.tiltDeg >= 0 && s.tiltDeg <= 85, `${s.id} invalid camera`);
    assert.ok(s.exag >= 1 && s.exag <= 500, `${s.id} invalid exag`);
    assert.ok(s.detailView.exag >= 1 && s.detailView.exag <= 500, `${s.id} invalid detail exag`);
    assert.ok(AIRCRAFT_IDS.includes(s.flyAround.aircraft), `${s.id} invalid aircraft`);
  }
  assert.equal(TOUR_STOPS[0]!.id, 'eduard-globe-analemma');
  assert.equal(TOUR_STOPS[0]!.projection, 'globe');
  assert.equal(TOUR_STOPS[0]!.shadingStyle, 'eduardWarm');
  assert.equal(TOUR_STOPS[0]!.analemma, 'sunGlobe');
  const styles = new Set(TOUR_STOPS.map((s) => s.shadingStyle));
  assert.ok(styles.has('eduardWarm') && styles.has('swissImhof') && styles.has('pattersonAtlas') && styles.has('satellite'), 'tour must cover all 4 shaded map styles');
  assert.ok(ids.has('anz-tasman'), 'must include Australia & New Zealand comparison');
  assert.ok(ids.has('mariana-trench'), 'must include Mariana Trench');
  assert.ok(ids.has('himalayas'), 'must include Himalayan peaks');
  assert.ok(ids.has('polar-radar'), 'must include Polar Flight Radar');
  assert.ok(cats.has('shading') && cats.has('continents') && cats.has('trenches') && cats.has('peaks') && cats.has('radar'));
});

test('clampTourIndex wraps seamlessly across tour boundaries', () => {
  assert.equal(clampTourIndex(-1, 10), 9);
  assert.equal(clampTourIndex(0, 10), 0);
  assert.equal(clampTourIndex(10, 10), 0);
  assert.equal(clampTourIndex(11, 10), 1);
});

test('themed tour playlists return populated subsets including seabed, plates, and sky stops', () => {
  for (const pl of TOUR_PLAYLISTS) {
    const list = filterTourStops(pl.id);
    assert.ok(list.length >= 4, `playlist ${pl.id} should have at least 4 stops`);
  }
  assert.equal(filterTourStops('all').length, TOUR_STOPS.length);
  assert.ok(filterTourStops('plates').some((s) => s.shadingStyle === 'swissImhof'));
  assert.ok(filterTourStops('plates').some((s) => s.shadingStyle === 'pattersonAtlas'));
  assert.ok(filterTourStops('seabed').some((s) => s.id === 'iceland-ridge'));
  assert.ok(filterTourStops('seabed').some((s) => s.id === 'lake-baikal'));
  assert.ok(filterTourStops('sky').some((s) => s.id === 'lunar-analemma'));
  assert.ok(filterTourStops('sky').some((s) => s.id === 'piri-reis-1513'));
});
