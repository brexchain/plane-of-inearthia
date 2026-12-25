/** Sun/Moon analemma: sub-point figure traced at one fixed clock time (solar) or one fixed mean-lunar time (lunar). */
import { BufferAttribute, BufferGeometry, Group, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import type { AnalemmaPreset, EngineContext, EngineModule, LatLon } from '../types/earth';
import { meanLunarLon, subLunar, subSolar } from './astronomy';
import { wrapLon } from './projection';
import { SkyLabels, type SkyLabel } from './skyLabels';
const N = 366, DAY = 86400000;
export function createAnalemma(): EngineModule {
  const g = new Group(), v = new Vector3(); let line: Line2 | null = null, shadow: Line, bead: Mesh, labels: SkyLabels, marks: SkyLabel[] = [], marksLL: LatLon[] = [], preset: AnalemmaPreset = 'off', builtUtcMod = -1; const ll: LatLon[] = [];
  const mkLine = (o: number): Line => { const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(N * 3), 3)); const l = new Line(b, new LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: o })); l.frustumCulled = false; g.add(l); return l; };
  const H = (m: number): number => 18 - m * 12;
  const place = (ctx: EngineContext): void => {
    if (!line) return; const a: number[] = [], b = shadow.geometry.getAttribute('position') as BufferAttribute, h = H(ctx.morph());
    ll.forEach((p, i) => { ctx.project(p.lat, p.lon, h, v); a.push(v.x, v.y, v.z); ctx.project(p.lat, p.lon, 0.5, v); b.setXYZ(i, v.x, v.y, v.z); }); b.needsUpdate = true; line.geometry.dispose(); line.geometry = new LineGeometry(); line.geometry.setPositions(a);
    marks.forEach((m, i) => ctx.project(marksLL[i]!.lat, marksLL[i]!.lon, h + 0.6, m.pos));
  };
  const rebuild = (ctx: EngineContext): void => {
    if (!line) { line = new Line2(new LineGeometry(), new LineMaterial({ color: 0xffd166, linewidth: 3.5 })); line.frustumCulled = false; g.add(line); shadow = mkLine(0.45); bead = new Mesh(new SphereGeometry(1.15, 24, 16), new MeshBasicMaterial({ color: 0xffffff })); g.add(bead); }
    const moon = preset.startsWith('moon'), t0 = ctx.timeMs(), utcMod = ((t0 % DAY) + DAY) % DAY, y0 = Date.UTC(new Date(t0).getUTCFullYear(), 0, 1) + utcMod;
    builtUtcMod = utcMod; ll.length = 0; labels.dispose(); marks = []; marksLL = [];
    if (moon) { const base = meanLunarLon(t0); for (let i = 0; i < N; i++) { const t = t0 + (i / (N - 1)) * 27.321582 * DAY, p = subLunar(t); ll.push({ lat: p.lat, lon: wrapLon(p.lon - meanLunarLon(t) + base) }); } marksLL.push(ll[0]!); marks.push(labels.add('Lunar analemma · one tropical month at a fixed mean lunar time', '#dbe6ff')); }
    else { for (let i = 0; i < N; i++) ll.push(subSolar(y0 + i * DAY)); for (const [n, d] of [['21 Mar', 79], ['21 Jun', 171], ['23 Sep', 265], ['21 Dec', 354]] as const) { marksLL.push(ll[d]!); marks.push(labels.add(n, '#ffe3a3')); } }
    for (const m of [line, shadow!, bead!]) (m.material as LineBasicMaterial).color.set(moon ? 0xcfdcff : 0xffd166);
    labels.showAll(true); place(ctx);
  };
  return {
    id: 'analemma',
    init(ctx) { ctx.world.add(g); g.visible = false; labels = new SkyLabels(ctx); },
    onSettings(s, ctx) {
      if (s.analemma === preset) return; preset = s.analemma; g.visible = preset !== 'off'; if (!g.visible) { labels.showAll(false); labels.update('world'); return; }
      rebuild(ctx);
    },
    onMorph(_m, ctx) { if (g.visible) place(ctx); },
    update(_dt, ctx) {
      if (!g.visible) return;
      const utcMod = ((ctx.timeMs() % DAY) + DAY) % DAY;
      if (Math.abs(utcMod - builtUtcMod) > 60000) rebuild(ctx);
      const p = preset.startsWith('moon') ? ctx.moonPoint() : ctx.sunPoint();
      ctx.project(p.lat, p.lon, H(ctx.morph()), bead!.position); labels.update('world');
    },
    dispose() { labels?.dispose(); for (const l of [line, shadow!, bead!]) if (l) { l.geometry.dispose(); (l.material as LineBasicMaterial).dispose(); } },
  };
}
