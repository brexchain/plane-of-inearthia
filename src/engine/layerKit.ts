/** Shared helpers of the live-layer modules: GPU-morphed ribbons and dots, DOM labels, screen-space picking. */
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, ShaderMaterial, Vector3, type Raycaster, type Texture } from 'three';
import type { EngineContext, LatLon, Selection, SharedUniforms } from '../types/earth';
import { STARTER_PLACES } from '../data/places';
import { DISK_R, GLOBE_R, PROJECTION_GLSL, greatCircleKm, interpolateGreatCircle } from './projection.ts';
import { TERRAIN_HEIGHT_GLSL } from './riverFlow.ts';
import { terrainHeightUnits } from './flightRadarData.ts';

/** Densify waypoints along great circles so that they follow the surface. */
export function densify(points: LatLon[], stepKm = 150): LatLon[] {
  const out: LatLon[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!, b = points[i]!, n = Math.max(1, Math.ceil(greatCircleKm(a, b) / stepKm));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push(interpolateGreatCircle(a, b, k / n));
  }
  return out;
}
/** Smooth waypoints with one Catmull-Rom pass on the unit sphere. */
export function smoothPath(points: LatLon[], per = 6): LatLon[] {
  const v = points.map((p) => { const a = (p.lat * Math.PI) / 180, o = (p.lon * Math.PI) / 180; return [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)] as const; });
  const out: LatLon[] = [];
  for (let i = 0; i < v.length - 1; i++) {
    const p0 = v[Math.max(0, i - 1)]!, p1 = v[i]!, p2 = v[i + 1]!, p3 = v[Math.min(v.length - 1, i + 2)]!;
    for (let k = 0; k < per; k++) {
      const t = k / per, q = [0, 1, 2].map((j) => 0.5 * (2 * p1[j]! + (p2[j]! - p0[j]!) * t + (2 * p0[j]! - 5 * p1[j]! + 4 * p2[j]! - p3[j]!) * t * t + (3 * p1[j]! - p0[j]! - 3 * p2[j]! + p3[j]!) * t * t * t));
      out.push({ lat: (Math.atan2(q[2]!, Math.hypot(q[0]!, q[1]!)) * 180) / Math.PI, lon: (Math.atan2(q[1]!, q[0]!) * 180) / Math.PI });
    }
  }
  out.push(points[points.length - 1]!);
  return out;
}
export const pathLengthKm = (p: LatLon[]): number => { let s = 0; for (let i = 1; i < p.length; i++) s += greatCircleKm(p[i - 1]!, p[i]!); return s; };

export interface RibbonPath { points: LatLon[]; /** base altitude, units */ alt: number; /** extra altitude at mid-path */ arc?: number; color: [number, number, number]; phase?: number }
export interface Ribbons { mesh: Mesh; material: ShaderMaterial; /** rewrite path i in place (same point count) */ rewrite(i: number, points: LatLon[]): void; dispose(): void }
export interface RibbonStyle { widthPx?: number; opacity?: number; /** pulses along each path */ pulses?: number; /** path lengths per second */ pulseSpeed?: number; pulseLen?: number; dash?: number; dynamic?: boolean; /** optional relief texture to drape ribbons above terrain/seabed */ relief?: Texture }

