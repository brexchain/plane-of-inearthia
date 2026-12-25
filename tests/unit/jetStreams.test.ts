import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JET_BELTS, buildJetBeltRibbons, buildJetOptimizedTrack,
  compareJetRoute, computeJetLatBendDeg, jetWindAt,
} from '../../src/engine/jetStreamData.ts';
import {
  miniHeadingAngleRad, projectMiniGlobe, projectMiniPlane,
} from '../../src/engine/landOutline.ts';

const AKL = { lat: -37.0081, lon: 174.7917 };
const SYD = { lat: -33.9461, lon: 151.1772 };
const SCL = { lat: -33.393, lon: -70.7858 };
const JFK = { lat: 40.6398, lon: -73.7789 };
const LHR = { lat: 51.4706, lon: -0.4619 };

test('jetWindAt models fast W→E Polar Jets and E→W Tropical Trade Winds', () => {
  const spEast = jetWindAt(-48.0, -125, 90);
  const spWest = jetWindAt(-48.0, -125, 270);
  assert.equal(spEast.beltId, 'sp-jet');
  assert.equal(spEast.dirLabel, 'W → E');
  assert.ok(spEast.windSpeedKmh >= 180, `Expected Southern Polar Jet >= 180 km/h, got ${spEast.windSpeedKmh}`);
  assert.ok(spEast.tailwindKmh >= 170, `Heading east in S. Polar Jet must have >= 170 km/h tailwind, got ${spEast.tailwindKmh}`);
  assert.ok(spWest.tailwindKmh <= -170, `Heading west in S. Polar Jet must face <= -170 km/h headwind, got ${spWest.tailwindKmh}`);

  const tradeWest = jetWindAt(0, -140, 270);
  assert.equal(tradeWest.beltId, 'trades');
  assert.equal(tradeWest.dirLabel, 'E → W');
  assert.ok(tradeWest.tailwindKmh > 40, `Heading west in Trade Easterlies should have positive tailwind, got ${tradeWest.tailwindKmh}`);
});

test('AKL→SCL & SYD→SCL longer curved jet routes fly faster and save fuel vs direct great circle', () => {
  for (const [label, from, to] of [['AKL→SCL', AKL, SCL], ['SYD→SCL', SYD, SCL], ['JFK→LHR', JFK, LHR]] as const) {
    const cmp = compareJetRoute(from, to, 890);
    assert.equal(cmp.directionMode, 'eastbound-tailwind', `${label} should be eastbound-tailwind`);
    assert.ok(cmp.jetRouteKm > cmp.directKm, `${label} curved jet track must be longer than direct great circle (${cmp.jetRouteKm} vs ${cmp.directKm})`);
    assert.ok(cmp.jetGroundSpeedKmh > cmp.directGroundSpeedKmh, `${label} jet GS (${cmp.jetGroundSpeedKmh}) should exceed direct GS (${cmp.directGroundSpeedKmh})`);
    assert.ok(cmp.timeSavedMin >= 5, `${label} should save >= 5 min despite longer distance, got ${cmp.timeSavedMin}`);
    assert.ok(cmp.fuelSavedPct > 1, `${label} should save fuel, got ${cmp.fuelSavedPct}%`);
  }

  // Flat-disk chord across the Southern Ocean is dramatically inflated compared to true great circle
  const aklScl = compareJetRoute(AKL, SCL, 890);
  assert.ok(aklScl.flatChordKm > aklScl.directKm * 1.5, `AKL→SCL flat chord (${aklScl.flatChordKm}) should far exceed spherical distance (${aklScl.directKm})`);
});

test('SCL→AKL & SCL→SYD longer curved detours dodge Roaring Fifties headwinds and save time', () => {
  for (const [label, from, to] of [['SCL→AKL', SCL, AKL], ['SCL→SYD', SCL, SYD]] as const) {
    const bend = computeJetLatBendDeg(from, to);
    assert.ok(Math.abs(bend) >= 6, `${label} westbound detour should curve significantly (>= 6°), got ${bend}`);
    const cmp = compareJetRoute(from, to, 890);
    assert.equal(cmp.directionMode, 'westbound-headwind-avoidance');
    assert.ok(cmp.jetRouteKm > cmp.directKm, `${label} headwind-avoidance track should be longer than direct`);
    assert.ok(cmp.avgJetWindKmh > cmp.avgDirectWindKmh, `${label} detour should cut headwind (${cmp.avgJetWindKmh} vs ${cmp.avgDirectWindKmh})`);
    assert.ok(cmp.timeSavedMin >= 8, `${label} detour should save >= 8 min, got ${cmp.timeSavedMin}`);
  }
  const track = buildJetOptimizedTrack(AKL, SCL, 40);
  assert.equal(track.length, 41);
  assert.ok(Math.abs(track[0]!.lat - AKL.lat) < 0.01 && Math.abs(track[40]!.lat - SCL.lat) < 0.01);
});

test('buildJetBeltRibbons builds 2 streamlines per global jet belt', () => {
  assert.equal(JET_BELTS.length, 5);
  for (const b of JET_BELTS) {
    const lines = buildJetBeltRibbons(b, 80);
    assert.equal(lines.length, 2);
    assert.equal(lines[0]!.length, 81);
    assert.ok(lines[0]!.every((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon)));
  }
});

test('mini-map Globe and Plane projection helpers center accurately and orient headings', () => {
  const gCenter = projectMiniGlobe(-33.4, -70.8, -33.4, -70.8, 100, 160, 160);
  assert.equal(gCenter.visible, true);
  assert.ok(Math.abs(gCenter.x - 160) < 0.01 && Math.abs(gCenter.y - 160) < 0.01);

  const gAnti = projectMiniGlobe(33.4, 109.2, -33.4, -70.8, 100, 160, 160);
  assert.equal(gAnti.visible, false);

  const pNorth = projectMiniPlane(90, 0, 100, 160, 160);
  assert.ok(Math.hypot(pNorth.x - 160, pNorth.y - 160) < 0.01);

  const pSouth = projectMiniPlane(-90, 0, 100, 160, 160);
  assert.ok(Math.abs(Math.hypot(pSouth.x - 160, pSouth.y - 160) - 100) < 0.01);

  // Heading East (90°) on orthographic globe centered on equator should rotate +90° (PI/2 radians)
  const eastRad = miniHeadingAngleRad('globe', 0, 0, 90, 0, 0);
  assert.ok(Math.abs(eastRad - Math.PI / 2) < 0.05, `Expected +PI/2 for East on globe, got ${eastRad}`);
});
