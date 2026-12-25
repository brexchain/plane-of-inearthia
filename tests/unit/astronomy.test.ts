import test from 'node:test';
import assert from 'node:assert/strict';
import { altAz, moonElongation, moonPhase, subLunar, subPlanet, subSolar } from '../../src/engine/astronomy.ts';
import { ECLIPSES } from '../../src/data/eclipses.ts';
import { greatCircleKm } from '../../src/engine/projection.ts';
const at = (s: string): number => Date.parse(s);
const near = (a: number, b: number, tol: number, m: string): void => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
test('sun: solstices, equinox and equation of time', () => {
  near(subSolar(at('2024-06-20T20:51:00Z')).lat, 23.436, 0.01, 'June solstice');
  near(subSolar(at('2025-03-20T09:01:00Z')).lat, 0, 0.01, 'March equinox');
  near(subSolar(at('2024-12-21T09:20:00Z')).lat, -23.436, 0.01, 'December solstice');
  near(subSolar(at('2024-11-03T12:00:00Z')).lon, -(16 + 26 / 60) / 4, 0.05, 'EoT +16m26s on 3 Nov');
  near(subSolar(at('2025-02-11T12:00:00Z')).lon, (14 + 13 / 60) / 4, 0.05, 'EoT -14m13s on 11 Feb');
});
test('moon: Meeus example 47.a (1992-04-12 0h TT)', () => {
  // apparent RA 134.6885, dec 13.7684
  const m = subLunar(at('1992-04-12T00:00:00Z') - 69200); near(m.lat, 13.7684, 0.05, 'dec');
});
test('sun and moon align at catalogued solar eclipses', () => {
  for (const x of ECLIPSES) {
    const t = at(x.greatestUtc), s = altAz(x, subSolar(t)), sep = greatCircleKm(subSolar(t), subLunar(t)) / 111.195;
    assert.ok(sep < 1.6, `${x.id} geocentric separation ${sep}`); assert.ok(s.altitude > -1, `${x.id} sun up ${s.altitude}`);
    const e = moonElongation(t); assert.ok(Math.min(e, 360 - e) < 0.6, `${x.id} elongation ${e}`);
  }
});
test('phase instants (USNO)', () => {
  near(moonElongation(at('2025-01-13T22:27:00Z')), 180, 0.1, 'full'); near(moonElongation(at('2025-01-06T23:56:00Z')), 90, 0.1, 'first quarter');
  assert.equal(moonPhase(at('2025-01-13T22:27:00Z')).name, 'Full Moon'); assert.equal(moonPhase(at('2025-01-10T00:00:00Z')).name, 'Waxing Gibbous');
});
test('midnight sun at Union Glacier', () => { assert.ok(altAz({ lat: -79.77, lon: -83.32 }, subSolar(at('2024-12-15T05:33:00Z'))).altitude > 12); });
test('Jupiter–Saturn great conjunction 2020-12-21', () => {
  const t = at('2020-12-21T18:20:00Z'); assert.ok(greatCircleKm(subPlanet('jupiter', t), subPlanet('saturn', t)) / 111.195 < 0.25);
});
