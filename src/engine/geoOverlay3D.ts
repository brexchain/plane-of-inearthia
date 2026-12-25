/** Cities, peaks, rivers, wildlife, pyramids, LiDAR sites and Antarctic stations: 3D markers plus clickable labels. */
import { BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, OctahedronGeometry, PlaneGeometry, Quaternion, RingGeometry, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader, Vector3, type Raycaster, type Texture } from 'three';
import { ANTARCTICA_STATIONS, stationById } from '../data/antarcticaStations';
import { historicalNameById } from '../data/historicalNames';
import { LIDAR_SITES, lidarSiteById } from '../data/lidarSites';
import { STARTER_PLACES } from '../data/places';
import { PYRAMIDS, pyramidById } from '../data/pyramids';
import { PEAKS, RIVERS, WILDLIFE, geoFeature } from '../data/worldGeography';
import type { EngineContext, EngineModule, EngineSettings, LatLon, Selection } from '../types/earth';
import { LabelLayer, anchor, type LabelItem } from './geoLabels';
import { createThickLines, smoothPath } from './geoLines';
import { clamp, normalAt } from './projection';

const UP = new Vector3(0, 1, 0), pos = new Vector3(), nrm = new Vector3(), wpos = new Vector3(), scl = new Vector3(), q = new Quaternion(), qw = new Quaternion(), mat = new Matrix4();
const CHIP = 'rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-none shadow-md shadow-black/40 backdrop-blur-sm';
/** World scale that keeps a marker at a steady screen size without letting it vanish or balloon. */
const markerScale = (ctx: EngineContext, p: Vector3): number => { wpos.copy(p).applyMatrix4(ctx.world.matrixWorld); return clamp(wpos.distanceTo(ctx.camera.position) * 0.011, 0.02, 3.2); };

/** Lit-looking material without needing scene lights. */
const solid = (color: number): MeshBasicMaterial => new MeshBasicMaterial({ color });
const shaded = (color: number): ShaderMaterial => new ShaderMaterial({ uniforms: { c: { value: new Color(color) } },
  vertexShader: `varying vec3 n; void main(){ vec4 p=vec4(position,1.); mat3 m=mat3(modelViewMatrix);
    #ifdef USE_INSTANCING
      p=instanceMatrix*p; m=m*mat3(instanceMatrix);
    #endif
    n=normalize(m*normal); gl_Position=projectionMatrix*modelViewMatrix*p; }`,
  fragmentShader: `uniform vec3 c; varying vec3 n; void main(){ float l=.45+.65*max(0.,dot(normalize(n),normalize(vec3(-.5,.7,.6)))); gl_FragColor=vec4(c*l,1.);
    #include <colorspace_fragment>
  }` });

/** Cone, pole and waving flag of one city. */
class FlagMarker {
  readonly group = new Group(); private readonly flag: Mesh<PlaneGeometry, ShaderMaterial>; private lat = 0; private lon = 0; on = false;
  constructor(ctx: EngineContext, cone: BufferGeometry, coneMat: ShaderMaterial, pole: BufferGeometry, poleMat: MeshBasicMaterial, flagGeo: PlaneGeometry, blank: Texture) {
    const c = new Mesh(cone, coneMat), p = new Mesh(pole, poleMat);
    this.flag = new Mesh(flagGeo, new ShaderMaterial({ side: DoubleSide, transparent: true, uniforms: { uTime: ctx.uniforms.uTime, map: { value: blank }, uPhase: { value: Math.random() * 6 } },
      vertexShader: `uniform float uTime,uPhase; varying vec2 vUv; varying float vS; void main(){ vUv=uv; vec3 p=position; float a=uv.x*6.-uTime*5.+uPhase; p.y+=sin(a)*.09*uv.x; p.z+=cos(a)*.16*uv.x; vS=.86+.2*cos(a)*uv.x; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vS; void main(){ vec4 t=texture2D(map,vUv); gl_FragColor=vec4(t.rgb*vS,t.a);
        #include <colorspace_fragment>
      }` }));
    this.flag.position.y = 2.75; this.group.add(c, p, this.flag); this.group.visible = false; ctx.world.add(this.group);
  }
  set(p: LatLon, tex: Texture | null): void { this.lat = p.lat; this.lon = p.lon; this.flag.visible = tex !== null; if (tex) this.flag.material.uniforms['map']!.value = tex; }
  update(ctx: EngineContext): void {
    const vis = this.on && anchor(ctx, this.lat, this.lon, 0, pos); this.group.visible = vis; if (!vis) return;
    this.group.position.copy(pos); this.group.quaternion.setFromUnitVectors(UP, normalAt(this.lat, this.lon, ctx.morph(), nrm)); this.group.scale.setScalar(markerScale(ctx, pos));
    // The flag always faces the viewer
    ctx.world.getWorldQuaternion(qw).multiply(this.group.quaternion).invert(); this.flag.quaternion.copy(qw).multiply(ctx.camera.quaternion);
  }
  dispose(): void { this.flag.material.dispose(); this.group.removeFromParent(); }
}

