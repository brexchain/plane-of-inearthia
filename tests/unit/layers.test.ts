import test from 'node:test';
import assert from 'node:assert/strict';
import { ISS_ALTITUDE_KM, ISS_NODE_RATE, ISS_PERIOD_MIN, ISS_SPEED_KMH, issPosition } from '../../src/engine/issModel.ts';
import { WeatherError, clearWeatherCache, fetchWeather, fetchWeatherBatch, parseOpenMeteo, weatherUrl } from '../../src/engine/weatherData.ts';
import { decodeTerrarium, horizonKm, tileCoords } from '../../src/engine/localTerrainLoader.ts';
import { simulateFlight, routeKm } from '../../src/engine/flightSchedule.ts';
import { FLIGHT_ROUTES } from '../../src/data/flights.ts';
import { DISASTERS, parseUsgs } from '../../src/data/disasters.ts';
import { SUBSEA_CABLES } from '../../src/data/subseaCables.ts';
import { YACHT_VOYAGES } from '../../src/data/yachts.ts';
import { HISTORICAL_NAMES } from '../../src/data/historicalNames.ts';
import { greatCircleKm } from '../../src/engine/projection.ts';

const t0 = Date.UTC(2026, 11, 24);
test('ISS: altitude, speed, regression, latitude limit, ground-track shift', () => {
  assert.ok(ISS_ALTITUDE_KM > 410 && ISS_ALTITUDE_KM < 430); assert.ok(Math.abs(ISS_SPEED_KMH - 27580) < 100); assert.ok(ISS_NODE_RATE < -4.8 && ISS_NODE_RATE > -5.2);
  let max = 0; for (let i = 0; i < 1500; i++) max = Math.max(max, Math.abs(issPosition(t0 + i * 10000).lat)); assert.ok(max > 51.5 && max <= 51.64 + 1e-6);
  const a = issPosition(t0), b = issPosition(t0 + ISS_PERIOD_MIN * 60000); assert.ok(Math.abs(a.lat - b.lat) < 0.01);
  const shift = ((((a.lon - b.lon) % 360) + 540) % 360) - 180; assert.ok(Math.abs(shift - 23.6) < 0.4, `shift ${shift}`);
  const step = greatCircleKm(a, issPosition(t0 + 60000)); assert.ok(step > 400 && step < 470, `step ${step}`);
});
const cur = (temp: number) => ({ elevation: 171, current: { time: '2026-12-24T12:00', temperature_2m: temp, relative_humidity_2m: 80, apparent_temperature: temp - 3, is_day: 1, precipitation: 0, weather_code: 71, cloud_cover: 90, surface_pressure: 1002, wind_speed_10m: 12, wind_direction_10m: 270 } });
const fake = (body: unknown, status = 200, calls: string[] = []): typeof fetch => async (u) => { calls.push(String(u)); return new Response(JSON.stringify(body), { status }); };
test('weather: parse single and batch', () => {
  const [w] = parseOpenMeteo(cur(-2.5), [{ lat: 48.2, lon: 16.4 }]); assert.equal(w!.temperatureC, -2.5); assert.equal(w!.description, 'Snow'); assert.equal(w!.timeMs, Date.UTC(2026, 11, 24, 12));
  assert.equal(parseOpenMeteo([cur(1), cur(2)], [{ lat: 1, lon: 1 }, { lat: 2, lon: 2 }])[1]!.temperatureC, 2);
  assert.throws(() => parseOpenMeteo({ current: {} }, [{ lat: 1, lon: 1 }]), WeatherError); assert.throws(() => parseOpenMeteo([cur(1)], [{ lat: 1, lon: 1 }, { lat: 2, lon: 2 }]), WeatherError);
  assert.match(weatherUrl([{ lat: 27.99, lon: 86.93, elevationM: 8849 }]), /elevation=8849/);
});
test('weather: cache, dedupe, errors, abort', async () => {
  clearWeatherCache(); const calls: string[] = [], f = fake([cur(5), cur(6)], 200, calls), pts = [{ lat: 10, lon: 10 }, { lat: 20, lon: 20 }];
  const [r] = await Promise.all([fetchWeatherBatch(pts, { fetchImpl: f }), fetchWeatherBatch(pts, { fetchImpl: f })]); assert.equal(r[1]!.temperatureC, 6); assert.equal(calls.length, 1);
  assert.equal((await fetchWeather(pts[0]!, { fetchImpl: f })).temperatureC, 5); assert.equal(calls.length, 1);
  await assert.rejects(fetchWeather({ lat: 1, lon: 2 }, { fetchImpl: fake({}, 500) }), (e: WeatherError) => e.kind === 'http');
  await assert.rejects(fetchWeather({ lat: 1, lon: 3 }, { fetchImpl: async () => { throw new TypeError('x'); } }), (e: WeatherError) => e.kind === 'network');
  const hang: typeof fetch = (_u, i) => new Promise((_, no) => i?.signal?.addEventListener('abort', () => no(new Error('aborted'))));
  await assert.rejects(fetchWeather({ lat: 1, lon: 4 }, { fetchImpl: hang, timeoutMs: 20 }), (e: WeatherError) => e.kind === 'timeout');
  const ac = new AbortController(), p = fetchWeather({ lat: 1, lon: 5 }, { fetchImpl: hang, timeoutMs: 40, signal: ac.signal }); ac.abort(); await assert.rejects(p, (e: WeatherError) => e.kind === 'aborted');
});
test('terrain helpers', () => {
  assert.equal(decodeTerrarium(128, 0, 0), 0); assert.ok(Math.abs(horizonKm(1.7) - 4.65) < 0.05); assert.ok(Math.abs(horizonKm(11000) - 374) < 2);
  const c = tileCoords(0, 0, 1); assert.ok(Math.abs(c.x - 1) < 1e-9 && Math.abs(c.y - 1) < 1e-9);
});
test('flight simulation and data sanity', () => {
  const o = { progress: 0, outbound: true, onGround: false, remainingH: 0 }; for (let i = 0; i < FLIGHT_ROUTES.length; i++) for (let h = 0; h < 60; h++) { simulateFlight(i, t0 + h * 3600000, o); assert.ok(o.progress >= 0 && o.progress <= 1); }
  assert.ok(Math.abs(routeKm(FLIGHT_ROUTES[0]!) - 15340) < 40);
  for (const d of DISASTERS) assert.ok(Math.abs(d.lat) <= 90 && Math.abs(d.lon) <= 180 && !Number.isNaN(Date.parse(d.date)), d.id);
  for (const l of [DISASTERS, SUBSEA_CABLES, YACHT_VOYAGES, FLIGHT_ROUTES]) assert.equal(new Set(l.map((x) => x.id)).size, l.length);
});
test('USGS parsing skips malformed features', () => {
  const q = parseUsgs({ features: [{ id: 'us1', properties: { mag: 5.1, place: 'X', time: t0, url: 'https://earthquake.usgs.gov/earthquakes/eventpage/us1', tsunami: 0 }, geometry: { coordinates: [10, 20, 33] } }, { id: 'bad' }, null] });
  assert.equal(q.length, 1); assert.equal(q[0]!.lat, 20); assert.equal(q[0]!.depthKm, 33); assert.deepEqual(parseUsgs('nope'), []);
});

test('historical names include major classical cities and civilizations with valid coordinates', () => {
  const ids = new Set(HISTORICAL_NAMES.map((x) => x.id));
  assert.equal(ids.size, HISTORICAL_NAMES.length);
  for (const required of ['rome', 'athens', 'jerusalem', 'babylon', 'cairo-memphis', 'egypt', 'greece', 'italy', 'germany', 'china', 'india']) {
    assert.ok(ids.has(required), `missing classical place: ${required}`);
  }
  for (const item of HISTORICAL_NAMES) {
    assert.ok(item.lat >= -90 && item.lat <= 90 && item.lon >= -180 && item.lon <= 180, item.id);
    assert.ok(item.antique.length > 0 && item.timeline.length >= 2, item.id);
  }
});
