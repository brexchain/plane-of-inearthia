/** Ruler + route drawing: great circle (amber) against the straight disk chord (cyan), and the animated route plane. */
import { Group, Mesh, MeshBasicMaterial, Shape, ShapeGeometry, SphereGeometry, Vector3, type Material } from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import type { EngineContext, LatLon } from '../types/earth';
import { DEG, RAD, greatCircleKm, interpolateGreatCircle, normalAt, projectTo } from './projection';
const SEG = 72;
export function chordPoint(a: LatLon, b: LatLon, t: number): LatLon {
  const ra = 90 - a.lat, rb = 90 - b.lat, x = ra * Math.sin(a.lon * RAD) * (1 - t) + rb * Math.sin(b.lon * RAD) * t, z = ra * Math.cos(a.lon * RAD) * (1 - t) + rb * Math.cos(b.lon * RAD) * t;
  return { lat: 90 - Math.hypot(x, z), lon: Math.atan2(x, z) * DEG };
}
class Path {
  readonly group = new Group(); private pts: readonly LatLon[] = []; private ll: LatLon[][] = []; private dots: Mesh[] = [];
  private readonly mats: [LineMaterial, LineMaterial]; private readonly dotMat: MeshBasicMaterial; private readonly dotGeo = new SphereGeometry(1, 16, 12); private lines: Line2[] = []; private readonly v = new Vector3();
  constructor(gc: number, chord: number) { this.mats = [new LineMaterial({ color: gc, linewidth: 3 }), new LineMaterial({ color: chord, linewidth: 2, dashed: true, dashSize: 1.6, gapSize: 1, transparent: true, opacity: 0.85 })]; this.dotMat = new MeshBasicMaterial({ color: gc }); }
  set(p: readonly LatLon[], morph: number): void {
    if (p === this.pts) return; this.pts = p; for (const l of this.lines) { l.geometry.dispose(); this.group.remove(l); } for (const d of this.dots) this.group.remove(d); this.lines = []; this.dots = []; this.ll = [];
    if (p.length > 1) for (const kind of [0, 1] as const) {
      const out: LatLon[] = []; for (let i = 1; i < p.length; i++) for (let k = i === 1 ? 0 : 1; k <= SEG; k++) out.push(kind ? chordPoint(p[i - 1]!, p[i]!, k / SEG) : interpolateGreatCircle(p[i - 1]!, p[i]!, k / SEG));
      const l = new Line2(new LineGeometry(), this.mats[kind]); l.frustumCulled = false; this.lines.push(l); this.ll.push(out); this.group.add(l);
    }
    for (const _ of p) { void _; const d = new Mesh(this.dotGeo, this.dotMat); this.dots.push(d); this.group.add(d); }
    this.project(morph);
  }
  project(m: number): void {
    this.lines.forEach((l, i) => { const a: number[] = []; for (const q of this.ll[i]!) { projectTo(q.lat, q.lon, 0.9 + i * 0.25, m, this.v); a.push(this.v.x, this.v.y, this.v.z); } l.geometry.dispose(); l.geometry = new LineGeometry(); l.geometry.setPositions(a); if (i) l.computeLineDistances(); });
    this.dots.forEach((d, i) => projectTo(this.pts[i]!.lat, this.pts[i]!.lon, 0.7, m, d.position));
  }
  scale(s: number): void { for (const d of this.dots) d.scale.setScalar(s); }
  dispose(): void { for (const l of this.lines) l.geometry.dispose(); this.dotGeo.dispose(); for (const m of [...this.mats, this.dotMat] as Material[]) m.dispose(); }
}
export interface RouteState { points: (LatLon & { name: string })[]; flying: boolean; progress: number }
export class PathLayer {
  private readonly ruler = new Path(0xffc24d, 0x5fe0ff); private readonly route = new Path(0xffd166, 0x58c7ff); private readonly plane: Mesh; private readonly ctx: EngineContext;
  private readonly a = new Vector3(); private readonly b = new Vector3(); private readonly n = new Vector3(); readonly planePos: LatLon = { lat: 0, lon: 0 };
  constructor(ctx: EngineContext) {
    this.ctx = ctx; const s = new Shape(); const o: [number, number][] = [[0, 1.2], [0.14, 0.75], [0.14, 0.25], [1, -0.25], [1, -0.45], [0.14, -0.2], [0.1, -0.75], [0.4, -1], [0.4, -1.12], [0, -1], [-0.4, -1.12], [-0.4, -1], [-0.1, -0.75], [-0.14, -0.2], [-1, -0.45], [-1, -0.25], [-0.14, 0.25], [-0.14, 0.75]];
    o.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); const g = new ShapeGeometry(s); g.rotateX(Math.PI / 2); g.scale(1, 1, 1); // nose +Z, flat in XZ
    this.plane = new Mesh(g, new MeshBasicMaterial({ color: 0xffffff, side: 2 })); this.plane.visible = false; ctx.world.add(this.ruler.group, this.route.group, this.plane);
  }
  update(ruler: readonly LatLon[], route: RouteState | null, camDist: number, show: boolean): void {
    const m = this.ctx.morph(); this.ruler.group.visible = this.route.group.visible = show; this.ruler.set(ruler, m); this.route.set(route ? route.points : EMPTY, m); const s = Math.max(0.12, camDist * 0.0045); this.ruler.scale(s); this.route.scale(s * 0.8);
    this.plane.visible = show && !!route && (route.flying || route.progress > 0); if (!route || !this.plane.visible) return;
    const p = route.points; let total = 0; for (let i = 1; i < p.length; i++) total += greatCircleKm(p[i - 1]!, p[i]!);
    let want = route.progress * total, i = 1; for (; i < p.length - 1; i++) { const d = greatCircleKm(p[i - 1]!, p[i]!); if (want <= d) break; want -= d; }
    const A = p[i - 1]!, B = p[i]!, f = Math.min(0.995, want / Math.max(1, greatCircleKm(A, B))), P = interpolateGreatCircle(A, B, f), Q = interpolateGreatCircle(A, B, f + 0.005); this.planePos.lat = P.lat; this.planePos.lon = P.lon;
    projectTo(P.lat, P.lon, 1.6, m, this.a); projectTo(Q.lat, Q.lon, 1.6, m, this.b); normalAt(P.lat, P.lon, m, this.n); this.plane.position.copy(this.a); this.plane.up.copy(this.n).applyQuaternion(this.ctx.world.quaternion); this.ctx.world.localToWorld(this.b); this.plane.lookAt(this.b); this.plane.scale.setScalar(Math.max(0.5, camDist * 0.017));
  }
  onMorph(m: number): void { this.ruler.project(m); this.route.project(m); }
  dispose(): void { this.ruler.dispose(); this.route.dispose(); this.plane.geometry.dispose(); (this.plane.material as Material).dispose(); }
}
const EMPTY: readonly LatLon[] = [];
