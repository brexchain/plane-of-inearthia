/** The NPC observer: a small lighthouse on the map with a rotating beam and a draggable elevation orb. */
import { AdditiveBlending, ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry, Vector3, type Material, type Raycaster } from 'three';
import type { EngineContext, EngineModule } from '../types/earth';
import { clamp, normalAt, reliefUnits } from './projection';
export interface LighthouseModule extends EngineModule { hitOrb(ray: Raycaster): boolean; dragAltitude(currentM: number, dyPx: number): number }
const MAX_LOG = Math.log10(420000 / 50 + 1);
const toT = (m: number): number => clamp(Math.log10(Math.min(m, 420000) / 50 + 1) / MAX_LOG, 0, 1);
const fromT = (t: number): number => (t <= 0.004 ? 0 : (10 ** (t * MAX_LOG) - 1) * 50);
export function createLighthouse(): LighthouseModule {
  const root = new Group(), beam = new Group(), n = new Vector3(), w = new Vector3(), Y = new Vector3(0, 1, 0); let orb: Mesh, pole: Mesh, scale = 1, orbT = 0;
  const mats: Material[] = []; const M = (c: number, o = 1): MeshBasicMaterial => { const m = new MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o >= 1 }); mats.push(m); return m; };
  return {
    id: 'lighthouse',
    init(ctx: EngineContext) {
      const white = M(0xf4f6fb), red = M(0xe5484d), add = (r0: number, r1: number, h: number, y: number, m: Material): void => { const c = new Mesh(new CylinderGeometry(r1, r0, h, 14), m); c.position.y = y; root.add(c); };
      add(0.42, 0.38, 0.55, 0.28, white); add(0.38, 0.34, 0.55, 0.83, red); add(0.34, 0.3, 0.55, 1.38, white); add(0.42, 0.42, 0.1, 1.7, M(0x26334d)); add(0.24, 0.24, 0.36, 1.92, M(0xffe9a3));
      const roof = new Mesh(new ConeGeometry(0.36, 0.34, 14), red); roof.position.y = 2.26; root.add(roof);
      const bm = new MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.2, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }); mats.push(bm);
      for (const s of [1, -1]) { const b = new Mesh(new ConeGeometry(0.7, 4.2, 18, 1, true), bm); b.rotation.z = (s * Math.PI) / 2; b.position.set(s * 2.1, 1.92, 0); beam.add(b); } root.add(beam);
      const ring = new Mesh(new TorusGeometry(1.05, 0.06, 8, 40), M(0xffc24d, 0.9)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.06; root.add(ring);
      pole = new Mesh(new CylinderGeometry(0.035, 0.035, 1, 6), M(0x7dd3fc, 0.7)); orb = new Mesh(new SphereGeometry(0.42, 24, 16), M(0x38bdf8)); root.add(pole, orb); ctx.world.add(root);
    },
    update(dt, ctx) {
      const s = ctx.settings(); root.visible = ctx.mode() === 'explore' && s.viewMode === 'map'; if (!root.visible) return;
      const p = ctx.npc(); ctx.project(p.lat, p.lon, reliefUnits(Math.max(0, ctx.elevation(p.lat, p.lon))), root.position); normalAt(p.lat, p.lon, ctx.morph(), n); root.quaternion.setFromUnitVectors(Y, n);
      ctx.world.localToWorld(w.copy(root.position)); scale = clamp(w.distanceTo(ctx.camera.position) * 0.013, 0.05, 5); root.scale.setScalar(scale); beam.rotation.y += dt * 1.1;
      orbT += (toT(s.eyeAltitudeM) - orbT) * Math.min(1, dt * 14); const y = 3.1 + orbT * 6.5; orb.position.y = y; pole.position.y = (2.4 + y) / 2; pole.scale.y = Math.max(0.01, y - 2.4);
    },
    hitOrb(ray) { if (!root.visible) return false; orb.getWorldPosition(w); return ray.ray.distanceToPoint(w) < 1.5 * scale; },
    dragAltitude(cur, dy) { return Math.round(fromT(clamp(toT(cur) + dy / 170, 0, 1))); },
    dispose() { root.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); }); for (const m of mats) m.dispose(); },
  };
}
