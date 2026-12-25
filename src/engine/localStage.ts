/**
 * Close-range terrain for the eye view below ~12 km. A polar grid of real elevation samples around the observer sits on the
 * coarse Earth mesh: it keeps that mesh's (exaggerated) base height and adds the fine detail, fading out towards its rim.
 * Offline or outside tile coverage nothing is drawn and the coarse mesh stays as it is.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import type { EngineContext, EngineModule, LatLon } from '../types/earth';
import { loadTerrainPatch, type TerrainPatch } from './localTerrainLoader';
import { EARTH_R_KM, KM_PER_UNIT, PROJECTION_GLSL, RAD, destination, greatCircleKm, reliefUnits } from './projection';
const MAX_EYE_M = 12000, SECT = 168, RINGS = 90;
/** Exaggeration of the fine detail. The coarse base (RELIEF_EXAGGERATION) is flattened to BASE_KEEP around the observer, or valleys turn into walls. */
const DETAIL_EXAG = 4, BASE_KEEP = 0.4;
export function createLocalStage(): EngineModule {
  let mesh: Mesh | null = null, geo: BufferGeometry | null = null, mat: ShaderMaterial | null = null, ac: AbortController | null = null, centre: LatLon | null = null, z = 0, wait = 0, retry = 0, fade = 0;
  const wanted = (ctx: EngineContext): boolean => { const s = ctx.settings(); return ctx.mode() === 'explore' && s.viewMode === 'eye' && s.eyeAltitudeM <= MAX_EYE_M; };
  /** Coarser tiles from higher up: the patch must reach a few (exaggerated) eye heights out */
  const zoomFor = (m: number): number => (m < 150 ? 10 : m < 400 ? 9 : m < 2500 ? 8 : m < 6000 ? 7 : 6);
  const ensure = (ctx: EngineContext): void => {
    if (mesh) return; geo = new BufferGeometry(); const n = 1 + SECT * RINGS, idx: number[] = [];
    geo.setAttribute('ll', new BufferAttribute(new Float32Array(n * 2), 2)); geo.setAttribute('h', new BufferAttribute(new Float32Array(n), 1)); geo.setAttribute('info', new BufferAttribute(new Float32Array(n * 3), 3));
    for (let s = 0; s < SECT; s++) { const t = (s + 1) % SECT; idx.push(0, 1 + s, 1 + t); for (let r = 1; r < RINGS; r++) { const a = 1 + (r - 1) * SECT, b = a + SECT; idx.push(a + s, b + s, a + t, a + t, b + s, b + t); } } geo.setIndex(idx);
    mat = new ShaderMaterial({ side: DoubleSide, transparent: true, uniforms: { ...ctx.uniforms, uDay: { value: ctx.textures.day }, uFade: { value: 0 }, uDayL: { value: 1 } },
      vertexShader: `attribute vec2 ll; attribute float h; attribute vec3 info; uniform float uMorph; varying vec2 vUv2; varying vec3 vI; varying float vD; ${PROJECTION_GLSL}
        void main(){ vUv2 = vec2((ll.y+180.)/360., (ll.x+90.)/180.); vI = info; vec4 mv = modelViewMatrix*vec4(earthProject(ll, h, uMorph),1.); vD = length(mv.xyz); gl_Position = projectionMatrix*mv;
          vec4 q = projectionMatrix*vec4(mv.xyz*.5,1.); if (gl_Position.w > 0. && q.w > 0.) gl_Position.z = q.z/q.w*gl_Position.w; }`, // win the depth test against the coarse mesh underneath
      fragmentShader: `uniform sampler2D uDay; uniform float uFade, uDayL; varying vec2 vUv2; varying vec3 vI; varying float vD;
        void main(){ vec3 c = texture2D(uDay, vUv2).rgb; float m = vI.x, shade = vI.y, rim = vI.z; float steep = clamp(abs(shade-.72)*1.6, 0., 1.);
          if (m > 1.) { c = mix(c, vec3(.36,.34,.31), steep*.6); c *= .55 + .85*shade; } else c = mix(vec3(.03,.16,.28), c, .35);
          c = mix(c*vec3(.10,.13,.22), c, uDayL); c = mix(vec3(.5,.65,.85)*mix(.08,1.,uDayL), c, exp(-vD*.35));
          gl_FragColor = vec4(c, rim*uFade);
          #include <colorspace_fragment>
        }` });
    mesh = new Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.visible = false; mesh.name = 'localStage'; ctx.world.add(mesh);
  };
  const fill = (p: TerrainPatch, ctx: EngineContext): void => {
    const c = p.centre, cosL = Math.cos(c.lat * RAD), rKm = ((2 * Math.PI * EARTH_R_KM * cosL) / 2 ** p.z) * 0.97, ll = geo!.getAttribute('ll') as BufferAttribute, h = geo!.getAttribute('h') as BufferAttribute, info = geo!.getAttribute('info') as BufferAttribute;
    const sample = (la: number, lo: number): number => { const v = p.sample(la, lo); return Number.isNaN(v) ? Math.max(0, ctx.elevation(la, lo)) : Math.max(0, v); }, base = (la: number, lo: number): number => reliefUnits(Math.max(0, ctx.elevation(la, lo)));
    const h0 = sample(c.lat, c.lon), b0 = Math.max(0, ctx.elevation(c.lat, c.lon)), baseC = base(c.lat, c.lon), d = 0.6 * 2 ** (10 - p.z); // km, for the slope
    const put = (i: number, q: LatLon, rim: number): void => {
      const m = sample(q.lat, q.lon), co = Math.max(0, ctx.elevation(q.lat, q.lon)), dl = d / 111.2, n = sample(q.lat + dl, q.lon), e = sample(q.lat, q.lon + dl / cosL), gy = (n - m) / (d * 1000), gx = (e - m) / (d * 1000);
      const g = 4 * 1.35 ** (10 - p.z), s = 1 / Math.hypot(gx * g, gy * g, 1), shade = Math.max(0, (gx * g * 0.45 - gy * g * 0.45 + 0.77) * s); // light from the north-west, as on the relief map
      ll.setXY(i, q.lat, q.lon); const far = base(q.lat, q.lon), keep = 1 - (1 - BASE_KEEP) * rim; h.setX(i, baseC + (far - baseC) * keep + ((((m - co) - (h0 - b0)) / 1000 / KM_PER_UNIT) * DETAIL_EXAG) * rim); info.setXYZ(i, m, shade, rim);
    };
    put(0, c, 1);
    for (let r = 0; r < RINGS; r++) { const f = r / (RINGS - 1), inner = rKm * 0.013, km = inner * (rKm / inner) ** f, rim = 1 - Math.max(0, (km / rKm - 0.72) / 0.28) ** 1.5; for (let s = 0; s < SECT; s++) put(1 + r * SECT + s, destination(c, (s / SECT) * 360, km), rim); }
    ll.needsUpdate = h.needsUpdate = info.needsUpdate = true;
  };
  const load = (ctx: EngineContext, at: LatLon, zoom: number): void => {
    ac?.abort(); const c = (ac = new AbortController()), timer = setTimeout(() => c.abort(), 12000);
    void loadTerrainPatch({ lat: at.lat, lon: at.lon }, zoom, c.signal).then((p) => { clearTimeout(timer); if (ac !== c) return; ac = null; if (!p || !wanted(ctx)) { retry = 15; return; } ensure(ctx); fill(p, ctx); centre = p.centre; z = p.z; });
  };
  return {
    id: 'localStage', init() {},
    update(dt, ctx) {
      const w = wanted(ctx), npc = ctx.npc(); retry -= dt;
      if (!w) { if (ac) { ac.abort(); ac = null; } fade = 0; if (mesh) mesh.visible = false; return; }
      const zoom = zoomFor(ctx.settings().eyeAltitudeM), tileKm = (40030 * Math.cos(npc.lat * RAD)) / 2 ** zoom, off = centre ? greatCircleKm(centre, npc) : Infinity;
      // Reload once the observer stood still for a moment, or has walked out of the detailed middle
      if ((zoom !== z || off > tileKm * 0.12) && !ac && retry <= 0) { wait += dt; if (wait > 0.35) { wait = 0; load(ctx, npc, zoom); } } else wait = 0;
      if (!mesh || !mat) return; fade += ((off < tileKm * 0.6 ? 1 : 0) - fade) * Math.min(1, dt * 3); mesh.visible = fade > 0.02; mat.uniforms['uFade']!.value = fade;
      const s = ctx.sunPoint(), sa = Math.sin(npc.lat * RAD) * Math.sin(s.lat * RAD) + Math.cos(npc.lat * RAD) * Math.cos(s.lat * RAD) * Math.cos((npc.lon - s.lon) * RAD), t = Math.min(1, Math.max(0, (sa + 0.12) / 0.24)); mat.uniforms['uDayL']!.value = t * t * (3 - 2 * t);
    },
    dispose() { ac?.abort(); geo?.dispose(); mat?.dispose(); mesh?.removeFromParent(); },
  };
}
