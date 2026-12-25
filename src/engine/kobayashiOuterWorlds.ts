/** 32 folklore lands beyond the ice edge. Faint until the NPC reaches 60° S or one is selected, and only then named. */
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import type { EngineModule } from '../types/earth';
import { KOBAYASHI_LANDS } from '../data/kobayashiLands';
import { RAD } from './projection';
import { SkyLabels } from './skyLabels';
export function createKobayashiOuterWorlds(): EngineModule {
  const root = new Group(), w = new Vector3(); let labels: SkyLabels; const mat = new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3 }); const halo = new MeshBasicMaterial({ color: 0x1d4e73, transparent: true, opacity: 0.12, depthWrite: false }); let was = false;
  return {
    id: 'kobayashi',
    init(ctx) {
      labels = new SkyLabels(ctx, true); ctx.world.add(root); const N = 40, R = 7, c = new Color();
      KOBAYASHI_LANDS.forEach((k, i) => {
        const r = (a: number): number => (8.5 + (i % 5)) * (1 + 0.22 * Math.sin(a * 2 + i * 1.7) + 0.11 * Math.sin(a * 3 + i * 2.9) + 0.05 * Math.sin(a * 7 + i) + 0.03 * Math.sin(a * 13 + i)), pos: number[] = [0, 2.2 + (i % 3), 0], col: number[] = [], idx: number[] = []; c.setHSL(0.09, 0.2, 0.7); col.push(c.r, c.g, c.b);
        for (let q = 1; q <= R; q++) for (let j = 0; j < N; j++) { const a = (j / N) * Math.PI * 2, t = q / R, h = (1 - t) ** 1.4 * (1.5 + (i % 3)) + (q < R ? Math.sin(Math.cos(a) * t * 7 + i) * Math.sin(Math.sin(a) * t * 6 + i * 2) * 0.8 * (1 - t) : 0); pos.push(Math.cos(a) * r(a) * t, h, Math.sin(a) * r(a) * t); c.setHSL(0.1 + 0.2 * t + ((i * 0.07) % 0.12), 0.35 + 0.15 * t, t > 0.95 ? 0.62 : 0.5 - 0.22 * t + 0.07 * Math.sin(Math.cos(a) * t * 9 + i) * Math.cos(Math.sin(a) * t * 8)); col.push(c.r, c.g, c.b); const b = 1 + (q - 1) * N, nx = (j + 1) % N; if (q === 1) idx.push(0, 1 + nx, 1 + j); else idx.push(b - N + j, b - N + nx, b + j, b - N + nx, b + nx, b + j); }
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx); const m = new Mesh(g, mat); m.position.set(Math.sin(k.lon * RAD) * k.radius, 0, Math.cos(k.lon * RAD) * k.radius); m.material.side = 2; root.add(m); const h = new Mesh(g, halo); h.position.copy(m.position); h.position.y = -0.4; h.scale.set(1.3, 0.05, 1.3); root.add(h);
        const l = labels.add(k.name, '#e9d5ff', { kind: 'kobayashi', id: k.id, label: k.name, lat: k.lat, lon: k.lon }); l.el.title = 'Fictional, invented for this app'; l.pos.copy(m.position); l.pos.y = 5;
      });
    },
    update(_dt, ctx) {
      const enabled = ctx.settings().showKobayashi && ctx.mode() === 'explore' && ctx.settings().viewMode === 'map';
      const plane = ctx.morph() < 0.02;
      const v = enabled && plane;
      root.visible = v;
      if (v) {
        KOBAYASHI_LANDS.forEach((k, i) => {
          const it = labels.items[i]!;
          it.pos.set(Math.sin(k.lon * RAD) * k.radius, 5, Math.cos(k.lon * RAD) * k.radius);
        });
      }
      mat.opacity += ((v ? 0.88 : 0.0) - mat.opacity) * 0.14;
      halo.opacity = mat.opacity * 0.42;
      if (v !== was) { was = v; labels.showAll(v); labels.update('world'); }
      if (v) labels.update('world');
    },
    pick(ray, ctx) {
      if (!root.visible || !was) return null; let best = -1, bd = Infinity; const o = ray.ray.origin, d = ray.ray.direction, t = -o.y / d.y; if (t < 0 || ctx.settings().flip !== 'none') return null; w.copy(o).addScaledVector(d, t);
      for (let i = 0; i < KOBAYASHI_LANDS.length; i++) { const k = KOBAYASHI_LANDS[i]!, e = Math.hypot(w.x - Math.sin(k.lon * RAD) * k.radius, w.z - Math.cos(k.lon * RAD) * k.radius); if (e < 12 && e < bd) { bd = e; best = i; } }
      if (best < 0) return null; const k = KOBAYASHI_LANDS[best]!; return { kind: 'kobayashi', id: k.id, label: k.name, lat: k.lat, lon: k.lon, distance: t };
    },
    dispose() { labels?.dispose(); for (const c of root.children) (c as Mesh).geometry.dispose(); mat.dispose(); halo.dispose(); },
  };
}
