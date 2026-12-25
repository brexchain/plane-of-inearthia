/**
 * Acceptance suite for the build specification, phase 4.
 *   npm run build && npx vite preview --port 4180 &   then   node tests/e2e/run.mjs [baseUrl] [--only=substring]
 * Open-Meteo is mocked so the run is deterministic and works offline.
 */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright'); }
const args = process.argv.slice(2), URL_ = args.find((a) => !a.startsWith('--')) ?? 'http://localhost:4180', only = args.find((a) => a.startsWith('--only='))?.slice(7);
const shots = new URL('./shots/', import.meta.url).pathname; mkdirSync(shots, { recursive: true });
const SIZES = { mobile: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } };
const TRACKS = ['tropics-bus', 'history-wonders', 'pyramid-circuit', 'emergency-flights', 'analemma-africa', 'eclipse-chase', 'antarctica-circle', 'continent-circle', 'telecom-cables', 'yacht-current', 'river-current', 'iss-orbit', 'subsea-trenches'];
const results = []; const assert = (c, m) => { if (!c) throw new Error(m); };
const sizeArg = args.find((a) => a.startsWith('--size='))?.slice(7);
const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function open(size) {
  const mobile = size === 'mobile';
  const ctx = await browser.newContext({ viewport: SIZES[size], hasTouch: mobile, isMobile: mobile, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push('page: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
  await page.route(/api\.open-meteo\.com/, (r) => r.fulfill({ json: { latitude: 0, longitude: 0, elevation: 100, current: { time: '2026-01-01T12:00', temperature_2m: 12.3, relative_humidity_2m: 55, apparent_temperature: 11, precipitation: 0, weather_code: 2, cloud_cover: 40, wind_speed_10m: 14, wind_direction_10m: 220, wind_gusts_10m: 25, surface_pressure: 1001, pressure_msl: 1013, is_day: 1 } } }));
  await page.route(/earthquake\.usgs\.gov/, (r) => r.fulfill({ json: { type: 'FeatureCollection', features: [] } }));
  await page.goto(URL_); await page.waitForFunction(() => window.__earth?.getSnapshot().ready, null, { timeout: 45000 }); await page.waitForTimeout(1500);
  const t = (id) => page.getByTestId(id);
  const snap = () => page.evaluate(() => { const s = window.__earth.getSnapshot(); return JSON.parse(JSON.stringify(s)); });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const shot = (n) => page.screenshot({ path: `${shots}${size}-${n}.png` });
  return { ctx, page, errors, t, snap, overflow, shot, mobile, size };
}
const visibleLabels = (p, kind) => p.page.evaluate((k) => [...document.querySelectorAll(`[data-testid^="label-${k}-"]`)].filter((e) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return c.display !== 'none' && c.visibility !== 'hidden' && +c.opacity > 0.05 && r.width > 0; }).map((e) => e.dataset.testid), kind);
const inViewportAndTop = (p, id) => p.t(id).evaluate((el) => { const r = el.getBoundingClientRect(); const pts = [[r.left + 6, r.top + 6], [r.right - 6, r.top + 6], [r.left + r.width / 2, r.top + r.height / 2], [r.left + 6, r.bottom - 6]]; return { rect: [r.left, r.top, r.right, r.bottom].map(Math.round), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, top: pts.every(([x, y]) => el.contains(document.elementFromPoint(x, y))) }; });

const T = {
  async 'boot: header, overflow, starter cities'(p) {
    const b = await p.t('top-bar').boundingBox(); assert(b && b.height <= 86, `header ${b?.height}`);
    const r1 = await p.t('bar-row-1').boundingBox(), r2 = await p.t('bar-row-2').boundingBox(); assert(r1 && r2 && r2.y >= r1.y + r1.height - 2, 'two rows');
    assert((await p.overflow()) <= 0, 'horizontal overflow');
    const l = await visibleLabels(p, 'place'); const all = await p.page.locator('[data-testid^="label-place-"]').count();
    await p.shot('boot'); assert(l.length >= 5 && l.length <= 7 && all === 7, `labels visible ${l.length} total ${all}`);
    for (const id of ['btn-fullscreen', 'btn-projection', 'btn-jump', 'btn-route', 'btn-gps', 'btn-play', 'btn-now', 'btn-minus6', 'btn-plus6', 'btn-plus12', 'bar-min', 'bar-close', 'strip-min', 'strip-close']) assert(await p.t(id).count() === 1, `missing ${id}`);
    for (const id of ['bar-min', 'bar-close', 'strip-min', 'strip-close']) { const x = await p.t(id).boundingBox(); assert(x && x.x >= 0 && x.x + x.width <= SIZES[p.size].width, `${id} not pinned in view`); }
  },
  async 'time controls'(p) {
    const a = await p.snap(); await p.t('btn-plus6').click(); const b = await p.snap(); assert(Math.abs(b.timeMs - a.timeMs - 6 * 3600e3) < 60e3, '+6h');
    await p.t('btn-now').click(); await p.page.waitForTimeout(100); assert(Math.abs((await p.snap()).timeMs - Date.now()) < 60e3, 'now');
    await p.t('btn-play').click(); assert((await p.snap()).playing !== b.playing, 'play toggle');
  },
  async 'starter city cards with deep links'(p) {
    for (const [id, urls] of [['vienna', ['wien.panomax.com/arsenal', 'kronen-zeitung.panomax.com/wien']], ['punta-arenas', ['@ExploraAustralis/live']]]) {
      const btn = p.t(`label-place-${id}`); assert(await btn.count() === 1, `${id} label`); await btn.click({ force: false, timeout: 8000 }); await p.t('card-place').waitFor({ timeout: 6000 });
      const h = await p.t('card-place').locator('a').evaluateAll((a) => a.map((x) => x.href)); for (const u of urls) assert(h.some((x) => x.includes(u)), `${id} lacks ${u}: ${h}`);
      await p.page.waitForTimeout(600); await p.shot(`card-${id}`); await p.page.evaluate(() => window.__earth.select(null)); await p.page.waitForTimeout(300);
    }
  },
  async 'kobayashi gating'(p) {
    assert(!(await p.snap()).kobayashiLabelsVisible && (await visibleLabels(p, 'kobayashi')).length === 0, 'visible at overview');
    await p.page.evaluate(() => window.__earth.setNpc({ lat: -59.5, lon: 0 })); await p.page.waitForTimeout(500); assert((await visibleLabels(p, 'kobayashi')).length === 0, 'visible at -59.5');
    await p.page.evaluate(() => { window.__earth.setNpc({ lat: -60, lon: 0 }); window.__earth.resetView(); }); await p.page.waitForTimeout(2500); await p.shot('kobayashi'); assert((await visibleLabels(p, 'kobayashi')).length > 0, 'hidden at -60');
  },
  async 'minimised and closed bars dock right'(p) {
    for (const id of ['bar-min', 'bar-close']) {
      await p.t(id).click(); await p.page.waitForTimeout(400); const b = await p.t('bar-restore').first().boundingBox(); await p.shot(id);
      assert(b && b.x + b.width > SIZES[p.size].width - 24 && b.y < 60, `${id}: pill at ${JSON.stringify(b)}`); await p.t('bar-restore').first().click(); await p.t('bar-row-1').waitFor();
    }
  },
  async 'dropdowns unclipped'(p) {
    for (const [btn, menu] of [['dd-speed', 'menu-speed'], ['btn-jump', 'menu-jump'], ['dd-altitude', 'menu-altitude'], ['dd-inspect', 'menu-inspect']]) {
      await p.t(btn).scrollIntoViewIfNeeded(); await p.t(btn).click(); await p.t(menu).waitFor({ timeout: 4000 }); await p.page.waitForTimeout(250);
      const r = await inViewportAndTop(p, menu); await p.shot(menu); assert(r.inside && r.top, `${menu} ${JSON.stringify(r)}`); await p.page.keyboard.press('Escape'); await p.t(menu).waitFor({ state: 'hidden', timeout: 3000 });
    }
  },
  async 'compass and gyro stack and close independently'(p) {
    await p.t('compass-open').click(); await p.t('gyro-open').click(); await p.page.waitForTimeout(300); const c = await p.t('compass-panel').boundingBox(), g = await p.t('gyro-panel').boundingBox(), h = await p.t('top-bar').boundingBox();
    await p.shot('compass-gyro'); assert(c && g && c.y >= h.y + h.height - 1, 'below header'); if (p.mobile) { assert(g.y >= c.y + c.height - 1, 'stacked'); assert(c.width <= 116 && g.width <= 116, `width ${c.width}/${g.width}`); assert(c.x + c.width > 370, 'right edge'); }
    await p.t('compass-close').click(); assert(await p.t('gyro-panel').isVisible() && !(await p.t('compass-panel').isVisible()), 'independent'); await p.t('gyro-close-panel').click(); assert(!(await p.t('gyro-panel').isVisible()), 'gyro closes');
  },
  async 'morph, flip and all terrain modes'(p) {
    await p.t('btn-projection').click(); await p.page.waitForFunction(() => window.__earth.getSnapshot().morph > 0.99, null, { timeout: 15000 }); await p.page.waitForTimeout(500); await p.shot('globe');
    await p.t('btn-projection').click(); await p.page.waitForFunction(() => window.__earth.getSnapshot().morph < 0.01, null, { timeout: 15000 });
    const seen = new Set(); for (const m of ['terrain', 'seasons', 'lidarXray', 'bathymetry', 'reliefSlope', 'infrared', 'sight', 'magneticOnly', 'weather', 'twilight']) { await p.page.evaluate((x) => window.__earth.setSettings({ terrainMode: x }), m); await p.page.waitForTimeout(500); seen.add((await p.page.screenshot({ clip: { x: 60, y: 300, width: 250, height: 200 } })).toString('base64')); } assert(seen.size === 10, `distinct modes ${seen.size}`);
    await p.page.evaluate(() => window.__earth.setSettings({ terrainMode: 'bathymetry', flip: 'x', showBathymetryFlow: true })); await p.page.waitForTimeout(2500); await p.shot('flipped');
  },
  async 'every layer and preset runs clean'(p) {
    const keys = Object.entries((await p.snap()).settings).filter(([k, v]) => k.startsWith('show') && typeof v === 'boolean').map(([k]) => k);
    for (const k of keys) { await p.page.evaluate((x) => window.__earth.setSettings({ [x]: true }), k); await p.page.waitForTimeout(120); } await p.page.waitForTimeout(1500); await p.shot('all-layers');
    for (const [k, vs] of [['magneticPreset', ['twoRing', 'equatorRing', 'fourPoleDielectric', 'planeOfInertia', 'birkelandHelix', 'doubleTorusCell', 'kobayashiOuterRing', null]], ['analemma', ['sunDisk', 'sunGlobe', 'moonDisk', 'moonGlobe', 'off']], ['dome', ['observer', 'rothera', 'unionGlacier', 'puntaArenas', 'off']], ['historicalMap', ['gleason1892', 'mercator1569', 'piriReis1513', 'fraMauro1459', 'alIdrisi1154', 'ptolemy150', 'tartaria1587', 'antarctica1570', null]], ['eyeAltitudeM', [0, 60, 1000, 11000, 35000, 420000, 384400000, 149597870700]]])
      for (const v of vs) { await p.page.evaluate(([a, b]) => window.__earth.setSettings({ [a]: b, viewMode: a === 'eyeAltitudeM' ? 'eye' : 'map' }), [k, v]); await p.page.waitForTimeout(350); }
    assert((await p.overflow()) <= 0, 'overflow');
  },
  async 'free flight'(p) {
    await p.t('open-flight').click(); await p.t('launch-flight').click(); await p.t('flight-hud').waitFor({ timeout: 8000 }); await p.page.waitForTimeout(1200);
    assert(await p.page.evaluate(() => !!document.fullscreenElement), 'fullscreen');
    const vp = SIZES[p.size], cx = vp.width / 2, cy = vp.height * 0.45; const a = (await p.snap()).flight; await p.page.mouse.move(cx, cy); await p.page.mouse.down(); await p.page.mouse.move(cx + 90, cy + 30, { steps: 6 }); await p.page.mouse.up(); await p.page.mouse.wheel(0, -400); await p.page.waitForTimeout(150);
    const b = (await p.snap()).flight; assert(Math.abs(b.lookYaw - a.lookYaw) > 3, 'drag look'); if (!p.mobile) assert(Math.abs(b.zoom - a.zoom) > 0.05, 'wheel zoom'); await p.t('flight-reset-look').click(); await p.page.waitForTimeout(700); assert(Math.abs((await p.snap()).flight.lookYaw) < 2, 'reset look');
    for (const c of ['chase', 'cockpit', 'belly', 'overhead']) { await p.t(`flight-camera-${c}`).click(); await p.page.waitForTimeout(500); assert((await p.snap()).flight.camera === c, c); await p.shot(`flight-${c}`); }
    for (const ac of ['cessna', 'airliner', 'fighter', 'helicopter', 'shuttle']) { await p.page.evaluate((x) => window.__earth.flight.setAircraft(x), ac); await p.page.waitForTimeout(300); assert((await p.snap()).flight.aircraft === ac, ac); }
    await p.page.evaluate(() => { localStorage.clear(); window.__earth.stopFlight(); window.__earth.startFlight({ aircraft: 'cessna', lat: 29.9, lon: 31.0, headingDeg: 60 }); });
    // Discovery toast must appear near Giza and vanish by itself in about 1.8 s
    const sawAt = await p.page.evaluate(async () => { const t0 = performance.now(); let on = 0; while (performance.now() - t0 < 20000) { const t = window.__earth.getSnapshot().flight?.toast; if (t && !on) on = performance.now(); if (!t && on) return performance.now() - on; await new Promise((r) => setTimeout(r, 40)); } return on ? -1 : -2; });
    assert(sawAt > 0 && sawAt < 6000, `toast ${sawAt} ms`); await p.t('flight-exit').click(); await p.page.waitForTimeout(500); assert((await p.snap()).mode === 'explore' && await p.t('top-bar').isVisible(), 'exit');
  },
  async 'gyro prompt/denied and red close'(p) {
    if (!p.mobile) return;
    await p.page.evaluate(() => { window.DeviceOrientationEvent.requestPermission = () => Promise.resolve('prompt'); window.__earth.startFlight({ aircraft: 'cessna', lat: 48, lon: 16 }); }); await p.t('gyro-pill').first().waitFor({ timeout: 6000 }); await p.page.waitForTimeout(300);
    const fire = () => p.page.evaluate(async () => { for (let i = 0; i < 12; i++) { window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 45, gamma: i * 2 })); await new Promise((r) => setTimeout(r, 30)); } });
    if (!(await p.snap()).flight.gyroActive) { await fire(); if (!(await p.snap()).flight.gyroActive) { await p.t('gyro-pill').first().click(); await p.page.waitForTimeout(200); await fire(); } }
    assert((await p.snap()).flight.gyroActive, "'prompt' must be usable"); await p.shot('gyro'); await p.t('gyro-zero').click(); await p.t('gyro-close').click(); await p.page.waitForTimeout(200); assert(!(await p.snap()).flight.gyroActive, 'close turns gyro off');
  },
  async 'record: full race launched from the menu is saved'(p) {
    if (!p.mobile) return;
    await p.t('open-race').click(); await p.t('launch-race').click(); await p.t('race-hud').waitFor(); await p.page.waitForFunction(() => window.__earth.getSnapshot().race?.phase === 'racing', null, { timeout: 15000 });
    await p.page.evaluate(() => window.__earth.setControls({ throttle: 1 })); await p.t('race-finish').waitFor({ timeout: 240000 }); await p.shot('race-finish');
    const r = (await p.snap()).race, saved = await p.page.evaluate(() => JSON.parse(localStorage.getItem('plane-of-inertia.race-records.v1') ?? '{}')); const key = `${r.trackId}::${r.subRouteId}::${r.difficulty}`; assert(saved[key] > 0 && Math.abs(saved[key] - r.timeMs) < 5, `record ${JSON.stringify(saved)}`);
  },
  async 'race: 13 tracks, cameras, look, exit'(p) {
    for (const id of TRACKS) {
      const sub = await p.page.evaluate(async (t) => { const s = window.__raceTracks?.find((x) => x.id === t); const r = s ? s.subRoutes[0].id : ''; window.__earth.startRace({ trackId: t, subRouteId: r, difficulty: 'turbo' }); return r; }, id);
      await p.t('race-hud').waitFor({ timeout: 6000 }); await p.page.waitForFunction(() => window.__earth.getSnapshot().race?.phase === 'racing', null, { timeout: 15000 }); await p.page.evaluate(() => window.__earth.setControls({ throttle: 1 })); await p.page.waitForTimeout(1200);
      const r = (await p.snap()).race; assert(r.trackId === id && r.speedKmh > 0 && r.racers.length > 1 && r.checkpointCount > 1, `${id}/${sub} ${JSON.stringify({ s: r.speedKmh, n: r.racers.length, c: r.checkpointCount })}`); await p.shot(`race-${id}`);
      assert(!p.errors.length, `${id}: ${p.errors[0]}`);
    }
    for (const c of ['high10km', 'chase15m', 'spotter', 'moon', 'cockpit', 'overhead']) { await p.t(`race-camera-${c}`).click(); await p.page.waitForTimeout(400); assert((await p.snap()).race.camera === c, c); }
    const vp = SIZES[p.size], a = (await p.snap()).race; await p.page.mouse.move(vp.width / 2, 350); await p.page.mouse.down(); await p.page.mouse.move(vp.width / 2 + 90, 370, { steps: 5 }); await p.page.mouse.up(); await p.page.waitForTimeout(100); assert(Math.abs((await p.snap()).race.lookYaw - a.lookYaw) > 3, 'drag look');
    await p.t('race-exit').first().click(); await p.page.waitForTimeout(400); assert((await p.snap()).mode === 'explore', 'exit');
  },
};
async function runSize(size) {
  for (const [name, fn] of Object.entries(T)) {
    if (only && !only.split(',').some((o) => name.includes(o))) continue; const p = await open(size); const t0 = Date.now(); let err = null;
    try { await fn(p); if (p.errors.length) throw new Error(`browser errors: ${[...new Set(p.errors)].slice(0, 4).join(' | ')}`); } catch (e) { err = String(e.message).split('\n')[0]; await p.shot('FAIL-' + name.replace(/\W+/g, '-')).catch(() => {}); }
    results.push(err); console.log(`${err ? 'FAIL' : 'ok  '} [${size}] ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)${err ? ' — ' + err : ''}`); await p.ctx.close();
  }
}
await Promise.all(Object.keys(SIZES).filter((s) => !sizeArg || s === sizeArg).map(runSize)); await browser.close();
const f = results.filter(Boolean).length; console.log(`${results.length - f}/${results.length} passed`); process.exit(f ? 1 : 0);
