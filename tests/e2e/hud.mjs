// HUD layout checks. Usage: NODE_PATH=$(npm root -g) node tests/e2e/hud.mjs [url] [mobile|desktop]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] ?? 'http://localhost:5170', only = process.argv[3];
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? '  ok ' : 'FAIL ', m); };
async function run(name, w, h) {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, permissions: ['geolocation'], geolocation: { latitude: -33.9, longitude: 18.4 } });
  const p = await ctx.newPage(); p.setDefaultTimeout(40000); const t = (id) => p.getByTestId(id), shot = (n) => p.screenshot({ path: `tests/e2e/shots/hud-${name}-${n}.png` });
  p.on('pageerror', (e) => ok(false, `${name} pageerror ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) ok(false, `${name} console ${m.text().slice(0, 300)}`); });
  await p.goto(url); await p.waitForFunction(() => window.__earth?.getSnapshot().ready, null, { timeout: 45000 });
  await shot('load'); await t('loading').waitFor({ state: 'detached' });
  const box = async (id) => await t(id).boundingBox(); const hits = (a, c) => a && c && a.x < c.x + c.width - 1 && c.x < a.x + a.width - 1 && a.y < c.y + c.height - 1 && c.y < a.y + a.height - 1;
  const inside = (r) => r.x >= 0 && r.y >= 0 && r.x + r.width <= w + 0.5 && r.y + r.height <= h + 0.5;
  const bar = await box('top-bar'), r1 = await box('bar-row-1'), r2 = await box('bar-row-2');
  ok(bar.height <= 86, `${name} header ${bar.height}px`); ok(r1.height <= 42 && r2.height <= 42 && r2.y >= r1.y + r1.height - 1, `${name} two rows`);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth), `${name} no horizontal overflow`);
  await shot('default');
  for (const [btn, menu] of [['btn-jump', 'jump'], ['btn-route', 'route'], ['dd-speed', 'speed'], ['dd-altitude', 'altitude'], ['dd-tilt', 'tilt'], ['dd-inspect', 'inspect'], ['dd-location', 'location'], ['dd-weather', 'weather'], ['dd-solar', 'solar'], ['dd-elevation', 'elevation']]) {
    await t(btn).scrollIntoViewIfNeeded(); await p.waitForTimeout(80); await t(btn).click(); const m = t(`menu-${menu}`); await m.waitFor(); await p.waitForTimeout(80); const r = await m.boundingBox();
    const top = await m.evaluate((el) => { const q = el.getBoundingClientRect(); return [[8, 8], [q.width - 8, 8], [8, q.height - 8], [q.width - 8, q.height - 8], [q.width / 2, q.height / 2]].every(([x, y]) => el.contains(document.elementFromPoint(q.left + x, q.top + y))); });
    ok(inside(r) && top && r.y >= bar.height - 1, `${name} menu-${menu} inside & topmost ${JSON.stringify([r.x, r.y, r.width, r.height].map(Math.round))}`);
    if (['jump', 'inspect', 'solar'].includes(menu)) await shot(`menu-${menu}`);
    await p.keyboard.press('Escape'); await m.waitFor({ state: 'detached' });
  }
  // compass + gyro
  await t('compass-open').click(); await t('gyro-open').click(); const c = await box('compass-panel'), g = await box('gyro-panel');
  ok(c.y >= bar.height && g.y >= c.y + c.height && Math.abs(c.x - g.x) < 2 && c.x + c.width > w - 12 && (w > 600 || c.width <= 114), `${name} compass above gyro, right edge, ${c.width}px`); await shot('compass');
  await t('compass-close').click(); ok(await t('gyro-panel').isVisible() && !(await t('compass-panel').isVisible()), `${name} compass closes alone`);
  await t('compass-open').click(); await t('gyro-close-panel').click(); ok(await t('compass-panel').isVisible() && !(await t('gyro-panel').isVisible()), `${name} gyro closes alone`); await t('gyro-open').click();
  // time
  const time = () => p.evaluate(() => window.__earth.getSnapshot().timeMs); const t0 = await time(); await t('btn-plus12').click(); const t1 = await time(); ok(Math.abs(t1 - t0 - 432e5) < 5000, `${name} +12h`); await t('btn-minus6').click(); await t('btn-plus6').click(); await t('btn-now').click(); ok(Math.abs((await time()) - Date.now()) < 5000, `${name} now`);
  await t('btn-play').click(); ok(!(await p.evaluate(() => window.__earth.getSnapshot().playing)), `${name} pause`); await t('btn-play').click();
  await t('btn-gps').click(); await p.waitForFunction(() => Math.abs(window.__earth.getSnapshot().npc.lat + 33.9) < 0.1); ok(true, `${name} gps`);
  // card + layout collisions
  await p.keyboard.press('Control+k'); await t('menu-jump').waitFor(); await t('jump-input').fill('vien'); await t('jump-vienna').click(); await t('card').waitFor(); await p.waitForTimeout(700);
  const lay = async (label, ids) => { const bs = []; for (const id of ids) bs.push([id, (await t(id).count()) ? await box(id) : null]); for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) if (hits(bs[i][1], bs[j][1])) ok(false, `${name} ${label}: ${bs[i][0]} overlaps ${bs[j][0]}`); for (const [id, q] of bs) if (q && !inside(q)) ok(false, `${name} ${label}: ${id} off-screen ${JSON.stringify(q)}`); ok(true, `${name} ${label} layout checked`); };
  const all = ['top-bar', 'compass-panel', 'gyro-panel', 'bottom-dock', 'side-dock', 'card', 'drawer', 'flight-launcher', 'race-launcher', 'sun-travel', 'thumb-pad', 'control-ball', 'hud-info'];
  await lay('card', all); await shot('card'); await p.evaluate(() => window.__earth.select(null)); await t('card').waitFor({ state: 'detached' });
  await t('toggle-ruler').click(); await p.evaluate(() => { const e = window.__earth; e.addRulerPoint({ lat: 48, lon: 16 }); e.addRulerPoint({ lat: -53, lon: -71 }); }); await t('toggle-steer').click(); await t('thumb-pad').waitFor(); await p.waitForTimeout(300); await lay('ruler+steer', all); await shot('steer');
  const n0 = await p.evaluate(() => window.__earth.getSnapshot().npc), tp = await box('thumb-pad'); await p.mouse.move(tp.x + 52, tp.y + 52); await p.mouse.down(); await p.mouse.move(tp.x + 52, tp.y + 8, { steps: 4 }); await p.waitForTimeout(700); await p.mouse.up(); const n1 = await p.evaluate(() => window.__earth.getSnapshot().npc); ok(n1.lat > n0.lat + 0.5, `${name} thumb pad moves observer ${n0.lat.toFixed(1)}→${n1.lat.toFixed(1)}`);
  await t('toggle-steer').click(); await t('toggle-ruler').click();
  for (const [o, id] of [['open-drawer', 'drawer'], ['open-flight', 'flight-launcher'], ['open-race', 'race-launcher']]) { await t(o).click(); await t(id).waitFor(); await p.waitForTimeout(350); await lay(id, all); await shot(id); await t(`${id}-close`).click(); await t(id).waitFor({ state: 'detached' }); }
  // route
  await t('btn-route').scrollIntoViewIfNeeded(); await p.waitForTimeout(80); await t('btn-route').click(); await t('pick-vienna').click(); await t('pick-tokyo').click(); ok(/km/.test(await t('route-distances').innerText()), `${name} route distances`); await t('route-draw').click(); ok(await p.evaluate(() => window.__earth.getSnapshot().route?.points.length === 2), `${name} route drawn`); await p.waitForTimeout(500); await lay('route', all); await shot('route'); await p.evaluate(() => window.__earth.setRoute(null));
  // docking
  await t('strip-min').click(); let d = await box('strip-docked'); ok(d.x + d.width >= w - 10 && d.y < 60, `${name} strip pill right`); ok(!hits(d, await box('compass-panel')), `${name} strip pill clear of compass`); await shot('strip-min'); await t('strip-restore').click(); await t('strip-close').click(); d = await box('strip-docked'); ok(d.x + d.width >= w - 10, `${name} strip closed pill right`); await t('strip-restore').click();
  for (const s of ['bar-min', 'bar-close']) { await t(s).click(); d = await box('bar-docked'); const f = await box('btn-fullscreen'); ok(d.x + d.width >= w - 10 && d.y <= 10 && f.x < 12 && !hits(d, f), `${name} ${s} docks right, fullscreen top-left`); await shot(s); if (s === 'bar-close') { await p.reload(); await t('bar-docked').waitFor(); ok(true, `${name} docked state persists`); await p.waitForFunction(() => window.__earth?.getSnapshot().ready); } await t('bar-restore').click(); }
  // context menu
  await t('compass-close').click(); await t('gyro-close-panel').click(); await p.mouse.click(w / 2, h / 2, { button: 'right' }); await t('context-menu').waitFor(); await p.waitForTimeout(200); await shot('context'); ok(inside(await box('context-menu')), `${name} context menu inside`); await p.keyboard.press('Escape');
  const st = await p.evaluate(() => window.__earth.getSnapshot().settings); ok(st.showCities && !st.showPeaks, `${name} city defaults intact after reload`);
  await b.close();
}
const jobs = [['mobile', 390, 844], ['desktop', 1280, 800]].filter((j) => !only || j[0] === only); const r = await Promise.allSettled(jobs.map((j) => run(...j)));
for (const x of r) if (x.status === 'rejected') { bad++; console.log('FAIL ', String(x.reason).slice(0, 900)); } console.log(bad ? `${bad} problem(s)` : 'ALL OK'); process.exit(bad ? 1 : 0);
