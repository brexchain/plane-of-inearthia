/** Schematic surface currents (warm orange, cold blue) and the deepest trenches. Best seen from below when the disk is flipped. */
import type { EngineContext, EngineModule, LatLon } from '../types/earth';
import { LabelSet, createDots, createRibbons, pickNearest, smoothPath, type Dots, type Ribbons } from './layerKit';
const p = (...n: number[]): LatLon[] => { const o: LatLon[] = []; for (let i = 0; i < n.length; i += 2) o.push({ lat: n[i]!, lon: n[i + 1]! }); return o; };
type Current = { id: string; name: string; warm: boolean | null; path: LatLon[] };
export const OCEAN_CURRENTS: Current[] = [
  { id: 'gulf-stream', name: 'Gulf Stream', warm: true, path: p(24, -81, 29, -79.5, 35, -74.5, 39, -62, 42, -48) }, { id: 'north-atlantic', name: 'North Atlantic Drift', warm: true, path: p(42, -48, 49, -33, 55, -20, 61, -6, 67, 6, 71, 18) },
  { id: 'canary', name: 'Canary Current', warm: false, path: p(43, -13, 34, -13, 25, -18, 16, -22) }, { id: 'north-equatorial-atl', name: 'North Equatorial Current', warm: true, path: p(15, -25, 13, -40, 15, -55) },
  { id: 'labrador', name: 'Labrador Current', warm: false, path: p(66, -58, 58, -58, 50, -51, 44, -50) }, { id: 'brazil', name: 'Brazil Current', warm: true, path: p(-9, -33.5, -20, -38, -30, -47, -38, -53) },
  { id: 'benguela', name: 'Benguela Current', warm: false, path: p(-35, 16, -27, 13, -18, 9, -11, 0) }, { id: 'agulhas', name: 'Agulhas Current', warm: true, path: p(-24, 37, -30, 32.5, -35, 25, -38, 20) },
  { id: 'kuroshio', name: 'Kuroshio', warm: true, path: p(17, 125, 23, 124, 30, 130, 34, 141, 37, 155) }, { id: 'oyashio', name: 'Oyashio', warm: false, path: p(56, 165, 50, 159, 43, 148, 39, 144) },
  { id: 'california', name: 'California Current', warm: false, path: p(47, -128, 38, -126, 29, -119, 21, -113) }, { id: 'north-equatorial-pac', name: 'North Equatorial Current (Pacific)', warm: true, path: p(14, -115, 13, -150, 13, 175, 14, 135) },
  { id: 'humboldt', name: 'Humboldt (Peru) Current', warm: false, path: p(-43, -77, -30, -74, -16, -78, -5, -84, -2, -95) }, { id: 'east-australian', name: 'East Australian Current', warm: true, path: p(-17, 149, -26, 154.5, -33, 153, -39, 152) },
  { id: 'west-australian', name: 'West Australian Current', warm: false, path: p(-36, 112, -28, 110, -20, 107) }, { id: 'acc', name: 'Antarctic Circumpolar Current', warm: null, path: p(-57, -68, -52, -45, -49, -10, -47, 25, -48, 60, -51, 95, -53, 130, -57, 165, -60, -160, -61, -120, -59, -85, -57, -68) },
];
export const TRENCHES = [
  { id: 'mariana', name: 'Challenger Deep', depthM: 10935, lat: 11.37, lon: 142.59 }, { id: 'tonga', name: 'Tonga Trench (Horizon Deep)', depthM: 10800, lat: -23.26, lon: -174.73 }, { id: 'philippine', name: 'Philippine Trench', depthM: 10540, lat: 10.4, lon: 126.7 },
  { id: 'kermadec', name: 'Kermadec Trench', depthM: 10047, lat: -31.93, lon: -177.31 }, { id: 'kuril', name: 'Kuril–Kamchatka Trench', depthM: 9600, lat: 44.1, lon: 150.2 }, { id: 'puerto-rico', name: 'Puerto Rico Trench', depthM: 8376, lat: 19.7, lon: -67.3 },
  { id: 'south-sandwich', name: 'South Sandwich Trench', depthM: 8265, lat: -55.4, lon: -26.2 }, { id: 'peru-chile', name: 'Peru–Chile Trench', depthM: 8065, lat: -23.2, lon: -71.3 }, { id: 'java', name: 'Java Trench', depthM: 7290, lat: -11.1, lon: 114.9 }, { id: 'molloy', name: 'Molloy Deep', depthM: 5550, lat: 79.1, lon: 2.8 },
] as const;
export function createBathymetryFlow(): EngineModule {
  let rib: Ribbons | null = null, dots: Dots | null = null, trench: LabelSet | null = null, names: LabelSet | null = null, on = false;
  const pts = TRENCHES.map((t) => ({ id: `trench:${t.id}`, label: `${t.name}, about ${t.depthM.toLocaleString('en')} m deep`, lat: t.lat, lon: t.lon, alt: 0.3 }));
  const build = (ctx: EngineContext): void => {
    rib = createRibbons(OCEAN_CURRENTS.map((c, i) => ({ points: smoothPath(c.path, 10), alt: 0.35, color: c.warm === null ? [0.3, 0.95, 0.8] : c.warm ? [1, 0.5, 0.2] : [0.35, 0.4, 1], phase: i * 0.13 })), ctx.uniforms, { widthPx: 5.5, opacity: 0.95, pulses: 5, pulseSpeed: 0.05, pulseLen: 0.1, relief: ctx.textures.relief });
    dots = createDots(TRENCHES.map((t) => ({ lat: t.lat, lon: t.lon, alt: 0.4, color: [0.9, 0.3, 1], px: 10 })), ctx.uniforms, true, ctx.textures.relief); ctx.world.add(rib.mesh, dots.mesh);
    trench = new LabelSet(ctx, 'point', TRENCHES.map((t) => ({ id: `trench:${t.id}`, lat: t.lat, lon: t.lon, alt: 0.4, text: `${t.name} −${t.depthM.toLocaleString('en')} m`, className: 'text-fuchsia-200', priority: t.depthM })), (l) => { const q = pts.find((x) => x.id === l.id)!; ctx.select({ kind: 'point', id: q.id, label: q.label, lat: q.lat, lon: q.lon }); });
    names = new LabelSet(ctx, 'current', OCEAN_CURRENTS.map((c) => { const m = c.path[Math.floor(c.path.length / 2)]!; return { id: c.id, lat: m.lat, lon: m.lon, alt: 0.4, dy: -8, text: c.name, className: `italic ${c.warm === null ? 'text-teal-200' : c.warm ? 'text-orange-200' : 'text-sky-200'}` }; }), (l) => ctx.select({ kind: 'point', id: `current:${l.id}`, label: l.text, lat: l.lat, lon: l.lon }));
  };
  return {
    id: 'bathymetryFlow', init() {},
    onSettings(s, ctx) {
      if (s.showBathymetryFlow !== on) { on = s.showBathymetryFlow; if (on && !rib) build(ctx); if (rib) rib.mesh.visible = on; if (dots) dots.mesh.visible = on; if (!on) { trench?.hideAll(); names?.hideAll(); } }
      if (rib && dots) { const u = s.flip === 'none' ? 0 : 1; rib.material.uniforms['uUnder']!.value = u; TRENCHES.forEach((t, i) => dots!.set(i, t.lat, t.lon, u ? -1.3 : 0.3)); }
    },
    update(dt, ctx) { if (!on) return; const u = ctx.settings().flip !== 'none'; trench?.update(dt, ctx, u); names?.update(dt, ctx, u); },
    pick: (ray, ctx) => (on ? pickNearest(ray, ctx, 'point', pts, 0.02, ctx.settings().flip !== 'none') : null),
    dispose() { rib?.dispose(); dots?.dispose(); trench?.dispose(); names?.dispose(); },
  };
}
