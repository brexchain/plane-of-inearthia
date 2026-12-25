/** Record sailing voyages: approximate tracks with a boat that sails the course in compressed time. */
import { Color } from 'three';
import { YACHT_VOYAGES } from '../data/yachts';
import type { EngineContext, EngineModule, LatLon } from '../types/earth';
import { LabelSet, createDots, createRibbons, pickNearest, smoothPath, type Dots, type Ribbons } from './layerKit';
const rgb = (h: string): [number, number, number] => { const c = new Color(h); return [c.r, c.g, c.b]; };
/** real seconds for one demonstration lap */
const LAP_S = 60;
export function createYachtRoutes(): EngineModule {
  let rib: Ribbons | null = null, dots: Dots | null = null, labels: LabelSet | null = null, on = false; const paths: LatLon[][] = [];
  const pos = YACHT_VOYAGES.map((y) => ({ id: y.id, label: y.title, lat: 0, lon: 0, alt: 0.5 })); let trackPts: typeof pos = [];
  const build = (ctx: EngineContext): void => {
    for (const y of YACHT_VOYAGES) paths.push(smoothPath(y.track, 8));
    trackPts = YACHT_VOYAGES.flatMap((y, i) => paths[i]!.filter((_, k) => k % 6 === 3).map((p) => ({ id: y.id, label: y.title, lat: p.lat, lon: p.lon, alt: 0.4 })));
    rib = createRibbons(YACHT_VOYAGES.map((y, i) => ({ points: paths[i]!, alt: 0.4, color: rgb(y.color), phase: i * 0.3 })), ctx.uniforms, { widthPx: 2.8, opacity: 0.82, dash: 60, relief: ctx.textures.relief });
    dots = createDots(YACHT_VOYAGES.map((y) => ({ lat: 0, lon: 0, alt: 0.5, color: rgb(y.color), px: 10 })), ctx.uniforms, false, ctx.textures.relief); ctx.world.add(rib.mesh, dots.mesh);
    labels = new LabelSet(ctx, 'yacht', YACHT_VOYAGES.map((y, i) => ({ id: y.id, lat: 0, lon: 0, alt: 0.5, text: `⛵ ${y.boat} · ${y.finished.slice(0, 4)}`, priority: 9 - i })), (l) => { const p = pos.find((x) => x.id === l.id)!; ctx.select({ kind: 'yacht', id: p.id, label: p.label, lat: p.lat, lon: p.lon }); });
  };
  return {
    id: 'yachtRoutes', init() {},
    onSettings(s, ctx) { if (s.showYachts === on) return; on = s.showYachts; if (on && !rib) build(ctx); if (rib) rib.mesh.visible = on; if (dots) dots.mesh.visible = on; if (!on) labels?.hideAll(); },
    update(dt, ctx) {
      if (!on || !dots || !labels) return; const t = ctx.uniforms.uTime.value / LAP_S;
      for (let i = 0; i < pos.length; i++) {
        const p = paths[i]!, x = ((t + i * 0.13) % 1) * (p.length - 1), k = Math.min(p.length - 2, Math.floor(x)), u = x - k, a = p[k]!, b = p[k + 1]!; let d = b.lon - a.lon; if (d > 180) d -= 360; else if (d < -180) d += 360;
        const q = pos[i]!; q.lat = a.lat + (b.lat - a.lat) * u; q.lon = a.lon + d * u; dots.set(i, q.lat, q.lon, 0.5); labels.move(q.id, q.lat, q.lon, 0.5);
      }
      labels.update(dt, ctx);
    },
    pick: (ray, ctx) => (on ? pickNearest(ray, ctx, 'yacht', pos, 0.025) ?? pickNearest(ray, ctx, 'yacht', trackPts, 0.012) : null),
    dispose() { rib?.dispose(); dots?.dispose(); labels?.dispose(); },
  };
}
