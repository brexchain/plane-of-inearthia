/** ISS marker at true-scale altitude with past (dim) and future (bright, pulsing) ground track. */
import type { EngineContext, EngineModule, LatLon } from '../types/earth';
import { ISS_ALTITUDE_KM, ISS_PERIOD_MIN, issPosition } from './issModel';
import { LabelSet, createDots, createRibbons, pickNearest, type Dots, type Ribbons } from './layerKit';
import { KM_PER_UNIT } from './projection';
const ALT = ISS_ALTITUDE_KM / KM_PER_UNIT, NP = 160, SPAN = ISS_PERIOD_MIN * 60000;
export function createIssOrbit(): EngineModule {
  let past: Ribbons | null = null, next: Ribbons | null = null, dot: Dots | null = null, labels: LabelSet | null = null, on = false, last = NaN;
  const mk = (): LatLon[] => Array.from({ length: NP + 1 }, () => ({ lat: 0, lon: 0 })), a = mk(), b = mk(), pos = [{ id: 'iss', label: 'ISS (modelled)', lat: 0, lon: 0, alt: ALT }], p = pos[0]!;
  const track = (t: number): void => { for (let i = 0; i <= NP; i++) { issPosition(t - SPAN * (1 - i / NP), a[i]!); issPosition(t + (SPAN * i) / NP, b[i]!); } past?.rewrite(0, a); next?.rewrite(0, b); last = t; };
  const build = (ctx: EngineContext): void => {
    past = createRibbons([{ points: a, alt: ALT, color: [0.4, 0.55, 0.7] }], ctx.uniforms, { widthPx: 2, opacity: 0.35, dynamic: true });
    next = createRibbons([{ points: b, alt: ALT, color: [1, 0.8, 0.3] }], ctx.uniforms, { widthPx: 2.8, opacity: 0.9, pulses: 2, pulseSpeed: 0.12, dynamic: true });
    dot = createDots([{ lat: 0, lon: 0, alt: ALT, color: [1, 0.95, 0.7], px: 13 }], ctx.uniforms, true); ctx.world.add(past.mesh, next.mesh, dot.mesh);
    labels = new LabelSet(ctx, 'iss', [{ id: 'iss', lat: 0, lon: 0, alt: ALT, text: '🛰 ISS (modelled)', className: 'text-amber-200' }], () => ctx.select({ kind: 'iss', id: 'iss', label: 'International Space Station', lat: p.lat, lon: p.lon }));
  };
  return {
    id: 'issOrbit', init() {},
    onSettings(s, ctx) { if (s.showIss === on) return; on = s.showIss; if (on && !past) build(ctx); for (const m of [past, next, dot]) if (m) m.mesh.visible = on; if (!on) labels?.hideAll(); },
    update(dt, ctx) {
      if (!on || !dot || !labels || !past || !next) return;
      const peakLift = Math.min(18, ctx.uniforms.uReliefExag.value * 8849);
      const liveAlt = Math.max(ALT, peakLift + 1.6);
      past.material.uniforms['uLift']!.value = liveAlt - ALT;
      next.material.uniforms['uLift']!.value = liveAlt - ALT;
      const t = ctx.timeMs(); if (!(Math.abs(t - last) < 15000)) track(t);
      issPosition(t, p); p.alt = liveAlt; dot.set(0, p.lat, p.lon, liveAlt); labels.move('iss', p.lat, p.lon, liveAlt); labels.update(dt, ctx);
    },
    pick: (ray, ctx) => (on ? pickNearest(ray, ctx, 'iss', pos, 0.03) : null),
    dispose() { past?.dispose(); next?.dispose(); dot?.dispose(); labels?.dispose(); },
  };
}
