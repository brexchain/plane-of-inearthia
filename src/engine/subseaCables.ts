/** Submarine cables with travelling light pulses. Visible from above and, when the disk is flipped, below the seabed. */
import { Color } from 'three';
import { SUBSEA_CABLES } from '../data/subseaCables';
import type { EngineContext, EngineModule } from '../types/earth';
import { LabelSet, createRibbons, pickNearest, smoothPath, type Ribbons } from './layerKit';
export function createSubseaCables(): EngineModule {
  let rib: Ribbons | null = null, labels: LabelSet | null = null, on = false; let pts: { id: string; label: string; lat: number; lon: number; alt: number }[] = [];
  const build = (ctx: EngineContext): void => {
    const all = SUBSEA_CABLES.flatMap((c, i) => c.paths.map((p, k) => { const x = new Color(c.color); return { c, points: smoothPath(p, 8), alt: 0.3, color: [x.r, x.g, x.b] as [number, number, number], phase: i * 0.17 + k * 0.4 }; }));
    rib = createRibbons(all, ctx.uniforms, { widthPx: 2.6, opacity: 0.85, pulses: 3, pulseSpeed: 0.12, pulseLen: 0.12, relief: ctx.textures.relief }); ctx.world.add(rib.mesh);
    pts = all.flatMap((a) => a.points.filter((_, k) => k % 4 === 2).map((p) => ({ id: a.c.id, label: a.c.name, lat: p.lat, lon: p.lon, alt: 0.3 })));
    labels = new LabelSet(ctx, 'cable', SUBSEA_CABLES.map((c) => { const p = all.find((a) => a.c === c)!.points, m = p[Math.floor(p.length * 0.45)]!; return { id: c.id, lat: m.lat, lon: m.lon, alt: 0.3, text: c.name, priority: c.lengthKm / 1000 }; }), (l) => ctx.select({ kind: 'cable', id: l.id, label: l.text, lat: l.lat, lon: l.lon }));
  };
  return {
    id: 'subseaCables', init() {},
    onSettings(s, ctx) { if (rib) rib.material.uniforms['uUnder']!.value = s.flip === 'none' ? 0 : 1; if (s.showCables === on) return; on = s.showCables; if (on && !rib) { build(ctx); rib!.material.uniforms['uUnder']!.value = s.flip === 'none' ? 0 : 1; } if (rib) rib.mesh.visible = on; if (!on) labels?.hideAll(); },
    update(dt, ctx) { if (on) labels?.update(dt, ctx, ctx.settings().flip !== 'none'); },
    pick: (ray, ctx) => (on ? pickNearest(ray, ctx, 'cable', pts, 0.014, ctx.settings().flip !== 'none') : null),
    dispose() { rib?.dispose(); labels?.dispose(); },
  };
}
