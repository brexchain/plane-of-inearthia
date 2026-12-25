// Rasterises the needed flag-icons SVGs (MIT) to public/flags/<cc>.webp. Usage: node scripts/build_flags.mjs <flag-icons/flags/4x3 dir>
import { createRequire } from 'node:module'; import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'); const dir = process.argv[2]; const ccs = new Set();
for (const f of readdirSync('src/data')) for (const m of readFileSync(`src/data/${f}`, 'utf8').matchAll(/(?:'|\|)([A-Z]{2})(?:'|\|)/g)) ccs.add(m[1].toLowerCase());
mkdirSync('public/flags', { recursive: true }); const b = await chromium.launch(), p = await b.newPage(); let n = 0;
for (const cc of ccs) { if (!existsSync(`${dir}/${cc}.svg`)) continue; const svg = readFileSync(`${dir}/${cc}.svg`, 'base64');
  const d = await p.evaluate(async (s) => { const i = new Image(); i.src = `data:image/svg+xml;base64,${s}`; await i.decode(); const c = document.createElement('canvas'); c.width = 160; c.height = 120; c.getContext('2d').drawImage(i, 0, 0, 160, 120); return c.toDataURL('image/webp', 0.85); }, svg);
  writeFileSync(`public/flags/${cc}.webp`, Buffer.from(d.split(',')[1], 'base64')); n++; }
await b.close(); console.log(n, 'flags');
