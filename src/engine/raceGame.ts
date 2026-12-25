/** Race simulator module: scene objects, cameras and snapshots around the pure RaceSim / RacePath. */
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CircleGeometry, Color, ConeGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, OctahedronGeometry, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3, type PerspectiveCamera } from 'three';
import { getSubRoute, getTrack, type RaceSubRoute, type RaceTrack } from '../data/raceTracks';
import { RACE_CAMERAS, type ControlInput, type EclipsePhase, type EngineContext, type IRaceSim, type RaceCamera, type RaceSnapshot, type RaceStart, type SimulatorModule } from '../types/earth';
import { RAD, clamp, unproject } from './projection';
import { NOMINAL_S, RacePath, surfaceAlt } from './racePath';
import { getBestMs, saveIfBest } from './raceRecords';
import { RaceSim, WALL, hash } from './raceSim';
import { createRaceVehicle } from './raceVehicles';

/** ribbon half width and vehicle length as fractions of path.scale (world units per nominal second) */
const HALF = 0.46, FACT_S = 6;
const ECLIPSE: [number, EclipsePhase][] = [[0.3, 'C1'], [0.42, 'BEADS'], [0.5, 'C2'], [0.64, 'MAX'], [0.82, 'C3'], [1.01, 'C4']];
/** vehicle length; wide machines are drawn smaller so six fit side by side */
const SIZES: Partial<Record<RaceTrack['vehicle'], number>> = { iss: 0.11, sunship: 0.11, cessna: 0.13, airliner: 0.15, jet: 0.17, yacht: 0.15 };
const FLYING: Partial<Record<RaceTrack['vehicle'], number>> = { airliner: 0.35, sunship: 0.35, jet: 0.4, cessna: 0.25, iss: 0 };

