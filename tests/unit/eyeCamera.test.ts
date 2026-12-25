import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { EYE_ALTITUDES } from '../../src/types/earth';
import {
  FAR_EYE_M,
  applyEyeZoomStep,
  computeFarEyePose,
  defaultPitchForAltitude,
  eyeUnits,
  getZoomTier,
  stepZoomPreset,
} from '../../src/engine/eyeCamera';

test('getZoomTier maps all 8 EYE_ALTITUDES presets and intermediate altitudes accurately', () => {
  for (let i = 0; i < EYE_ALTITUDES.length; i++) {
    const tier = getZoomTier(EYE_ALTITUDES[i]!.meters);
    assert.equal(tier.tier, i + 1);
    assert.equal(tier.total, 8);
    assert.equal(tier.exact, true);
    assert.equal(tier.label, EYE_ALTITUDES[i]!.label);
  }
  const mid = getZoomTier(36000);
  assert.equal(mid.tier, 5);
  assert.equal(mid.exact, false);
  assert.equal(mid.label, 'Stratosphere');
});

test('stepZoomPreset walks cleanly across all 8 zoom levels and clamps endpoints', () => {
  assert.equal(stepZoomPreset(0, -1), 0);
  let cur = 0;
  for (let i = 1; i < EYE_ALTITUDES.length; i++) {
    cur = stepZoomPreset(cur, 1);
    assert.equal(cur, EYE_ALTITUDES[i]!.meters);
  }
  assert.equal(stepZoomPreset(cur, 1), EYE_ALTITUDES[EYE_ALTITUDES.length - 1]!.meters);
  assert.equal(stepZoomPreset(35000, -1), 11000);
  assert.equal(stepZoomPreset(35000, 1), 420000);
});

test('eyeUnits expands significantly above ISS altitude into deep orbital space', () => {
  const strat = eyeUnits(35000);
  const iss = eyeUnits(420000);
  const highOrbit = eyeUnits(42000000);
  assert.ok(iss > strat);
  assert.ok(highOrbit > iss + 30);
});

test('Stratosphere zoom out widens FOV then climbs into orbit, and zoom in descends back to anchor', () => {
  let st = {
    eyeAltitudeM: 35000,
    eyeAnchorAltM: 35000,
    eyeFov: 75,
    farZoom: 1,
    eyePitch: defaultPitchForAltitude(35000) ?? -14,
  };
  assert.equal(st.eyePitch, -14);

  // Zooming IN first stays at Stratosphere and narrows telephoto FOV
  const zoomedIn = applyEyeZoomStep(st, 1.3);
  assert.equal(zoomedIn.eyeAltitudeM, 35000);
  assert.ok(zoomedIn.eyeFov < 75);

  // Zooming OUT widens FOV to 96 then lifts altitude smoothly above 35 km
  for (let i = 0; i < 12; i++) st = applyEyeZoomStep(st, 0.78);
  assert.ok(st.eyeAltitudeM > 420000, `expected climbed altitude > ISS, got ${st.eyeAltitudeM}`);
  assert.ok(st.eyePitch < -14, 'pitch should tilt down toward Earth limb as altitude rises');

  // Zooming OUT even further reaches Moon far-eye mode seamlessly
  for (let i = 0; i < 16; i++) st = applyEyeZoomStep(st, 0.75);
  assert.ok(st.eyeAltitudeM >= FAR_EYE_M);

  // Zooming IN from high orbit (below FAR_EYE_M) descends back to anchor without diving past it
  let climbed = { eyeAltitudeM: 5000000, eyeAnchorAltM: 35000, eyeFov: 96, farZoom: 1, eyePitch: -45 };
  for (let i = 0; i < 20; i++) climbed = applyEyeZoomStep(climbed, 1.4);
  assert.equal(climbed.eyeAltitudeM, 35000);
  assert.ok(climbed.eyeFov <= 96);
});

test('Moon and Sun views support multi-angle 3D orbiting and wide zoom out in both Globe and Plane', () => {
  const basePos = new Vector3();
  const baseUp = new Vector3();
  const rotPos = new Vector3();
  const rotUp = new Vector3();

  // Globe Moon view
  const basePose = computeFarEyePose(
    { subBody: { lat: 15, lon: 40 }, morph: 1, sunView: false, orbitYawDeg: 0, orbitPitchDeg: 0, farZoom: 1, aspect: 1.6 },
    basePos,
    baseUp,
  );
  const orbPose = computeFarEyePose(
    { subBody: { lat: 15, lon: 40 }, morph: 1, sunView: false, orbitYawDeg: 95, orbitPitchDeg: 35, farZoom: 6, aspect: 1.6 },
    rotPos,
    rotUp,
  );
  assert.ok(orbPose.fov > basePose.fov * 4, 'zooming out in Moon view should widen FOV substantially');
  assert.ok(basePos.distanceTo(rotPos) > 1000, 'orbiting yaw/pitch must move camera angle around Earth');
  assert.ok(Number.isFinite(rotPos.x) && Number.isFinite(rotUp.y));

  // Plane Sun view edge-on tilt
  const planeBase = new Vector3();
  const planeEdge = new Vector3();
  const pUp1 = new Vector3();
  const pUp2 = new Vector3();
  computeFarEyePose(
    { subBody: { lat: -23.4, lon: -90 }, morph: 0, sunView: true, orbitYawDeg: 0, orbitPitchDeg: 0, farZoom: 1, aspect: 1.6 },
    planeBase,
    pUp1,
  );
  const planeEdgePose = computeFarEyePose(
    { subBody: { lat: -23.4, lon: -90 }, morph: 0, sunView: true, orbitYawDeg: 60, orbitPitchDeg: -88, farZoom: 4, aspect: 1.6 },
    planeEdge,
    pUp2,
  );
  assert.ok(Math.abs(planeEdge.y) < 150, 'tilting down -88 deg in Plane mode gives an edge-on horizon view');
  assert.ok(Math.abs(planeEdge.length() - planeEdgePose.distance) < 1e-3);
  assert.ok(pUp2.length() > 0.99);
});
