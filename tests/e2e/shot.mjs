// Dev helper: node tests/e2e/shot.mjs <url> <out.png> [WxH] [js expression evaluated with `e`=engine] [waitMs]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [url, out, size = '1280x800', js = '', wait = '2500'] = process.argv.slice(2); const [w, h] = size.split('x').map(Number);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, deviceScaleFactor: 1 }); const p = await ctx.newPage();
p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); p.on('console', (m) => { if (/GPU stall/.test(m.text())) return; if (m.type() === "error" || /shader|GL_/i.test(m.text())) console.log('CONSOLE', m.text().slice(0, 600)); });
await p.goto(url); await p.waitForFunction(() => window.__earth?.getSnapshot().ready, null, { timeout: 40000 });
if (js) console.log(JSON.stringify(await p.evaluate(`(async()=>{const e=window.__earth;return (${js})})()`)));
await p.waitForTimeout(+wait); await p.screenshot({ path: out }); console.log('fps', await p.evaluate(() => window.__earth.getSnapshot().fps)); await b.close();
