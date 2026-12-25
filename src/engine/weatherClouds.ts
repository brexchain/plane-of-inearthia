/** Two drifting cloud shells (illustrative texture, not live satellite data) plus live point readings at the starter cities. */
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import { STARTER_PLACES } from '../data/places';
import type { EngineContext, EngineModule } from '../types/earth';
import { LabelSet } from './layerKit';
import { PROJECTION_GLSL } from './projection';
import { fetchWeatherBatch } from './weatherData';
const LAYERS = [{ alt: 1.0, op: 0.85, drift: 0.05, off: 0 }, { alt: 1.7, op: 0.4, drift: 0.11, off: 0.37 }];
export function createWeatherClouds(): EngineModule {
  let meshes: Mesh[] = [], labels: LabelSet | null = null, liveData = false, on = false, ac: AbortController | null = null, clock = 0, fade = 0;
  const load = (): void => {
    ac?.abort(); const c = (ac = new AbortController());
    fetchWeatherBatch(STARTER_PLACES, { signal: c.signal }).then((r) => { liveData = true; r.forEach((w, i) => labels?.setText(STARTER_PLACES[i]!.id, `${w.icon} ${Math.round(w.temperatureC)}°C`)); }, () => { /* offline: no city badges; WeatherPanel explains */ });
  };
  const build = (ctx: EngineContext): void => {
    const nx = 180, ny = 90, ll = new Float32Array((nx + 1) * (ny + 1) * 2), idx: number[] = [];
    for (let y = 0, i = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { ll[i++] = 90 - (y / ny) * 180; ll[i++] = -180 + (x / nx) * 360; }
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const a = y * (nx + 1) + x, b = a + nx + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const geo = new BufferGeometry(); geo.setAttribute('ll', new BufferAttribute(ll, 2)); geo.setIndex(idx);
    meshes = LAYERS.map((l, i) => {
      const m = new Mesh(geo, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { ...ctx.uniforms, uTex: { value: ctx.textures.clouds }, uL: { value: [l.alt, l.op, l.drift, l.off] }, uFade: { value: 0 } },
        vertexShader: `attribute vec2 ll; uniform float uMorph, uReliefExag; uniform vec4 uL; varying vec2 vLL; ${PROJECTION_GLSL} void main(){ vLL = ll; float peakLift = clamp(uReliefExag * 5800.0, 0.0, 14.0); gl_Position = projectionMatrix*modelViewMatrix*vec4(earthProject(ll, uL.x + peakLift, uMorph),1.); }`,
        fragmentShader: `uniform sampler2D uTex; uniform vec4 uL; uniform float uTime, uFade; uniform vec3 uSunDir; varying vec2 vLL; ${PROJECTION_GLSL}
          void main(){ float band = cos(radians(vLL.x*3.)); vec2 uv = vec2((vLL.y+180.)/360. + uL.w - uTime*.001*uL.z*(.4+band), (vLL.x+90.)/180.);
            float c = texture2D(uTex, uv).r; float n = texture2D(uTex, uv*vec2(3.,2.)+uTime*.0004).r; float a = smoothstep(.12,.75, c*(.75+.5*n));
            float day = smoothstep(-.15,.15, dot(earthNormal(vLL,1.), uSunDir)); gl_FragColor = vec4(mix(vec3(.10,.12,.18), vec3(1.), day), a*uL.y*uFade); 
            #include <colorspace_fragment>
          }` }));
      m.frustumCulled = false; m.renderOrder = 6 + i; ctx.world.add(m); return m;
    });
    labels = new LabelSet(ctx, 'weather', STARTER_PLACES.map((p) => ({ id: p.id, lat: p.lat, lon: p.lon, alt: 0.3, text: '', dy: 38 })), (d) => { const p = STARTER_PLACES.find((x) => x.id === d.id)!; ctx.select({ kind: 'place', id: p.id, label: p.name, lat: p.lat, lon: p.lon }); });
  };
  return {
    id: 'weatherClouds', init() {},
    onSettings(s, ctx) {
      const want = s.showClouds || s.terrainMode === 'weather'; if (want === on) return; on = want;
      if (on) { if (!meshes.length) build(ctx); load(); clock = 0; } else { ac?.abort(); labels?.hideAll(); }
    },
    update(dt, ctx) {
      if (!meshes.length) return;
      // Fade out near the ground so the shells never hide the observer
      const s = ctx.settings(), low = s.viewMode === 'eye' && s.eyeAltitudeM < 400000, target = on && !low ? (ctx.mode() === 'explore' ? 1 : 0.45) : 0;
      fade += (target - fade) * Math.min(1, dt * 4); const vis = fade > 0.01;
      for (const m of meshes) { m.visible = vis; (m.material as ShaderMaterial).uniforms['uFade']!.value = fade; }
      if (!on) return; if (liveData) labels?.update(dt, ctx); clock += dt; if (clock > 600) { clock = 0; load(); }
    },
    dispose() { ac?.abort(); labels?.dispose(); for (const m of meshes) { (m.material as ShaderMaterial).dispose(); m.geometry.dispose(); m.removeFromParent(); } meshes = []; },
  };
}
