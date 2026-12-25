import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeVehicleLod,
  isLikelyLakeSrgb,
  seabedDisplacementFactor,
  surfaceElevationForMode,
} from '../../src/engine/vehicleLod.ts';

test('slower vehicles show far more cities, peaks, and tighter detail than fast jets and shuttles', () => {
  const heli = computeVehicleLod({ mode: 'flight', vehicleId: 'helicopter', speedKmh: 120, altitudeM: 800 });
  const cessna = computeVehicleLod({ mode: 'flight', vehicleId: 'cessna', speedKmh: 190, altitudeM: 2200 });
  const airliner = computeVehicleLod({ mode: 'flight', vehicleId: 'airliner', speedKmh: 880, altitudeM: 11000 });
  const fighter = computeVehicleLod({ mode: 'flight', vehicleId: 'fighter', speedKmh: 2100, altitudeM: 15000 });
  const shuttle = computeVehicleLod({ mode: 'flight', vehicleId: 'shuttle', speedKmh: 18000, altitudeM: 180000 });

  assert.equal(heli.tier, 'ultra');
  assert.equal(heli.meshDensity, 'ultra');
  assert.equal(heli.showMinorFeatures, true);
  assert.equal(shuttle.tier, 'orbital');
  assert.equal(shuttle.showMinorFeatures, false);

  assert.ok(heli.maxCities > airliner.maxCities, 'Helicopter must show more cities than airliner');
  assert.ok(cessna.maxCities > fighter.maxCities, 'Cessna must show more cities than fighter');
  assert.ok(fighter.maxCities >= shuttle.maxCities, 'Fighter must show >= cities than shuttle');
  assert.ok(heli.maxPeaks > fighter.maxPeaks, 'Helicopter must show more peak names than fighter');
  assert.ok(shuttle.labelRadiusKm > fighter.labelRadiusKm && fighter.labelRadiusKm > heli.labelRadiusKm);
  assert.ok(shuttle.cameraPullbackFactor > fighter.cameraPullbackFactor && fighter.cameraPullbackFactor > heli.cameraPullbackFactor);
});

test('explicit reliefDetail override upgrades mesh density even at orbital altitude', () => {
  const autoOrbital = computeVehicleLod({ mode: 'flight', vehicleId: 'shuttle', speedKmh: 25000, altitudeM: 250000, reliefDetail: 'auto' });
  const ultraOrbital = computeVehicleLod({ mode: 'flight', vehicleId: 'shuttle', speedKmh: 25000, altitudeM: 250000, reliefDetail: 'ultra' });
  assert.equal(autoOrbital.meshDensity, 'standard');
  assert.equal(ultraOrbital.meshDensity, 'ultra');
});

test('drainWater exposes negative seabed depths for ground clearance and deeper relief displacement', () => {
  assert.equal(surfaceElevationForMode(-8893, true), -8893);
  assert.equal(surfaceElevationForMode(-8893, false), 0);
  assert.equal(surfaceElevationForMode(4806, true), 4806);
  assert.equal(surfaceElevationForMode(4806, false), 4806);
  assert.ok(seabedDisplacementFactor(true) > seabedDisplacementFactor(false));
});

test('inland lake mask matches measured Blue Marble lake pixels without flagging forest or desert', () => {
  // Real measured pixels from public/textures/day.webp and relief.webp
  assert.equal(isLikelyLakeSrgb(1, 4, 8, 127 / 255), true, 'Lake Superior');
  assert.equal(isLikelyLakeSrgb(1, 3, 5, 128 / 255), true, 'Lake Michigan');
  assert.equal(isLikelyLakeSrgb(2, 7, 3, 129 / 255), true, 'Lake Victoria');
  assert.equal(isLikelyLakeSrgb(0, 2, 2, 122 / 255), true, 'Lake Tanganyika');
  assert.equal(isLikelyLakeSrgb(4, 8, 8, 115 / 255), true, 'Lake Baikal');
  assert.equal(isLikelyLakeSrgb(0, 2, 6, 122 / 255), true, 'Great Bear Lake');

  // Non-lake land samples must stay dry land
  assert.equal(isLikelyLakeSrgb(27, 41, 12, 128 / 255), false, 'Amazon forest');
  assert.equal(isLikelyLakeSrgb(209, 170, 119, 126 / 255), false, 'Sahara desert');
  assert.equal(isLikelyLakeSrgb(132, 134, 126, 76 / 255), false, 'Alps rock/shadow');
  assert.equal(isLikelyLakeSrgb(248, 253, 254, 131 / 255), false, 'Greenland ice');
});
