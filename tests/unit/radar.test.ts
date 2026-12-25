import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_FLIGHT_COUNT, DAY_FLIGHTS, HUB_BY_IATA, POLAR_LAT_DEG,
  findDayFlightPair, flightAltitudeAtProgress, flightHeightUnits, formatWaveClock,
  getJetFlightDetails, maxGreatCircleLat, sampleDayFlight, searchRadarAircraft,
  slerpGreatCircle, terrainSyncExag,
} from '../../src/engine/flightRadarData.ts';
import { parseOpenSkyStates } from '../../src/engine/liveAdsb.ts';
import { KM_PER_UNIT, greatCircleKm } from '../../src/engine/projection.ts';
import type { RadarAircraft } from '../../src/types/earth.ts';

function emptyFlight(): RadarAircraft {
  return {
    id: '', callsign: '', airline: '', aircraftType: '', from: '', to: '', fromCity: '', toCity: '',
    source: 'day24h', lat: 0, lon: 0, altM: 0, speedKmh: 0, headingDeg: 0, verticalRateMs: 0,
    phase: 'ground', progress: 0, distanceKm: 0, remainingKm: 0, flatChordKm: 0, maxLatDeg: 0, isPolar: false,
  };
}

test('unit-sphere SLERP matches true polar great-circle routes over the North Pole', () => {
  const dxb = HUB_BY_IATA['DXB']!;
  const sfo = HUB_BY_IATA['SFO']!;
  const sin = HUB_BY_IATA['SIN']!;
  const jfk = HUB_BY_IATA['JFK']!;

  assert.ok(maxGreatCircleLat(dxb, sfo) > 87.5, 'DXB–SFO must graze near the North Pole (~88.2°N)');
  assert.ok(maxGreatCircleLat(sin, jfk) > 87.0, 'SIN–JFK must graze near the North Pole (~87.5°N)');

  // Exact crossing straight through 90°N with opposite longitudes (0° and 180°)
  const mid = slerpGreatCircle({ lat: 60, lon: 0 }, { lat: 60, lon: 180 }, 0.5);
  assert.ok(Number.isFinite(mid.lat) && Number.isFinite(mid.lon));
  assert.ok(mid.lat > 89.9, `Expected midpoint right at North Pole, got ${mid.lat}`);

  // Halfway along DXB–SFO must be half the exact great-circle distance from both airports
  const total = greatCircleKm(dxb, sfo);
  const half = slerpGreatCircle(dxb, sfo, 0.5);
  assert.ok(Math.abs(greatCircleKm(dxb, half) - total * 0.5) < 0.05);
  assert.ok(Math.abs(greatCircleKm(half, sfo) - total * 0.5) < 0.05);
});

test('sampleDayFlight matches exact slerpGreatCircle on polar routes at all progress steps', () => {
  const tmp = emptyFlight();
  const polarPairs: [string, string][] = [['DXB', 'SFO'], ['SIN', 'JFK'], ['DXB', 'LAX']];
  for (const [fromIata, toIata] of polarPairs) {
    const f = DAY_FLIGHTS.find((x) => x.from.iata === fromIata && x.to.iata === toIata);
    assert.ok(f, `Missing pinned polar route ${fromIata}-${toIata}`);
    for (const t of [0.05, 0.28, 0.5, 0.75, 0.95]) {
      sampleDayFlight(f, f.departSec + f.durationSec * t, tmp);
      const gc = slerpGreatCircle(f.from, f.to, t);
      const errKm = greatCircleKm(tmp, gc);
      assert.ok(errKm < 0.05, `${fromIata}-${toIata} t=${t}: drifted ${errKm.toFixed(2)} km from great circle`);
    }
  }
  const dxbSfo = DAY_FLIGHTS[0]!;
  sampleDayFlight(dxbSfo, dxbSfo.departSec + dxbSfo.durationSec * 0.28, tmp);
  assert.ok(tmp.lat > 55, `Expected DXB-SFO at t=0.28 to be well north (>55°N), got ${tmp.lat.toFixed(2)}°`);
  assert.ok(tmp.headingDeg > 330 || tmp.headingDeg < 30, `Expected near-north heading on DXB-SFO at t=0.28, got ${tmp.headingDeg.toFixed(1)}°`);
});