interface LayerDef { key: 'showPeaks' | 'showWildlife' | 'showPyramids' | 'showLidarSites' | 'showAntarctica'; items: LabelItem[]; geo: () => BufferGeometry; color: number; size: number; chip: string; icon: string }
const item = (kind: LabelItem['kind'], x: LatLon & { id: string; name: string }): LabelItem => ({ kind, id: x.id, label: x.name, lat: x.lat, lon: x.lon });
const lifted = <T extends BufferGeometry>(g: T, y: number): T => { g.translate(0, y, 0); return g; };
const LAYERS: LayerDef[] = [
  { key: 'showPeaks', items: PEAKS.map((x) => item('peak', x)), geo: () => lifted(new ConeGeometry(0.55, 1.3, 5), 0.65), color: 0xe8eef7, size: 1, chip: 'border-white/20 bg-slate-800/80 text-slate-100', icon: '⛰' },
  { key: 'showWildlife', items: WILDLIFE.map((x) => item('wildlife', x)), geo: () => lifted(new SphereGeometry(0.42, 12, 8), 0.5), color: 0x4ade80, size: 1, chip: 'border-emerald-300/30 bg-emerald-950/80 text-emerald-100', icon: '🐾' },
  { key: 'showPyramids', items: PYRAMIDS.map((x) => item('pyramid', x)), geo: () => lifted(new ConeGeometry(0.8, 1, 4), 0.5), color: 0xf0c060, size: 1, chip: 'border-amber-300/40 bg-amber-950/80 text-amber-100', icon: '△' },
  { key: 'showLidarSites', items: LIDAR_SITES.map((x) => item('lidar', x)), geo: () => lifted(new OctahedronGeometry(0.55), 0.7), color: 0x22d3ee, size: 1, chip: 'border-cyan-300/40 bg-cyan-950/80 text-cyan-100', icon: '⌖' },
  { key: 'showAntarctica', items: ANTARCTICA_STATIONS.map((x) => item('antarctica', x)), geo: () => lifted(new CylinderGeometry(0.3, 0.45, 0.9, 8), 0.45), color: 0xff7a3d, size: 1, chip: 'border-orange-300/40 bg-slate-900/85 text-orange-100', icon: '❄' },
];