const RIBBON_VS = `attribute float side; attribute float dist; varying float vS; varying float vD; void main(){ vS=side; vD=dist; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const RIBBON_FS = `uniform vec3 uColor; uniform float uScale,uTime,uFar; varying float vS; varying float vD;
void main(){ float d=vD/uScale, a=abs(vS), w=fwidth(vS), edge=smoothstep(.93-w,.95,a)*(1.-smoothstep(.985,1.+w,a));
  float fw=fwidth(d); float lines=1.-smoothstep(.0,.04+fw,abs(fract(d*.5)-.5)*2.); lines*=1.-smoothstep(.2,.8,fw);
  float dash=(1.-smoothstep(.015,.02+w,a))*step(.5,fract(d*2.))*(1.-smoothstep(.2,.7,fw));
  float chev=smoothstep(.86,.9,fract(d*.5+a*.18-uTime*.7))*(1.-smoothstep(.2,.8,fw))*step(a,.93);
  vec3 c=mix(vec3(.03,.05,.1),uColor,clamp(edge+lines*.35+chev*.25,0.,1.)); c=mix(c,vec3(1.),dash*.8);
  gl_FragColor=vec4(c,clamp(.36+edge*.6+dash*.5+chev*.2,0.,.97)*uFar);
  #include <colorspace_fragment>
}`;

class RaceGame implements SimulatorModule<RaceStart, RaceSnapshot>, IRaceSim {
  readonly id = 'raceGame';
  active = false;
  private startCfg: RaceStart | null = null; private track: RaceTrack = getTrack('tropics-bus'); private sub: RaceSubRoute = this.track.subRoutes[0]!;
  private path: RacePath | null = null; private sim: RaceSim | null = null; private group: Group | null = null;
  private ribbon: Mesh<BufferGeometry, ShaderMaterial> | null = null; private wall: Mesh<BufferGeometry, ShaderMaterial> | null = null;
  private gates: InstancedMesh | null = null; private pads: InstancedMesh | null = null; private orbs: InstancedMesh | null = null; private hazards: InstancedMesh | null = null; private umbra: Mesh | null = null; private marker: Mesh | null = null; private backdrop: Mesh | null = null; private readonly camUpWorld = new Vector3(0, 1, 0);
  private vehicles: Mesh[] = []; private label: HTMLDivElement | null = null; private labelText = '';
  private ctx: EngineContext | null = null; private morph = 0; private itemsVersion = -1; private draped = false; private drapeTimer = 0;
  private camera: RaceCamera = 'chase15m'; private zoom = 1; private yaw = 0; private pitch = 0; private gyro: { steer: number; pitch: number } | null = null; private key: ControlInput = { steer: 0, pitch: 0, throttle: 0, boost: false };
  private best: number | null = null; private isRecord = false; private saved = false; private factTimer = 0; private factIndex = -1; private camX = 0; private spotP = -1; private cut = true;
  private readonly p = new Vector3(); private readonly u = new Vector3(); private readonly t = new Vector3(); private readonly r = new Vector3(); private readonly q1 = new Vector3(); private readonly q2 = new Vector3(); private readonly eye = new Vector3(); private readonly aim = new Vector3(); private readonly camUp = new Vector3();
  private readonly m = new Matrix4(); private readonly m2 = new Matrix4(); private readonly quat = new Quaternion(); private readonly sc = new Vector3();

  init(ctx: EngineContext): void { this.ctx = ctx; }

  start(s: RaceStart, ctx: EngineContext): void {
    this.clear(); this.ctx = ctx; this.track = getTrack(s.trackId); this.sub = getSubRoute(this.track, s.subRouteId); this.startCfg = { trackId: this.track.id, subRouteId: this.sub.id, difficulty: s.difficulty };
    this.path = new RacePath(this.sub, !!this.track.underside); this.morph = ctx.morph(); this.draped = false;
    this.group = new Group(); this.group.name = 'race'; ctx.world.add(this.group);
    this.drape(ctx); this.buildSim(); this.buildMeshes(); this.layout();
    this.active = true; this.cut = true; this.zoom = 1; this.yaw = this.pitch = 0; this.key = { steer: 0, pitch: 0, throttle: 0, boost: false };
  }
  stop(): void { this.active = false; this.gyro = null; this.clear(); }
  restart(): void { if (!this.path) return; this.buildSim(); this.itemsVersion = -1; this.cut = true; this.resetLook(); this.ctx?.requestSnapshot(); }

  private buildSim(): void {
    const c = this.startCfg!, path = this.path!;
    this.sim = new RaceSim({ seed: hash(`${c.trackId}/${c.subRouteId}`), difficulty: c.difficulty, checkpoints: this.checkpointPs(), playerColor: this.track.color, curveAt: (p) => path.curve[Math.floor(path.indexOfProgress(p))] ?? 0 });
    this.best = getBestMs(c.trackId, c.subRouteId, c.difficulty); this.isRecord = this.saved = false; this.factTimer = FACT_S; this.factIndex = 0; this.camX = 0; this.spotP = -1;
  }
  /** Waypoints after the start; the last one is the finish */
  private checkpointPs(): number[] {
    const path = this.path!, out: number[] = []; if (path.length <= 1e-6 || path.cum[path.n - 1] === 0) path.reproject(this.morph);
    for (let l = 0; l < path.laps; l++) for (let i = 1; i < path.wpIndex.length; i++) out.push(l === path.laps - 1 && i === path.wpIndex.length - 1 ? 1 : (l + path.fracAt(path.wpIndex[i]!)) / path.laps);
    return out;
  }
  /** n-th checkpoint (0 = start) → its waypoint */
  private wp(i: number): RaceSubRoute['waypoints'][number] { const w = this.sub.waypoints, per = this.path!.wpIndex.length - 1; return i === 0 ? w[0]! : w[(((i - 1) % per) + 1) % w.length]!; }

  private buildMeshes(): void {
    const g = this.group!, path = this.path!, n = path.n, col = new Color(this.track.color);
    const strip = (): BufferGeometry => {
      const b = new BufferGeometry(), idx = new Uint16Array((n - 1) * 6), side = new Float32Array(n * 2); for (let i = 0; i < n; i++) { side[i * 2] = -1; side[i * 2 + 1] = 1; }
      for (let i = 0, k = 0; i < n - 1; i++) { const a = i * 2; idx[k++] = a; idx[k++] = a + 1; idx[k++] = a + 2; idx[k++] = a + 1; idx[k++] = a + 3; idx[k++] = a + 2; }
      b.setAttribute('position', new BufferAttribute(new Float32Array(n * 6), 3).setUsage(DynamicDrawUsage)); b.setAttribute('side', new BufferAttribute(side, 1)); b.setAttribute('dist', new BufferAttribute(new Float32Array(n * 2), 1).setUsage(DynamicDrawUsage)); b.setIndex(new BufferAttribute(idx, 1)); return b;
    };
    const mat = new ShaderMaterial({ vertexShader: RIBBON_VS, fragmentShader: RIBBON_FS, transparent: true, side: DoubleSide, depthWrite: false, uniforms: { uColor: { value: col }, uScale: { value: 1 }, uTime: { value: 0 }, uFar: { value: 1 } } });
    this.ribbon = new Mesh(strip(), mat); this.ribbon.renderOrder = 5;
    const wm = new ShaderMaterial({ vertexShader: RIBBON_VS, transparent: true, side: DoubleSide, depthWrite: false, blending: AdditiveBlending, uniforms: { uColor: { value: col } }, fragmentShader: `uniform vec3 uColor; varying float vS; varying float vD; void main(){ float h=vS*.5+.5; gl_FragColor=vec4(uColor,(1.-h)*.34+smoothstep(.9,1.,h)*.35); }` });
    // both walls in one geometry: left strip then right strip
    const wg = new BufferGeometry(), nv = n * 4, wi = new Uint16Array((n - 1) * 12), ws = new Float32Array(nv);
    for (let i = 0; i < nv; i++) ws[i] = i % 2 ? 1 : -1;
    for (let s = 0, k = 0; s < 2; s++) for (let i = 0; i < n - 1; i++) { const a = (s * n + i) * 2; wi[k++] = a; wi[k++] = a + 1; wi[k++] = a + 2; wi[k++] = a + 1; wi[k++] = a + 3; wi[k++] = a + 2; }
    wg.setAttribute('position', new BufferAttribute(new Float32Array(nv * 3), 3).setUsage(DynamicDrawUsage)); wg.setAttribute('side', new BufferAttribute(ws, 1)); wg.setAttribute('dist', new BufferAttribute(new Float32Array(nv), 1)); wg.setIndex(new BufferAttribute(wi, 1));
    this.wall = new Mesh(wg, wm); this.wall.renderOrder = 6; this.ribbon.frustumCulled = this.wall.frustumCulled = false; g.add(this.ribbon, this.wall);
    const items = this.sim!.items, cnt = (k: string): number => Math.max(1, items.filter((x) => x.kind === k).length);
    const basic = (c: string, o = 1): MeshBasicMaterial => new MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: DoubleSide });
    const plane = new PlaneGeometry(1, 1); plane.rotateX(-Math.PI / 2);
    this.pads = new InstancedMesh(plane, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uTime: mat.uniforms['uTime']! }, vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`, fragmentShader: `uniform float uTime; varying vec2 v; void main(){ float c=step(.45,fract(v.y*3.-abs(v.x-.5)*1.6-uTime*2.)); gl_FragColor=vec4(.25,1.,.75,.25+c*.7); }` }), cnt('pad'));
    this.orbs = new InstancedMesh(new OctahedronGeometry(0.5, 0), basic('#fde047'), cnt('orb')); this.hazards = new InstancedMesh(new OctahedronGeometry(0.5, 1), basic('#ef4444', 0.75), cnt('hazard'));
    this.gates = new InstancedMesh(new TorusGeometry(1, 0.035, 8, 28, Math.PI), basic('#ffffff', 0.9), Math.max(1, this.sim!.checkpoints.length));
    for (const im of [this.pads, this.orbs, this.hazards, this.gates]) { im.frustumCulled = false; im.renderOrder = 7; g.add(im); }
    if (this.track.id === 'eclipse-chase') { const c = new CircleGeometry(1, 40); c.rotateX(-Math.PI / 2); this.umbra = new Mesh(c, basic('#020208', 0.62)); this.umbra.renderOrder = 4; (this.umbra.material as MeshBasicMaterial).depthWrite = false; this.umbra.matrixAutoUpdate = false; this.umbra.frustumCulled = false; g.add(this.umbra); }
    if (this.track.underside) {
      // deep-water backdrop instead of the daytime sky
      const b = new Mesh(new SphereGeometry(300, 24, 16), new ShaderMaterial({ side: BackSide, transparent: true, depthWrite: false, uniforms: { uUp: { value: this.camUpWorld } }, vertexShader: `varying vec3 v; void main(){ v=mat3(modelMatrix)*position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `varying vec3 v; uniform vec3 uUp; void main(){ float h=dot(normalize(v),uUp)*.5+.5; gl_FragColor=vec4(mix(vec3(.03,.2,.26),vec3(.004,.012,.045),smoothstep(.25,.75,h)),1.);\n#include <colorspace_fragment>\n}` }));
      b.renderOrder = -10; b.frustumCulled = false; this.backdrop = b; g.add(b);
    }
    const cone = new ConeGeometry(0.5, 1, 4); cone.rotateX(Math.PI); this.marker = new Mesh(cone, basic('#ffffff', 0.9)); this.marker.renderOrder = 9; this.marker.frustumCulled = false; this.marker.matrixAutoUpdate = false; g.add(this.marker);
    this.vehicles = this.sim!.racers.map((r) => { const v = createRaceVehicle(this.track.vehicle, r.color); v.renderOrder = 8; g.add(v); return v; });
    const el = document.createElement('div'); el.dataset['testid'] = 'race-gate-label'; el.style.cssText = 'position:absolute;left:0;top:0;padding:2px 8px;border-radius:999px;background:rgba(2,6,23,.78);border:1px solid rgba(255,255,255,.25);color:#fff;font:600 11px system-ui;white-space:nowrap;visibility:hidden'; this.ctx!.labels.append(el); this.label = el; this.labelText = '';
  }
  private drape(ctx: EngineContext): void {
    const path = this.path!; path.reproject(this.morph); const s = path.scale, fly = FLYING[this.track.vehicle] ?? 0;
    // ISS keeps its true 420 km (2.1 units); everyone else hugs the exaggerated relief
    path.drape(ctx.elevation, Math.max(0.03, s * 0.1), s * fly, this.track.vehicle === 'iss' ? 2.1 : null); path.reproject(this.morph);
    this.draped = ctx.elevation(27.9, 86.9) > 100;
  }
  /** Write all static geometry for the current morph */
  private layout(): void {
    const path = this.path!, n = path.n, hw = path.scale * HALF, rp = this.ribbon!.geometry.getAttribute('position') as BufferAttribute, rd = this.ribbon!.geometry.getAttribute('dist') as BufferAttribute, wp = this.wall!.geometry.getAttribute('position') as BufferAttribute;
    const A = rp.array as Float32Array, D = rd.array as Float32Array, W = wp.array as Float32Array, { pos, right, up } = path, wh = hw * 0.22;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const c = pos[i * 3 + k]!, o = right[i * 3 + k]! * hw, h = up[i * 3 + k]! * wh; A[i * 6 + k] = c - o; A[i * 6 + 3 + k] = c + o; D[i * 2] = D[i * 2 + 1] = path.cum[i]!;
      W[i * 6 + k] = c - o * WALL * 1.08; W[i * 6 + 3 + k] = c - o * WALL * 1.08 + h; W[(n + i) * 6 + k] = c + o * WALL * 1.08; W[(n + i) * 6 + 3 + k] = c + o * WALL * 1.08 + h;
    }
    rp.needsUpdate = rd.needsUpdate = wp.needsUpdate = true; this.ribbon!.material.uniforms['uScale']!.value = path.scale; this.itemsVersion = -1;
  }
  /** Frame at progress p, lateral x (half-widths), lift (scale units) */
  private frame(p: number, x: number, lift: number): void {
    const path = this.path!, i = path.indexOfProgress(p); path.vec(path.tan, i, this.t).normalize(); path.vec(path.up, i, this.u).normalize(); this.r.crossVectors(this.t, this.u).normalize();
    path.vec(path.pos, i, this.p).addScaledVector(this.r, x * HALF * path.scale).addScaledVector(this.u, lift * path.scale);
  }
  private compose(sx: number, sy: number, sz: number): Matrix4 { return this.m.makeBasis(this.r, this.u, this.q1.copy(this.t).negate()).scale(this.sc.set(sx, sy, sz)).setPosition(this.p); }
  private refreshItems(): void {
    const s = this.sim!, k = this.path!.scale; let a = 0, b = 0, c = 0;
    for (const it of s.items) {
      const gone = it.taken ? 0 : 1; this.frame(it.p, it.x, it.kind === 'pad' ? 0.012 : it.kind === 'orb' ? 0.09 : 0.06);
      if (it.kind === 'pad') this.pads!.setMatrixAt(a++, this.compose(k * 0.2, k, k * 0.3)); else if (it.kind === 'orb') this.orbs!.setMatrixAt(b++, this.compose(k * 0.1 * gone, k * 0.14 * gone, k * 0.1 * gone)); else this.hazards!.setMatrixAt(c++, this.compose(k * 0.16, k * 0.14, k * 0.16));
    }
    this.pads!.count = a; this.orbs!.count = b; this.hazards!.count = c;
    for (let i = 0; i < s.checkpoints.length; i++) { this.frame(s.checkpoints[i]!, 0, 0); const h = k * HALF * 1.32, passed = i < s.checkpoint; this.gates!.setMatrixAt(i, this.compose(passed ? 0 : h, passed ? 0 : h * 0.9, h)); }
    this.pads!.instanceMatrix.needsUpdate = this.orbs!.instanceMatrix.needsUpdate = this.hazards!.instanceMatrix.needsUpdate = this.gates!.instanceMatrix.needsUpdate = true; this.itemsVersion = s.itemsVersion;
  }

  onMorph(morph: number): void {
    if (!this.active || !this.path || !this.sim) return; const path = this.path, sim = this.sim; this.morph = morph;
    // keep geography: progress → sample index under the old projection, back under the new one
    const old = path.cum.slice(), oldL = path.length, laps = path.laps; path.reproject(morph);
    const idx = (p: number): number => { const f = (p * laps - Math.floor(p * laps)) * oldL; let lo = 0, hi = path.n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (old[m]! <= f) lo = m; else hi = m; } return lo + (f - old[lo]!) / Math.max(1e-9, old[hi]! - old[lo]!); };
    sim.remap((p) => (p <= 0 || p >= 1 ? p : (Math.floor(p * laps) + path.fracAt(idx(p))) / laps), this.checkpointPs()); this.layout();
  }

  update(dt: number, ctx: EngineContext): void {
    const sim = this.sim, path = this.path; if (!this.active || !sim || !path) return;
    if (!this.draped && (this.drapeTimer -= dt) <= 0) { this.drapeTimer = 0.5; if (ctx.elevation(27.9, 86.9) > 100) { this.drape(ctx); sim.remap((p) => p, this.checkpointPs()); this.layout(); } }
    const g = this.gyro; sim.steer = clamp(this.key.steer + (g ? g.steer : 0), -1, 1); sim.throttle = clamp(this.key.throttle + (g ? g.pitch * 0.5 : 0), -1, 1); sim.boostKey = this.key.boost;
    const cp = sim.checkpoint; let left = dt; while (left > 1e-6) { const h = Math.min(1 / 60, left); sim.step(h); left -= h; }
    if (sim.checkpoint !== cp) { this.factIndex = sim.checkpoint; this.factTimer = FACT_S; }
    if (sim.phase !== 'paused') this.factTimer = Math.max(0, this.factTimer - dt);
    if (sim.phase === 'finished' && !this.saved) { this.saved = true; const c = this.startCfg!; this.isRecord = saveIfBest(c.trackId, c.subRouteId, c.difficulty, sim.player.finishedMs); this.best = this.best === null || this.isRecord ? Math.round(sim.player.finishedMs) : this.best; ctx.requestSnapshot(); }
    if (this.itemsVersion !== sim.itemsVersion) this.refreshItems();
    const time = ctx.uniforms.uTime.value; this.ribbon!.material.uniforms['uTime']!.value = time;
    const k = path.scale * (SIZES[this.track.vehicle] ?? 0.17), fly = FLYING[this.track.vehicle] !== undefined || this.track.vehicle === 'submarine' || this.track.vehicle === 'pulse';
    for (let i = 0; i < this.vehicles.length; i++) {
      const r = sim.racers[i]!, v = this.vehicles[i]!; this.frame(r.p, r.x, fly ? 0.03 + Math.sin(time * 2 + i) * 0.006 : 0.002 + Math.abs(Math.sin(time * 14 + i)) * 0.002 * r.v);
      this.compose(k, k, k); this.m2.makeRotationFromQuaternion(this.quat.setFromAxisAngle(this.q2.set(0, 1, 0), -r.steer * 0.32)); v.matrix.copy(this.m).multiply(this.m2);
      this.m2.makeRotationFromQuaternion(this.quat.setFromAxisAngle(this.q2.set(0, 0, 1), -r.steer * (fly ? 0.6 : 0.1))); v.matrix.multiply(this.m2); v.visible = !(r.isPlayer && this.camera === 'cockpit');
    }
    if (this.marker) { const far = this.camera === 'moon', z = far ? 1.6 / this.zoom : path.scale * 0.022; this.frame(sim.player.p, sim.player.x, far ? 0 : 0.2 + Math.sin(time * 5) * 0.012); if (far) this.p.addScaledVector(this.u, z); this.marker.matrix.copy(this.compose(z, z * 1.5, z)); this.marker.visible = this.camera !== 'cockpit'; }
    if (this.umbra) { this.frame(clamp(0.985 * (sim.timeMs / 1000 / NOMINAL_S) + 0.004, 0, 1), 0, -0.03); this.umbra.matrix.copy(this.compose(path.scale * 1.7, 1, path.scale * 2.1)); }
  }

  updateCamera(dt: number, cam: PerspectiveCamera, ctx: EngineContext): void {
    const sim = this.sim, path = this.path; if (!sim || !path) return;
    const me = sim.player, S = path.scale, z = this.zoom, port = cam.aspect < 1 ? 1.25 : 1; this.camX += (me.x - this.camX) * (this.cut ? 1 : Math.min(1, dt * 5)); this.cut = false;
    const ahead = Math.min(1, me.p + 0.55 / NOMINAL_S), kick = 1 + Math.min(0.3, me.boost * 0.4) * 0.25; let near = S * 0.012, far = 500, fov = 55 * kick, orbit = true;
    this.frame(me.p, this.camX * 0.85, 0.06); this.aim.copy(this.p); this.camUp.copy(this.u); const { eye, aim, camUp } = this;
    switch (this.camera) {
      case 'chase15m': eye.copy(this.p).addScaledVector(this.t, -0.6 * S * port / z).addScaledVector(this.u, 0.24 * S * port / z); this.frame(ahead, this.camX * 0.5, 0.02); aim.lerp(this.p, 0.6); break;
      case 'high10km': eye.copy(this.p).addScaledVector(this.t, -1.5 * S * port / z).addScaledVector(this.u, 1.5 * S * port / z); this.frame(ahead, this.camX * 0.3, 0); aim.copy(this.p); break;
      case 'overhead': eye.copy(this.p).addScaledVector(this.u, 2.6 * S * port / z).addScaledVector(this.t, -0.02 * S); camUp.copy(this.t); this.frame(Math.min(1, me.p + 0.5 / NOMINAL_S), 0, 0); aim.lerp(this.p, 0.9); eye.addScaledVector(this.t, 0.45 * S); break;
      case 'moon': { eye.copy(this.p).addScaledVector(this.u, clamp(65 * port / z, 12, 220)).addScaledVector(this.t, -18 / z); camUp.copy(this.t); fov = 45; near = 0.5; far = 1500; break; }
      case 'spotter': {
        if (this.spotP < 0 || me.p > this.spotP + 1.5 / NOMINAL_S || me.p < this.spotP - 4 / NOMINAL_S) this.spotP = Math.min(1, me.p + 2.4 / NOMINAL_S);
        const side = Math.floor(this.spotP * 1000) % 2 ? 1 : -1; this.frame(this.spotP, side * 1.9, 0.32); eye.copy(this.p); fov = 48 / Math.sqrt(z); break;
      }
      case 'cockpit': this.frame(me.p, this.camX, 0.11); eye.copy(this.p).addScaledVector(this.t, 0.05 * S); aim.copy(this.p).addScaledVector(this.t, 3 * S).addScaledVector(this.u, -0.25 * S); fov = 68 / Math.sqrt(z) * kick; orbit = false; break;
    }
    if (this.yaw || this.pitch) {
      const pivot = orbit && this.camera !== 'spotter' ? aim : eye, mov = pivot === aim ? eye : aim; this.q1.copy(mov).sub(pivot); const sg = pivot === aim ? 1 : -1;
      this.quat.setFromAxisAngle(this.camera === 'overhead' || this.camera === 'moon' ? this.u : camUp, -this.yaw * RAD); this.q1.applyQuaternion(this.quat); this.q2.crossVectors(this.q1, camUp).normalize(); if (this.camera !== 'overhead' && this.camera !== 'moon') { this.quat.setFromAxisAngle(this.q2, -this.pitch * RAD * sg); this.q1.applyQuaternion(this.quat); }
      else if (this.yaw) camUp.applyQuaternion(this.quat);
      mov.copy(pivot).add(this.q1);
    }
    this.liftClear(eye, ctx, S); this.backdrop?.position.copy(eye);
    ctx.world.updateMatrixWorld(); ctx.world.localToWorld(eye); ctx.world.localToWorld(aim); camUp.transformDirection(ctx.world.matrixWorld);
    cam.position.copy(eye); this.camUpWorld.copy(camUp); cam.up.copy(camUp); cam.lookAt(aim); cam.near = near; cam.far = far; cam.fov = clamp(fov * (cam.aspect < 1 ? 1.15 : 1), 15, 100); cam.updateProjectionMatrix(); this.updateLabel(cam, ctx);
  }
  /** Keep the camera on the vehicle's side of the ground, sampling around it as the mesh is coarser than the data */
  private liftClear(eye: Vector3, ctx: EngineContext, S: number): void {
    const under = !!this.track.underside, sg = under ? -1 : 1, ll = unproject(eye, this.morph); if (!(ll.lat >= -90)) return; let h = -Infinity;
    for (let k = 0; k < 5; k++) { const la = clamp(ll.lat + (k === 1 ? 0.3 : k === 2 ? -0.3 : 0), -89.9, 89.9), lo = ll.lon + (k === 3 ? 0.4 : k === 4 ? -0.4 : 0); h = Math.max(h, sg * surfaceAlt(ctx.elevation(la, ((((lo + 180) % 360) + 360) % 360) - 180), under)); }
    ctx.project(ll.lat, ll.lon, 0, this.q1); ctx.project(ll.lat, ll.lon, 1, this.q2).sub(this.q1); const alt = (eye.x - this.q1.x) * this.q2.x + (eye.y - this.q1.y) * this.q2.y + (eye.z - this.q1.z) * this.q2.z;
    const need = h + Math.max(0.02, S * 0.05); if (sg * alt < need) eye.addScaledVector(this.q2, sg * need - alt);
  }
  private updateLabel(cam: PerspectiveCamera, ctx: EngineContext): void {
    const el = this.label, sim = this.sim!; if (!el) return; const i = sim.checkpoint; let show = i < sim.checkpoints.length && sim.phase !== 'finished' && this.camera !== 'moon';
    if (show) {
      this.frame(sim.checkpoints[i]!, 0, HALF * 1.32); ctx.world.localToWorld(this.p); this.q1.copy(this.p).project(cam); const w = ctx.labels.clientWidth, h = ctx.labels.clientHeight; show = this.q1.z < 1 && this.q1.z > -1 && Math.abs(this.q1.x) < 0.95 && Math.abs(this.q1.y) < 0.95 && (this.morph < 0.5 || (sim.checkpoints[i]! - sim.player.p) < 0.18);
      if (show) { const text = i === sim.checkpoints.length - 1 ? `🏁 ${this.wp(i + 1).name}` : this.wp(i + 1).name; if (text !== this.labelText) { this.labelText = text; el.textContent = text; } el.style.transform = `translate(${((this.q1.x * 0.5 + 0.5) * w).toFixed(1)}px,${((-this.q1.y * 0.5 + 0.5) * h).toFixed(1)}px) translate(-50%,-130%)`; }
    }
    const v = show ? 'visible' : 'hidden'; if (el.style.visibility !== v) el.style.visibility = v;
  }

  setControls(c: Partial<ControlInput>): void { Object.assign(this.key, c); }
  setGyro(g: { steer: number; pitch: number } | null): void { this.gyro = g; }
  look(y: number, p: number): void { this.yaw = ((((this.yaw + y + 180) % 360) + 360) % 360) - 180; this.pitch = clamp(this.pitch + p, -40, 70); }
  zoomBy(f: number): void { this.zoom = clamp(this.zoom * f, 0.35, 4); }
  resetLook(): void { this.yaw = this.pitch = 0; this.zoom = 1; this.ctx?.requestSnapshot(); }
  setCamera(c: RaceCamera): void { this.camera = c; this.spotP = -1; this.cut = true; this.resetLook(); }
  cycleCamera(): void { this.setCamera(RACE_CAMERAS[(RACE_CAMERAS.indexOf(this.camera) + 1) % RACE_CAMERAS.length]!); }
  setPaused(p: boolean): void { this.sim?.setPaused(p); this.ctx?.requestSnapshot(); }

  snapshot(): RaceSnapshot {
    const s = this.sim!, path = this.path!, c = this.startCfg!, me = s.player, idx = path.indexOfProgress(me.p), n = s.checkpoints.length;
    let ecl: EclipsePhase | null = null; if (c.trackId === 'eclipse-chase') for (const [lim, ph] of ECLIPSE) if (me.p < lim) { ecl = ph; break; }
    return { ...c, lat: path.latAt(idx), lon: path.lonAt(idx), phase: s.phase, countdown: Math.ceil(s.countdown), timeMs: me.finishedMs || s.timeMs, bestMs: this.best, isNewRecord: this.isRecord, position: s.phase === 'countdown' ? s.racers.filter((x) => x.p > me.p).length + 1 : s.position,
      racers: s.racers.map((r) => ({ id: r.id, name: r.name, progress: r.p, isPlayer: r.isPlayer, color: r.color })).sort((a, b) => b.progress - a.progress),
      progress: me.p, distanceKm: path.kmAt(me.p), totalKm: path.totalKm, speedKmh: this.track.cruiseKmh * me.v, boostCharge: s.charge / 100, boosting: me.boost > 0, throttle: s.throttle,
      checkpointIndex: s.checkpoint, checkpointCount: n, nextCheckpoint: s.checkpoint < n ? this.wp(s.checkpoint + 1).name : 'Finish', fact: this.factTimer > 0 && this.factIndex >= 0 ? `${this.wp(this.factIndex).name}: ${this.wp(this.factIndex).fact}` : null,
      camera: this.camera, zoom: this.zoom, lookYaw: this.yaw, lookPitch: this.pitch, gyroActive: this.gyro !== null, eclipsePhase: ecl };
  }
  private clear(): void {
    this.group?.traverse((o) => { if (o instanceof Mesh) { (o.geometry as BufferGeometry).dispose(); const m = o.material as ShaderMaterial; m.dispose(); if (o instanceof InstancedMesh) o.dispose(); } }); this.group?.removeFromParent(); this.label?.remove();
    this.group = this.ribbon = this.wall = this.gates = this.pads = this.orbs = this.hazards = this.umbra = this.marker = this.backdrop = this.label = this.path = this.sim = null; this.vehicles = [];
  }
  dispose(): void { this.active = false; this.clear(); }
}
export function createRaceGame(): SimulatorModule<RaceStart, RaceSnapshot> & IRaceSim { return new RaceGame(); }