/** Screen-space-wide lines, morphed on the GPU. One draw call for all paths. */
export function createRibbons(paths: RibbonPath[], shared: SharedUniforms, style: RibbonStyle = {}): Ribbons {
  let segs = 0; for (const p of paths) segs += p.points.length - 1;
  const A = new Float32Array(segs * 12), B = new Float32Array(segs * 12), M = new Float32Array(segs * 16), C = new Float32Array(segs * 12), idx = new Uint32Array(segs * 6);
  const starts: number[] = []; let s = 0;
  const fill = (pi: number, points: LatLon[]): void => {
    const p = paths[pi]!, n = points.length - 1; let q = starts[pi]!;
    for (let i = 0; i < n; i++, q++) {
      const a = points[i]!, b = points[i + 1]!, ta = i / n, tb = (i + 1) / n, arc = p.arc ?? 0;
      const ha = p.alt + arc * 4 * ta * (1 - ta), hb = p.alt + arc * 4 * tb * (1 - tb);
      for (let k = 0; k < 4; k++) {
        const o = (q * 4 + k) * 3, m = (q * 4 + k) * 4, end = k >> 1;
        A[o] = a.lat; A[o + 1] = a.lon; A[o + 2] = ha; B[o] = b.lat; B[o + 1] = b.lon; B[o + 2] = hb;
        M[m] = end; M[m + 1] = k & 1 ? 1 : -1; M[m + 2] = end ? tb : ta; M[m + 3] = p.phase ?? 0;
        C[o] = p.color[0]; C[o + 1] = p.color[1]; C[o + 2] = p.color[2];
      }
    }
  };
  paths.forEach((p, i) => { starts.push(s); s += p.points.length - 1; fill(i, p.points); });
  for (let i = 0; i < segs; i++) { const v = i * 4, o = i * 6; idx[o] = v; idx[o + 1] = v + 1; idx[o + 2] = v + 2; idx[o + 3] = v + 2; idx[o + 4] = v + 1; idx[o + 5] = v + 3; }
  const geo = new BufferGeometry(), aA = new BufferAttribute(A, 3), aB = new BufferAttribute(B, 3);
  if (style.dynamic) { aA.setUsage(DynamicDrawUsage); aB.setUsage(DynamicDrawUsage); }
  geo.setAttribute('pa', aA); geo.setAttribute('pb', aB); geo.setAttribute('meta', new BufferAttribute(M, 4)); geo.setAttribute('col', new BufferAttribute(C, 3)); geo.setIndex(new BufferAttribute(idx, 1));
  const hasRelief = !!style.relief;
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { ...shared, uRes: { value: [1280, 800] }, uW: { value: style.widthPx ?? 2 }, uOp: { value: style.opacity ?? 0.7 }, uPulse: { value: [style.pulses ?? 0, style.pulseSpeed ?? 0.1, style.pulseLen ?? 0.15] }, uDash: { value: style.dash ?? 0 }, uLift: { value: 0 }, uUnder: { value: 0 }, uHasRelief: { value: hasRelief ? 1 : 0 }, ...(hasRelief ? { uRelief: { value: style.relief } } : {}) },
    vertexShader: `attribute vec3 pa, pb; attribute vec4 meta; attribute vec3 col; uniform float uMorph, uW, uLift, uUnder, uReliefExag, uDrain, uHasRelief; uniform vec2 uRes; varying vec3 vC; varying vec2 vT; varying float vS;
      ${PROJECTION_GLSL}
      ${hasRelief ? `uniform sampler2D uRelief; ${TERRAIN_HEIGHT_GLSL}` : ''}
      float hh(vec2 ll, float a){
        if (uUnder > .5) return -1.25;
        ${hasRelief ? 'if (uHasRelief > .5) return overlayTerrainU(ll, uRelief, uReliefExag, uDrain) + a + uLift;' : ''}
        return a + uLift;
      }
      void main(){ mat4 mvp = projectionMatrix*modelViewMatrix;
        vec4 a = mvp*vec4(earthProject(pa.xy, hh(pa.xy, pa.z), uMorph),1.), b = mvp*vec4(earthProject(pb.xy, hh(pb.xy, pb.z), uMorph),1.);
        vec4 p = meta.x < .5 ? a : b; vC = col; vT = meta.zw; vS = meta.y;
        if (a.w < .02 || b.w < .02) { gl_Position = vec4(2.,2.,2.,1.); return; }
        vec2 d = (b.xy/b.w - a.xy/a.w)*uRes; d = length(d) < 1e-4 ? vec2(1.,0.) : normalize(d);
        p.xy += vec2(-d.y, d.x)*meta.y*uW/uRes*p.w; gl_Position = p; }`,
    fragmentShader: `uniform float uTime, uOp, uDash; uniform vec3 uPulse; varying vec3 vC; varying vec2 vT; varying float vS;
      void main(){ float a = uOp; vec3 c = vC;
        if (uDash > 0. && fract(vT.x*uDash) > .55) discard;
        if (uPulse.x > 0.) { float f = fract(vT.x*uPulse.x - uTime*uPulse.y*uPulse.x + vT.y); float g = smoothstep(1.-uPulse.z*uPulse.x, 1., f); c = mix(c, vec3(1.), g*.6); a = mix(a*.55, 1., g); }
        gl_FragColor = vec4(c, a*(1.-smoothstep(.55,1.,abs(vS))));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(geo, material); mesh.frustumCulled = false; mesh.renderOrder = 4;
  mesh.onBeforeRender = (r) => { const u = material.uniforms['uRes']!.value as number[], el = r.domElement; u[0] = el.clientWidth || 1; u[1] = el.clientHeight || 1; };
  return { mesh, material, rewrite(i, points) { fill(i, points); aA.needsUpdate = true; aB.needsUpdate = true; }, dispose() { geo.dispose(); material.dispose(); } };
}

export interface LayerLabel { id: string; lat: number; lon: number; alt: number; text: string; /** extra tailwind classes */ className?: string; /** vertical pixel offset */ dy?: number; priority?: number }
interface Live { d: LayerLabel; el: HTMLButtonElement; w: number; sx: number; sy: number; on: boolean; shown: boolean }
const N = new Vector3(), P = new Vector3(), Q = new Vector3(), CENTER_LK = new Vector3();

/** DOM label group: created once, moved by transform, decluttered by priority, hidden behind the globe. */
export class LabelSet {
  /** all live groups, so that labels of different layers do not cover each other */
  private static readonly groups: LabelSet[] = [];
  private readonly items: Live[] = []; private clock = 1; private anyShown = false;
  readonly kind: string; private readonly root: HTMLElement; private readonly onClick: (d: LayerLabel) => void;
  constructor(ctx: EngineContext, kind: string, data: LayerLabel[], onClick: (d: LayerLabel) => void) {
    this.kind = kind; this.root = ctx.labels; this.onClick = onClick; this.add(data); LabelSet.groups.push(this);
  }
  add(data: LayerLabel[]): void {
    for (const d of data) {
      const el = document.createElement('button'); el.type = 'button'; el.dataset['testid'] = `label-${this.kind}-${d.id}`;
      el.className = `absolute left-0 top-0 pointer-events-auto whitespace-nowrap rounded-md border border-white/15 bg-slate-950/75 px-1.5 py-1 text-[11px] leading-none text-slate-100 hover:border-sky-300 ${d.className ?? ''}`;
      el.style.cssText = 'display:none;will-change:transform'; el.textContent = d.text; el.addEventListener('click', (e) => { e.stopPropagation(); this.onClick(d); });
      this.root.append(el); this.items.push({ d, el, w: d.text.length * 6.2 + 14, sx: 0, sy: 0, on: false, shown: false });
    }
    this.items.sort((a, b) => (b.d.priority ?? 0) - (a.d.priority ?? 0));
  }
  setText(id: string, text: string): void { for (const i of this.items) if (i.d.id === id && i.d.text !== text) { i.d.text = text; i.el.textContent = text; i.w = text.length * 6.2 + 14; } }
  move(id: string, lat: number, lon: number, alt: number): void { for (const i of this.items) if (i.d.id === id) { i.d.lat = lat; i.d.lon = lon; i.d.alt = alt; return; } }
  hideAll(): void { if (!this.anyShown) return; for (const i of this.items) if (i.shown) { i.el.style.display = 'none'; i.shown = false; } this.anyShown = false; this.clock = 1; }
  /** under: labels sit on the seabed side and face down */
  update(dt: number, ctx: EngineContext, under = false): void {
    if (ctx.mode() !== 'explore' || ctx.settings().viewMode === 'eye') { this.hideAll(); return; }
    const w = ctx.labels.clientWidth, h = ctx.labels.clientHeight; this.clock += dt; const decide = this.clock > 0.25; if (decide) { this.clock = 0; if (!under) reserveCities(ctx, w, h); }
    this.anyShown = true;
    for (let k = 0; k < this.items.length; k++) {
      const i = this.items[k]!, vis = toScreen(ctx, i.d.lat, i.d.lon, under ? -1.4 : i.d.alt, under, w, h);
      i.sx = P.x - i.w / 2; i.sy = P.y + (i.d.dy ?? -26);
      if (decide) {
        i.on = vis; // greedy declutter, sorted by priority
        if (vis && !under && ctx.settings().showCities && onCity(i)) i.on = false;
        for (let g = 0; i.on && g < LabelSet.groups.length; g++) {
          const o = LabelSet.groups[g]!; if (o === this) { if (hits(this.items, i, k)) i.on = false; break; } // earlier groups win
          if (o.anyShown && hits(o.items, i, o.items.length)) i.on = false;
        }
      }
      const show = i.on && vis; if (show !== i.shown) { i.el.style.display = show ? '' : 'none'; i.shown = show; }
      if (show) i.el.style.transform = `translate3d(${Math.round(i.sx)}px,${Math.round(i.sy)}px,0)`;
    }
  }
  dispose(): void { for (const i of this.items) i.el.remove(); this.items.length = 0; const g = LabelSet.groups.indexOf(this); if (g >= 0) LabelSet.groups.splice(g, 1); }
}
const cityX = new Float32Array(STARTER_PLACES.length), cityY = new Float32Array(STARTER_PLACES.length);
/** Keep the space just below the starter cities free for their own name labels. */
function reserveCities(ctx: EngineContext, w: number, h: number): void { for (let k = 0; k < STARTER_PLACES.length; k++) { const c = STARTER_PLACES[k]!, on = toScreen(ctx, c.lat, c.lon, 0.3, false, w, h); cityX[k] = on ? P.x : -1e4; cityY[k] = P.y + 6; } }
function onCity(i: Live): boolean { for (let k = 0; k < cityX.length; k++) { const half = STARTER_PLACES[k]!.name.length * 3.6 + 22; if (Math.abs(cityY[k]! - i.sy) < 22 && cityX[k]! - half < i.sx + i.w && i.sx < cityX[k]! + half) return true; } return false; }
function hits(list: Live[], i: Live, n: number): boolean { for (let j = 0; j < n; j++) { const o = list[j]!; if (o.on && Math.abs(o.sy - i.sy) < 23 && o.sx < i.sx + i.w && i.sx < o.sx + o.w) return true; } return false; }
/** Writes pixels into the module vector P; false when off-screen or facing away. */
function toScreen(ctx: EngineContext, lat: number, lon: number, alt: number, under: boolean, w: number, h: number): boolean {
  const s = ctx.settings();
  const baseAlt = under ? alt : alt < 1.5 ? terrainHeightUnits(ctx.elevation(lat, lon), s.drainWater, s.flightExag) + alt : alt;
  ctx.project(lat, lon, baseAlt, P); ctx.project(lat, lon, baseAlt + 1, N).sub(P);
  ctx.world.localToWorld(P); N.transformDirection(ctx.world.matrixWorld); Q.copy(ctx.camera.position).sub(P);
  const facing = N.dot(Q) * (under ? -1 : 1) > 0;
  if (!facing) return false;
  const m = ctx.morph();
  if (m > 0.05 && !under) {
    CENTER_LK.set(0, -GLOBE_R / m + GLOBE_R * m, 0).applyMatrix4(ctx.world.matrixWorld);
    const dCamSq = ctx.camera.position.distanceToSquared(CENTER_LK);
    const rGlobe = (GLOBE_R / m) * 0.996;
    if (dCamSq > rGlobe * rGlobe) {
      const maxDistSq = dCamSq - rGlobe * rGlobe + 6.0;
      if (P.distanceToSquared(ctx.camera.position) > maxDistSq) return false;
    }
  } else if (!under) {
    if (Math.hypot(P.x, P.z) > DISK_R + 1.2) return false;
  }
  P.project(ctx.camera);
  const ok = P.z < 1 && Math.abs(P.x) < 1 && Math.abs(P.y) < 1; P.set((P.x * 0.5 + 0.5) * w, (-P.y * 0.5 + 0.5) * h, 0); return ok;
}
/** Nearest dataset point to the ray within an angular tolerance; use from EngineModule.pick. */
export function pickNearest(ray: Raycaster, ctx: EngineContext, kind: Selection['kind'], items: { id: string; label: string; lat: number; lon: number; alt: number }[], tolerance = 0.018, under = false): (Selection & { distance: number }) | null {
  let best: (Selection & { distance: number }) | null = null, bd = tolerance;
  for (const i of items) {
    ctx.project(i.lat, i.lon, i.alt, P); ctx.project(i.lat, i.lon, i.alt + 1, N).sub(P); ctx.world.localToWorld(P); N.transformDirection(ctx.world.matrixWorld);
    Q.copy(P).sub(ray.ray.origin); if (N.dot(Q) * (under ? -1 : 1) > 0) continue;
    const dist = Q.length(), ang = ray.ray.distanceToPoint(P) / dist; if (ang < bd) { bd = ang; best = { kind, id: i.id, label: i.label, lat: i.lat, lon: i.lon, distance: dist }; }
  }
  return best;
}
export interface Dots { mesh: Mesh; material: ShaderMaterial; set(i: number, lat: number, lon: number, alt: number): void; dispose(): void }
/** Camera-facing glowing discs/rings with constant pixel size. */
export function createDots(items: { lat: number; lon: number; alt: number; color: [number, number, number]; px: number }[], shared: SharedUniforms, ring = false, relief?: Texture): Dots {
  const n = items.length, L = new Float32Array(n * 12), Cn = new Float32Array(n * 12), C = new Float32Array(n * 12), I = new Uint32Array(n * 6);
  const set = (i: number, lat: number, lon: number, alt: number): void => { for (let k = 0; k < 4; k++) { const o = (i * 4 + k) * 3; L[o] = lat; L[o + 1] = lon; L[o + 2] = alt; } };
  items.forEach((it, i) => { set(i, it.lat, it.lon, it.alt); for (let k = 0; k < 4; k++) { const o = (i * 4 + k) * 3; Cn[o] = k & 1 ? 1 : -1; Cn[o + 1] = k >> 1 ? 1 : -1; Cn[o + 2] = it.px; C.set(it.color, o); } const v = i * 4; I.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6); });
  const geo = new BufferGeometry(), la = new BufferAttribute(L, 3); la.setUsage(DynamicDrawUsage);
  geo.setAttribute('pa', la); geo.setAttribute('corner', new BufferAttribute(Cn, 3)); geo.setAttribute('col', new BufferAttribute(C, 3)); geo.setIndex(new BufferAttribute(I, 1));
  const hasRelief = !!relief;
  const material = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { ...shared, uRes: { value: [1280, 800] }, uRing: { value: ring ? 1 : 0 }, ...(hasRelief ? { uRelief: { value: relief } } : {}) },
    vertexShader: `attribute vec3 pa, corner, col; uniform float uMorph, uReliefExag, uDrain; uniform vec2 uRes; varying vec2 vQ; varying vec3 vC; varying float vL;
      ${PROJECTION_GLSL}
      ${hasRelief ? `uniform sampler2D uRelief; ${TERRAIN_HEIGHT_GLSL}` : ''}
      void main(){
        float h = pa.z;
        ${hasRelief ? 'if (pa.z >= 0.0) h = overlayTerrainU(pa.xy, uRelief, uReliefExag, uDrain) + pa.z;' : ''}
        vec4 p = projectionMatrix*modelViewMatrix*vec4(earthProject(pa.xy, h, uMorph),1.); vQ = corner.xy; vC = col; vL = pa.y; p.xy += corner.xy*corner.z*2./uRes*p.w; gl_Position = p; }`,
    fragmentShader: `uniform float uTime, uRing; varying vec2 vQ; varying vec3 vC; varying float vL;
      void main(){ float r = length(vQ); float core = 1.-smoothstep(.28,.4,r); float a = core + (1.-smoothstep(.3,1.,r))*.35;
        if (uRing > .5) { float k = fract(uTime*.5 + vL*.37); a = core + (1.-smoothstep(.05,.16,abs(r-k)))*(1.-k); }
        if (a < .01) discard; gl_FragColor = vec4(mix(vC, vec3(1.), core*.5), min(a,1.));
        #include <colorspace_fragment>
      }` });
  const mesh = new Mesh(geo, material); mesh.frustumCulled = false; mesh.renderOrder = 5;
  mesh.onBeforeRender = (r) => { const u = material.uniforms['uRes']!.value as number[], el = r.domElement; u[0] = el.clientWidth || 1; u[1] = el.clientHeight || 1; };
  return { mesh, material, set(i, a, o, h) { set(i, a, o, h); la.needsUpdate = true; }, dispose() { geo.dispose(); material.dispose(); } };
}