class MarkerLayer {
  readonly def: LayerDef; readonly labels: LabelLayer; readonly mesh: InstancedMesh; on = false;
  constructor(ctx: EngineContext, def: LayerDef) {
    this.def = def; this.mesh = new InstancedMesh(def.geo(), shaded(def.color), def.items.length); this.mesh.frustumCulled = false; ctx.world.add(this.mesh);
    this.labels = new LabelLayer(ctx, def.items, { chip: `${CHIP} ${def.chip}`, icon: def.icon });
  }
  update(ctx: EngineContext, explore: boolean): void {
    const v = this.on && explore; this.mesh.visible = v; this.labels.setVisible(v); if (!v) return;
    for (let i = 0; i < this.def.items.length; i++) {
      const it = this.def.items[i]!, vis = anchor(ctx, it.lat, it.lon, 0, pos); q.setFromUnitVectors(UP, normalAt(it.lat, it.lon, ctx.morph(), nrm));
      scl.setScalar(vis ? markerScale(ctx, pos) * this.def.size : 0); this.mesh.setMatrixAt(i, mat.compose(pos, q, scl));
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.labels.update(ctx);
  }
  dispose(): void { this.labels.dispose(); this.mesh.geometry.dispose(); (this.mesh.material as ShaderMaterial).dispose(); this.mesh.dispose(); this.mesh.removeFromParent(); }
}

/** Two-letter code for the temporary marker of any selection, '' if it has no flag. */
function selectionCc(s: Selection): string {
  switch (s.kind) {
    case 'place': case 'peak': case 'river': case 'wildlife': return geoFeature(s.kind, s.id)?.cc ?? '';
    case 'pyramid': return pyramidById(s.id)?.cc ?? ''; case 'lidar': return lidarSiteById(s.id)?.cc ?? '';
    case 'antarctica': return stationById(s.id)?.cc ?? ''; case 'history': return historicalNameById(s.id)?.cc ?? ''; default: return '';
  }
}
const LAYER_OF: Partial<Record<Selection['kind'], keyof EngineSettings>> = { peak: 'showPeaks', river: 'showRivers', wildlife: 'showWildlife', pyramid: 'showPyramids', lidar: 'showLidarSites', antarctica: 'showAntarctica', history: 'showHistoryNames' };
const TEMP_KINDS = new Set<Selection['kind']>(['place', 'point', 'peak', 'river', 'wildlife', 'pyramid', 'lidar', 'antarctica', 'history']);
const STARTER_IDS = new Set(STARTER_PLACES.map((p) => p.id));

export function createGeoOverlay3D(): EngineModule {
  let starters: FlagMarker[] = [], starterLabels: LabelLayer | null = null, temp: FlagMarker | null = null, tempLabel: LabelLayer | null = null, ring: Mesh<RingGeometry, MeshBasicMaterial> | null = null;
  let lastSel: Selection | null = null, tempWanted = false, ringOn = false, settings: Readonly<EngineSettings> | null = null;
  let rivers: Mesh<BufferGeometry, ShaderMaterial> | null = null, riverLabels: LabelLayer | null = null, riverPaths: LatLon[][] = [];
  const layers = new Map<LayerDef['key'], MarkerLayer>(), flags = new Map<string, Texture>(), disposables: { dispose(): void }[] = [];
  const loader = new TextureLoader();
  const flagTex = (cc: string): Texture => { let t = flags.get(cc); if (!t) { t = loader.load(`/flags/${cc.toLowerCase()}.webp`); t.colorSpace = SRGBColorSpace; flags.set(cc, t); } return t; };
  const refreshTemp = (ctx: EngineContext): void => {
    const s = lastSel, layerKey = s ? LAYER_OF[s.kind] : undefined;
    tempWanted = !!s && TEMP_KINDS.has(s.kind) && !(s.kind === 'place' && STARTER_IDS.has(s.id) && settings?.showCities) && !(layerKey && settings?.[layerKey]);
    if (!s || !tempWanted) { tempLabel?.replace(ctx, null); return; }
    const cc = selectionCc(s); temp?.set(s, cc ? flagTex(cc) : null); tempLabel?.replace(ctx, { kind: s.kind, id: s.id, label: s.label, lat: s.lat, lon: s.lon, ...(cc ? { cc } : {}) }, '📍');
  };
  /** Distance along the ray when it passes a marker closely, else -1. */
  const hit = (ray: Raycaster, ctx: EngineContext, p: LatLon): number => {
    if (!anchor(ctx, p.lat, p.lon, 0.3, pos)) return -1;
    wpos.copy(pos).applyMatrix4(ctx.world.matrixWorld); const d = wpos.distanceTo(ray.ray.origin); return ray.ray.distanceSqToPoint(wpos) < (d * 0.016) ** 2 ? d : -1;
  };
  return {
    id: 'geoOverlay3D',
    init(ctx) {
      const cone = lifted(new ConeGeometry(0.62, 1.5, 20), 0.75), pole = lifted(new CylinderGeometry(0.05, 0.05, 2.1, 6), 2.1), flagGeo = new PlaneGeometry(1.7, 1.15, 12, 1); flagGeo.translate(0.85, 0, 0);
      const cm = shaded(0xff9f1c), tm = shaded(0x38bdf8), pm = solid(0xf1f5f9); disposables.push(cone, pole, flagGeo, cm, tm, pm);
      starters = STARTER_PLACES.map((p) => { const m = new FlagMarker(ctx, cone, cm, pole, pm, flagGeo, flagTex(p.cc)); m.set(p, flagTex(p.cc)); return m; });
      starterLabels = new LabelLayer(ctx, STARTER_PLACES.map((p) => ({ ...item('place', p), cc: p.cc })), { chip: `${CHIP} border-white/20 bg-slate-950/75 text-white`, always: true });
      temp = new FlagMarker(ctx, cone, tm, pole, pm, flagGeo, flagTex('AQ'));
      tempLabel = new LabelLayer(ctx, [], { chip: `${CHIP} border-sky-300/60 bg-sky-950/85 text-sky-50`, always: true });
      const rg = new RingGeometry(0.85, 1, 40); rg.rotateX(-Math.PI / 2); ring = new Mesh(rg, new MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, depthWrite: false, side: DoubleSide })); ring.visible = false; ctx.world.add(ring); disposables.push(rg, ring.material);
    },
    onSettings(s, ctx) {
      settings = s;
      for (const def of LAYERS) { let l = layers.get(def.key); if (s[def.key] && !l) { l = new MarkerLayer(ctx, def); layers.set(def.key, l); } if (l) l.on = s[def.key]; }
      if (s.showRivers && !rivers) {
        riverPaths = RIVERS.map((r) => smoothPath(r.path ?? [])); rivers = createThickLines(riverPaths, ctx.uniforms, ctx.textures.relief, 0x38bdf8, 2.2); ctx.world.add(rivers);
        riverLabels = new LabelLayer(ctx, RIVERS.map((r) => item('river', r)), { chip: `${CHIP} border-sky-300/30 bg-sky-950/80 text-sky-100 italic`, icon: '〰' });
      }
      refreshTemp(ctx);
    },
    update(_dt, ctx) {
      const explore = ctx.mode() === 'explore', s = settings; if (!s) return;
      const eye = s.viewMode === 'eye', sel = ctx.selection();
      if (sel !== lastSel) { lastSel = sel; refreshTemp(ctx); }
      const cities = explore && s.showCities && !eye;
      for (let i = 0; i < starters.length; i++) { const m = starters[i]!; m.on = cities; m.update(ctx); }
      starterLabels?.setVisible(cities); starterLabels?.update(ctx);
      if (temp) { temp.on = explore && !eye && tempWanted; temp.update(ctx); tempLabel?.setVisible(temp.on); tempLabel?.update(ctx); }
      if (ring) {
        ringOn = explore && !eye && !!sel && TEMP_KINDS.has(sel.kind); ring.visible = ringOn && !!sel && anchor(ctx, sel.lat, sel.lon, 0.12, pos);
        if (ring.visible && sel) { const t = (ctx.uniforms.uTime.value * 0.7) % 1; ring.position.copy(pos); ring.quaternion.setFromUnitVectors(UP, normalAt(sel.lat, sel.lon, ctx.morph(), nrm)); ring.scale.setScalar(markerScale(ctx, pos) * (0.8 + t * 2.4)); ring.material.opacity = 0.9 * (1 - t); }
      }
      for (const l of layers.values()) l.update(ctx, explore && !eye);
      if (rivers) { const v = explore && !eye && s.showRivers; rivers.visible = v; if (v) ctx.renderer.getSize(rivers.material.uniforms['uRes']!.value); riverLabels?.setVisible(v); riverLabels?.update(ctx); }
    },
    pick(ray, ctx) {
      const s = settings; if (!s || s.viewMode === 'eye') return null;
      let best: (Selection & { distance: number }) | null = null;
      const consider = (it: LabelItem, at: LatLon = it): void => { const d = hit(ray, ctx, at); if (d >= 0 && (!best || d < best.distance)) best = { kind: it.kind, id: it.id, label: it.label, lat: at.lat, lon: at.lon, distance: d }; };
      if (s.showCities) for (const p of STARTER_PLACES) consider(item('place', p));
      for (const l of layers.values()) if (l.on) for (const it of l.def.items) consider(it);
      if (!best && s.showRivers) for (let i = 0; i < riverPaths.length; i++) { const it = item('river', RIVERS[i]!); for (const p of riverPaths[i]!) consider(it, p); }
      return best;
    },
    dispose() {
      for (const m of starters) m.dispose(); temp?.dispose(); starterLabels?.dispose(); tempLabel?.dispose(); riverLabels?.dispose(); ring?.removeFromParent();
      for (const l of layers.values()) l.dispose(); if (rivers) { rivers.geometry.dispose(); rivers.material.dispose(); rivers.removeFromParent(); }
      for (const t of flags.values()) t.dispose(); for (const d of disposables) d.dispose();
    },
  };
}
