import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SETTINGS, SHADING_STYLES } from '../../src/types/earth.ts';
import {
  IMHOF_LIGHT_RIG,
  SHADING_STYLES_META,
  contourIntervalsM,
  imhofAerialClarity,
  lightSpecToEnu,
  shadingStyleIndex,
  shadingStyleMeta,
} from '../../src/engine/reliefShading.ts';

test('default settings start in Globe mode with Eduard Warm relief, Sun analemma, contours, and rock hachures', () => {
  assert.equal(DEFAULT_SETTINGS.projection, 'globe');
  assert.equal(DEFAULT_SETTINGS.shadingStyle, 'eduardWarm');
  assert.equal(DEFAULT_SETTINGS.analemma, 'sunGlobe');
  assert.equal(DEFAULT_SETTINGS.tiltDeg, 52);
  assert.equal(DEFAULT_SETTINGS.reliefContours, true);
  assert.equal(DEFAULT_SETTINGS.reliefHachures, true);
  assert.equal(DEFAULT_SETTINGS.drainWater, false);
});

test('all shading styles map uniquely to shader uniform indices 0..3', () => {
  assert.equal(SHADING_STYLES_META.length, SHADING_STYLES.length);
  const seen = new Set<number>();
  for (const style of SHADING_STYLES) {
    const idx = shadingStyleIndex(style);
    assert.ok(idx >= 0 && idx < SHADING_STYLES.length);
    assert.ok(!seen.has(idx), `duplicate shader index ${idx}`);
    seen.add(idx);
    assert.ok(shadingStyleMeta(style).label.length > 0);
  }
});

test('Imhof multi-directional light rig weights sum to 1.0 and vectors are unit length', () => {
  const totalWeight = IMHOF_LIGHT_RIG.reduce((acc, l) => acc + l.weight, 0);
  assert.ok(Math.abs(totalWeight - 1.0) < 1e-6, `expected weight sum 1.0, got ${totalWeight}`);
  for (const spec of IMHOF_LIGHT_RIG) {
    const [e, n, u] = lightSpecToEnu(spec);
    const len = Math.hypot(e, n, u);
    assert.ok(Math.abs(len - 1.0) < 1e-6, `non-unit light vector ${spec.id}: ${len}`);
    assert.ok(u > 0, `light ${spec.id} must shine from above horizon`);
  }
  // Primary NW key light comes from negative East, positive North
  const [eNw, nNw] = lightSpecToEnu(IMHOF_LIGHT_RIG[0]!);
  assert.ok(eNw < 0 && nNw > 0);
});

test('aerial perspective clarity rises monotonically from deep trenches to Himalayan summits', () => {
  const trench = imhofAerialClarity(-8500, true);
  const coast = imhofAerialClarity(0, true);
  const alpine = imhofAerialClarity(4000, true);
  const everest = imhofAerialClarity(8849, true);
  assert.equal(trench, 0);
  assert.ok(coast > trench && alpine > coast && everest === 1);
});

test('contour intervals provide major multiples above minor steps', () => {
  const c = contourIntervalsM(true);
  assert.ok(c.landMajorM > c.landMinorM);
  assert.ok(c.seaMajorM > c.seaMinorM);
  assert.equal(c.landMajorM % c.landMinorM, 0);
});
