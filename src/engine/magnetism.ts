/**
 * Seven illustrative field presets. Each (except the helix) is a set of ring currents; lines are integrated from the superposed
 * field in the meridian plane and swept around the axis. They visualise ideas, they are not a model of the measured geomagnetic field.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, LineSegments, Mesh, MeshBasicMaterial, ShaderMaterial, TorusGeometry } from 'three';
import type { EngineContext, EngineModule, MagneticPreset } from '../types/earth';
import { terrainHeightUnits } from './flightRadarData';
import { DISK_R, GLOBE_R } from './projection';
import { SkyLabels, type SkyLabel } from './skyLabels';
/** ring radius, height, current */
type Ring = readonly [number, number, number];
interface Preset { rings: readonly Ring[]; seeds: readonly number[]; az: number; name: string }
export const MAGNETIC_INFO: Record<MagneticPreset, Preset> = {
  twoRing: { name: 'Two-ring field', rings: [[22, 0, 1], [88, 0, -1]], seeds: [5, 10, 15, 21, 27], az: 20 },
  equatorRing: { name: 'Equator ring', rings: [[50, 0, 1]], seeds: [6, 14, 23, 32, 41], az: 24 },
  fourPoleDielectric: { name: 'Four-pole dielectric', rings: [[45, 26, 1], [45, -26, -1], [85, 0, 0.5]], seeds: [6, 12, 18, 24], az: 16 },
  planeOfInertia: { name: 'Plane of inertia', rings: [[62, 34, 1], [62, -34, -1]], seeds: [6, 13, 20, 27, 32], az: 20 },
  birkelandHelix: { name: 'Birkeland helix', rings: [], seeds: [], az: 0 },
  doubleTorusCell: { name: 'Double torus cell', rings: [[48, 30, 1], [48, -30, 1]], seeds: [5, 11, 17, 23, 28], az: 20 },
  kobayashiOuterRing: { name: 'Outer ring (map lore)', rings: [[150, 0, 1], [50, 0, 0.45]], seeds: [6, 16, 28, 42], az: 20 },
};
function field(rings: readonly Ring[], x: number, y: number, o: [number, number]): void { let bx = 0, by = 0; for (const [a, b, I] of rings) for (const s of [1, -1]) { const dx = x - s * a, dy = y - b, d = dx * dx + dy * dy + 0.5; bx -= (s * I * dy) / d; by += (s * I * dx) / d; } const l = Math.hypot(bx, by) || 1; o[0] = bx / l; o[1] = by / l; }
function build(p: MagneticPreset): BufferGeometry {
  const pos: number[] = [], t: number[] = [], P = MAGNETIC_INFO[p], seg = (a: number[], b: number[], ta: number, tb: number, k: number): void => { pos.push(...a, ...b); t.push(ta, k, tb, k); };
  if (p === 'birkelandHelix') {
    for (let f = 0; f < 14; f++) { const r0 = 5 + (f % 7) * 3.2, ph = (f / 14) * Math.PI * 2, dir = f < 7 ? 1 : -1; let q: number[] | null = null; for (let i = 0; i <= 260; i++) { const y = -75 + (150 * i) / 260, r = r0 * (1 + (y / 46) ** 2 * 0.9), a = ph + dir * y * 0.085, c = [Math.sin(a) * r, y, Math.cos(a) * r]; if (q) seg(q, c, i * 0.8, (i + 1) * 0.8, f < 7 ? 0 : 1); q = c; } }
  } else {
    const o: [number, number] = [0, 0], h = 1.5;
    for (const [ri, [a, b]] of P.rings.entries()) for (const s of P.seeds) {
      let x = a + s, y = b; const L: [number, number][] = [[x, y]]; const x0 = x, y0 = y;
      for (let i = 0; i < 420; i++) { field(P.rings, x, y, o); const mx = x + o[0] * h * 0.5, my = y + o[1] * h * 0.5; field(P.rings, mx, my, o); x += o[0] * h; y += o[1] * h; if (Math.abs(x) < 0.4 && Math.abs(y) > 20) break; if (Math.abs(y) > 95 || Math.abs(x) > 235) break; L.push([x, y]); if (i > 6 && Math.hypot(x - x0, y - y0) < h * 0.8) { L.push([x0, y0]); break; } }
      for (let k = 0; k < P.az; k++) { const A = ((k + ri * 0.5) / P.az) * Math.PI * 2, sa = Math.sin(A), ca = Math.cos(A); for (let i = 1; i < L.length; i++) { const [px, py] = L[i - 1]!, [qx, qy] = L[i]!; seg([px * sa, py, px * ca], [qx * sa, qy, qx * ca], (i - 1) * h, i * h, ri % 2); } }
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('k', new BufferAttribute(new Float32Array(t), 2)); return g;
}
export function createMagnetism(): EngineModule {
  const root = new Group(), rings = new Group(); root.add(rings); let lines: LineSegments<BufferGeometry, ShaderMaterial> | null = null, cur: MagneticPreset | null = null, ac = false, phase = 0, labels: SkyLabels, cern: SkyLabel;
  const mat = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uP: { value: 0 } }, vertexShader: 'attribute vec2 k; varying vec2 vK; void main(){ vK=k; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uP; varying vec2 vK; void main(){ float f=fract(vK.x/14.-uP); float d=smoothstep(.55,.92,f)*(1.-smoothstep(.92,1.,f)); vec3 c=vK.y<.5?vec3(.25,.75,1.):vec3(1.,.55,.25); gl_FragColor=vec4(c*(.26+1.4*d),1.); }' });
  const rm = new MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.75 }); const clear = (): void => { for (const c of [...rings.children]) { (c as Mesh).geometry.dispose(); rings.remove(c); } if (lines) { lines.geometry.dispose(); root.remove(lines); lines = null; } };
  const fit = (m: number, ctx: EngineContext): void => {
    const s = ctx.settings();
    const maxReliefU = terrainHeightUnits(7000, s.drainWater, s.flightExag);
    const globeR = Math.max(GLOBE_R * 2.15, (GLOBE_R + maxReliefU) * 1.75);
    root.scale.setScalar(1 + (globeR / DISK_R - 1) * m);
  };
  const placeCern = (ctx: EngineContext): void => {
    const s = ctx.settings();
    ctx.project(46.2338, 6.0532, Math.max(0.6, terrainHeightUnits(ctx.elevation(46.2338, 6.0532), s.drainWater, s.flightExag) + 0.65), cern.pos);
  };
  return {
    id: 'magnetism',
    init(ctx) { ctx.world.add(root); labels = new SkyLabels(ctx); cern = labels.add('CERN · LHC', '#ffd98a', { kind: 'cern', id: 'lhc', label: 'CERN Large Hadron Collider', lat: 46.2338, lon: 6.0532 }); },
    onSettings(s, ctx) {
      const want = s.magneticPreset ?? (s.terrainMode === 'magneticOnly' ? 'twoRing' : null); ac = s.magneticCurrent === 'AC'; if (want === cur) return; cur = want; clear(); root.visible = !!want; cern.visible = !!want; placeCern(ctx); if (!want) { labels.update('world'); return; }
      lines = new LineSegments(build(want), mat); lines.frustumCulled = false; lines.renderOrder = 5; root.add(lines); for (const [a, b] of MAGNETIC_INFO[want].rings) { const r = new Mesh(new TorusGeometry(a, 0.45, 8, 128), rm); r.rotation.x = Math.PI / 2; r.position.y = b; rings.add(r); } fit(ctx.morph(), ctx);
    },
    onMorph(m, ctx) { if (cur) { fit(m, ctx); placeCern(ctx); } },
    update(dt, ctx) { if (!cur) return; fit(ctx.morph(), ctx); placeCern(ctx); phase += dt; mat.uniforms['uP']!.value = ac ? Math.sin(phase * 2.4) * 0.7 : phase * 0.45; labels.update('world'); },
    dispose() { clear(); mat.dispose(); rm.dispose(); labels?.dispose(); },
  };
}