test('flight altitude scales proportionally from 1× true globe height up to 500× max', () => {
  const cruiseM = 11278; // FL370
  const trueU = flightHeightUnits(cruiseM, 1);
  assert.ok(Math.abs(trueU - cruiseM / 1000 / KM_PER_UNIT) < 1e-9);
  assert.ok(Math.abs(flightHeightUnits(cruiseM, 100) - trueU * 100) < 1e-9);
  assert.ok(Math.abs(flightHeightUnits(cruiseM, 500) - trueU * 500) < 1e-9);
  assert.equal(terrainSyncExag(1), 1);
  assert.equal(terrainSyncExag(100), 100);
  assert.equal(terrainSyncExag(500), 500);

  const climb = flightAltitudeAtProgress(0.01, 10000, 11000, 10, 20);
  const cruise = flightAltitudeAtProgress(0.4, 10000, 11000, 10, 20);
  const stepCruise = flightAltitudeAtProgress(0.75, 10000, 11000, 10, 20);
  const desc = flightAltitudeAtProgress(0.99, 10000, 11000, 10, 20);
  assert.equal(climb.phase, 'climb');
  assert.equal(cruise.phase, 'cruise');
  assert.ok(stepCruise.altM > cruise.altM, 'Long-haul flight should step-climb after fuel burn');
  assert.equal(desc.phase, 'descent');
});

test('24h Day generator produces exactly 1,400 valid deterministic flights including polar crossings', () => {
  assert.equal(DAY_FLIGHTS.length, DAILY_FLIGHT_COUNT);
  assert.equal(new Set(DAY_FLIGHTS.map((f) => f.callsign)).size, DAILY_FLIGHT_COUNT);
  const polar = DAY_FLIGHTS.filter((f) => f.isPolar);
  assert.ok(polar.length >= 10, `Expected >= 10 polar flights, got ${polar.length}`);
  for (const f of polar) assert.ok(f.maxLatDeg >= POLAR_LAT_DEG);

  // At least several hundred flights should be airborne during a global wave sample
  const tmp = emptyFlight();
  let air = 0;
  for (const f of DAY_FLIGHTS) {
    sampleDayFlight(f, 12 * 3600, tmp);
    assert.ok(Number.isFinite(tmp.lat) && Number.isFinite(tmp.lon) && Number.isFinite(tmp.altM));
    if (tmp.phase !== 'ground') air++;
  }
  assert.ok(air >= 150, `Expected >= 150 airborne flights at 12:00 UTC, got ${air}`);
  assert.equal(formatWaveClock(0), '00:00:00');
  assert.equal(formatWaveClock(3661), '01:01:01');
});

test('OpenSky ADS-B parser keeps airborne flights and skips ground/malformed rows', () => {
  const sample = {
    time: 1735000000,
    states: [
      ['a835af', 'UAE225  ', 'United Arab Emirates', 1735000000, 1735000000, -110.5, 84.2, 11200, false, 245, 290, 0.5, null, 11350],
      ['bad001', 'GND1', 'Test', 1735000000, 1735000000, 10, 48, 0, true, 12, 90, 0, null, 0],
      ['short'],
      ['noLat', 'BAD2', 'Test', 1735000000, 1735000000, null, 48, 10000, false, 200, 180, 0, null, 10000],
    ],
  };
  const parsed = parseOpenSkyStates(sample);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0]!.callsign, 'UAE225');
  assert.equal(parsed[0]!.source, 'live');
  assert.equal(parsed[0]!.isPolar, true);
  assert.equal(parsed[0]!.altM, 11350);
});

test('search filters airborne flights by callsign, airport hub, and polar flag', () => {
  const tmpList = DAY_FLIGHTS.slice(0, 30).map((f) => {
    const out = emptyFlight();
    return sampleDayFlight(f, f.departSec + f.durationSec * 0.5, out);
  });
  const dxbRes = searchRadarAircraft(tmpList, '', { hub: 'DXB' });
  assert.ok(dxbRes.length >= 1 && dxbRes.every((f) => f.from === 'DXB' || f.to === 'DXB'));

  const polarRes = searchRadarAircraft(tmpList, '', { polarOnly: true });
  assert.ok(polarRes.length >= 1 && polarRes.every((f) => f.isPolar));

  const cs = tmpList[0]!.callsign;
  const csRes = searchRadarAircraft(tmpList, cs.toLowerCase());
  assert.equal(csRes.length, 1);
  assert.equal(csRes[0]!.callsign, cs);
});

test('pinned Santiago ↔ NZ / Australia jet corridors resolve and compute wind optimization', () => {
  for (const [f, t] of [['AKL', 'SCL'], ['SCL', 'AKL'], ['SYD', 'SCL'], ['SCL', 'SYD'], ['MEL', 'SCL']] as const) {
    const def = findDayFlightPair(f, t);
    assert.ok(def, `Missing pinned southern jet flight ${f}→${t}`);
    const out = emptyFlight();
    sampleDayFlight(def, def.departSec + def.durationSec * 0.48, out);
    assert.equal(out.phase, 'cruise');
    const details = getJetFlightDetails(out);
    assert.ok(details.comparison && details.comparison.timeSavedMin > 0, `${f}→${t} should compute positive jet time savings`);
  }
});
