/**
 * Headless Three.js simulation. Owner: sky (Agent 1).
 * Everything the UI sees goes through IEarthEngine + throttled snapshots.
 */
import { Color, Group, Matrix4, LinearFilter, NoColorSpace, PerspectiveCamera, Raycaster, RepeatWrapping, Scene, SRGBColorSpace, Texture, TextureLoader, Vector2, Vector3, WebGLRenderer, type LineSegments } from 'three';
import { DEFAULT_SETTINGS, type AppMode, type ControlInput, type EngineContext, type EngineModule, type EngineSettings, type EngineSnapshot, type FlightSnapshot, type FlightStart, type IEarthEngine, type IFlightRadar, type IFlightSim, type IRaceSim, type LatLon, type RaceSnapshot, type RaceStart, type Selection, type SharedUniforms, type SimulatorModule, type SkySnapshot, type VehicleLodSnapshot } from '../types/earth';
import { nearestPlace } from '../data/places';
import { getTrack } from '../data/raceTracks';
import { LUNAR_DAY_MS, SOLAR_DAY_MS, altAz, moonPhase, subLunar, subSolar } from './astronomy';
import { createAnalemma } from './analemma';
import { createBorders } from './borders';
import { createEarthSurface } from './earthSurface';
import { elevationM, loadElevation } from './elevation';
import { terrainHeightUnits, terrainSyncExag } from './flightRadarData';
import type { FlightRadarModule } from './flightRoutes';
import { createFreeFlightSystem } from './freeFlightSystem';
import type { LighthouseModule } from './lighthouse';
import { LodLabelOverlay } from './lodLabels';
import { createModules } from './modules';
import { PathLayer } from './pathLines';
import { DEG, GLOBE_R, KM_PER_UNIT, RAD, clamp, destination, flatChordKm, greatCircleKm, interpolateGreatCircle, normalAt, projectTo, reliefUnits, tangentAt, unproject, wrapLon } from './projection';
import { createRaceGame } from './raceGame';
import { createSkyBodies } from './skyBodies';
import { computeVehicleLod } from './vehicleLod';
import { FAR_EYE_M, applyEyeZoomStep, computeFarEyePose, defaultPitchForAltitude, eyeUnits } from './eyeCamera';

const SNAP_MS = 125;
const HOME_DIST = 238, GLOBE_DIST = 62;
const START_VIEW: LatLon = { lat: 21.4, lon: -36.6 };
/** Map/HUD layers that would clutter the inside views. Note: showFlights, showCities, showRivers, showPeaks, showBorders, showGraticule, showPyramids, showLidarSites, and showVolcanoes stay active in Free Flight. */
const SIM_MASK: Partial<EngineSettings> = { magneticPreset: null, analemma: 'off', dome: 'off', showSunClock: false, showTimeZones: false, showWildlife: false, showHistoryNames: false, historicalMap: null, showAntarctica: false, showDisasters: false, showYachts: false, showCables: false, showIss: false, showBathymetryFlow: false, showKobayashi: false, rulerActive: false, flip: 'none', terrainMode: 'terrain' };
const EYE_MASK: Partial<EngineSettings> = { showSunClock: false, showTimeZones: false, historicalMap: null, magneticPreset: null, analemma: 'off', flip: 'none' };
export { eyeUnits };

const DOME_STATIONS: Partial<Record<EngineSettings['dome'], LatLon>> = { rothera: { lat: -67.5678, lon: -68.127 }, unionGlacier: { lat: -79.7686, lon: -83.3208 }, puntaArenas: { lat: -53.1638, lon: -70.9171 } };

export class EarthEngine implements IEarthEngine {
  readonly flight: IFlightSim; readonly race: IRaceSim; readonly radar: IFlightRadar;
  private readonly flightSim: SimulatorModule<FlightStart, FlightSnapshot> & IFlightSim = createFreeFlightSystem();
  private readonly raceSim: SimulatorModule<RaceStart, RaceSnapshot> & IRaceSim = createRaceGame();
  private readonly analemma = createAnalemma(); private readonly bodies = createSkyBodies();
  private readonly modules: EngineModule[] = [this.bodies, ...createModules(), this.analemma]; private readonly lighthouse = this.modules.find((m) => m.id === 'lighthouse') as LighthouseModule | undefined;
  private readonly radarMod = this.modules.find((m) => m.id === 'flightRoutes') as FlightRadarModule;
  private paths!: PathLayer; private eff: Readonly<EngineSettings> = DEFAULT_SETTINGS;
  private readonly renderer: WebGLRenderer; private readonly scene = new Scene(); private readonly world = new Group();
  private readonly camera = new PerspectiveCamera(45, 1, 0.1, 4000); private readonly labels: HTMLDivElement;
  private readonly uniforms: SharedUniforms = { uMorph: { value: 1 }, uTime: { value: 0 }, uSunDir: { value: new Vector3(0, 0, 1) }, uReliefExag: { value: terrainSyncExag(DEFAULT_SETTINGS.flightExag) / 1000 / KM_PER_UNIT }, uDrain: { value: DEFAULT_SETTINGS.drainWater ? 1 : 0 } };
  private readonly ctx: EngineContext; private s: EngineSettings = { ...DEFAULT_SETTINGS };
  private readonly subs = new Set<(s: EngineSnapshot) => void>(); private snap: EngineSnapshot;
  private mode: AppMode = 'explore'; private ready = false; private loadProgress = 0;
  private time = Date.now(); private playing = false; private speed = 1;
  private morph = 1; private morphTarget = 1; private flipAngle = 0;
  private npc: LatLon = { ...START_VIEW }; private npcHeading = 0;
  private selection: Selection | null = null;
  private az = START_VIEW.lon; private pitch = innerWidth < innerHeight ? -12 : 0; private dist = GLOBE_DIST; private distTarget = GLOBE_DIST;
  private eyeYaw = 0; private eyePitch = 6; private eyeFov = 75; private eyeAlt = 0; private eyeAnchorAltM = 0; private farZoom = 1; private farOrbitYaw = 0; private farOrbitPitch = 0; private stepAcc = 0; private savedTime: number | null = null; private readonly keys = new Set<string>(); private keySteer = false; private orbDrag = false;
  private focus: LatLon = { ...START_VIEW }; private fly: { from: LatLon; to: LatLon; d0: number; d1: number; az0: number; az1: number; t: number; dur: number } | null = null;
  private steerX = 0; private steerY = 0;
  private ruler: LatLon[] = []; private route: { points: (LatLon & { name: string })[]; flying: boolean; progress: number } | null = null;
  private sun: LatLon; private moon: LatLon;
  private surface: ReturnType<typeof createEarthSurface> | null = null; private borders: LineSegments | null = null;
  private lodLabels: LodLabelOverlay | null = null;
  private vehicleLod: VehicleLodSnapshot = computeVehicleLod({ mode: 'explore', cameraDistance: HOME_DIST });
  private raf = 0; private swTimer = 0; private last = 0; private lastSnap = 0; private fps = 60; private dirty = true; private disposed = false;
  private readonly isSoftwareGl: boolean;
  private readonly ro: ResizeObserver; private readonly abort = new AbortController();
  private readonly ray = new Raycaster(); private readonly v1 = new Vector3(); private readonly v2 = new Vector3(); private readonly v3 = new Vector3(); private readonly ndc = new Vector2();
  private readonly v4 = new Vector3(); private readonly inv = new Matrix4(); private readonly ro3 = new Vector3(); private readonly rd3 = new Vector3(); private readonly hit: LatLon = { lat: 0, lon: 0 };

  private readonly host: HTMLElement;

  constructor(host: HTMLElement) {
    this.host = host;
    const isMobile = matchMedia('(pointer: coarse)').matches || innerWidth < 768;
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();
    this.renderer = new WebGLRenderer({ antialias: !isMobile && !this.isSoftwareGl, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(devicePixelRatio, isMobile ? 1.5 : 2));
    this.renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    this.labels = document.createElement('div'); this.labels.className = 'earth-labels'; this.labels.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none';
    host.append(this.renderer.domElement, this.labels);
    this.scene.background = new Color(0x050912); this.scene.add(this.world);
    this.flight = this.flightSim; this.race = this.raceSim;
    this.radar = {
      refreshLive: (b) => this.radarMod.refreshLive(b),
      setWaveTimeSec: (sec) => this.radarMod.setWaveTimeSec(sec),
      setWavePaused: (p) => this.radarMod.setWavePaused(p),
      setActiveHub: (iata) => this.radarMod.setActiveHub(iata),
      setFollowing: (id) => { this.radarMod.setFollowing(id); this.emitSnapshot(); },
      search: (q, opts) => this.radarMod.search(q, opts),
      getFlight: (id) => this.radarMod.getFlight(id),
      focusFlight: (id) => {
        const f = this.radarMod.getFlight(id);
        if (!f) return;
        this.select({ kind: 'flight', id: f.id, label: f.source === 'live' ? `${f.callsign} (Live ADS-B)` : `${f.callsign} · ${f.from} → ${f.to}`, lat: f.lat, lon: f.lon });
        this.setNpc({ lat: f.lat, lon: f.lon });
        this.flyTo({ lat: f.lat, lon: f.lon }, { distance: Math.min(this.dist, 42), durationMs: 1100 });
      },
    };
    this.sun = subSolar(this.time); this.moon = subLunar(this.time);
    const tl = new TextureLoader(); let n = 0;
    const load = (f: string, srgb: boolean, done?: (t: Texture) => void): Texture => {
      const t = tl.load(`/textures/${f}.webp`, () => { this.loadProgress = ++n / 5; done?.(t); if (n >= 3) this.ready = true; this.dirty = true; });
      t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; t.wrapS = RepeatWrapping; t.anisotropy = 4; if (!srgb) { t.generateMipmaps = false; t.minFilter = LinearFilter; } return t;
    };
    const textures = {
      relief: load('relief', false, (t) => { loadElevation(t.image as HTMLImageElement); }), day: load('day', true), night: load('night', true), clouds: load('clouds', false), moon: load('moon', true),
    };
    const self = this;
    this.ctx = {
      scene: this.scene, world: this.world, camera: this.camera, renderer: this.renderer, labels: this.labels, uniforms: this.uniforms, isMobile, textures,
      settings: () => self.eff, mode: () => self.mode, morph: () => self.morph, timeMs: () => self.time, sunPoint: () => self.sun, moonPoint: () => self.moon, npc: () => self.npc,
      project: (la, lo, a, o) => projectTo(la, lo, a, self.morph, o), elevation: elevationM,
      select: (x) => self.select(x), selection: () => self.selection, requestSnapshot: () => { self.dirty = true; },
    };
    this.surface = createEarthSurface(textures, this.uniforms, isMobile, this.isSoftwareGl); this.world.add(this.surface.mesh); this.paths = new PathLayer(this.ctx); this.eff = this.s;
    this.lodLabels = new LodLabelOverlay(this.labels);
    void createBorders(this.uniforms, textures.relief, isMobile).then((b) => { if (!this.disposed) { this.borders = b; this.world.add(b); this.applySettings(); } });
    for (const m of [...this.modules, this.flightSim, this.raceSim]) { m.init(this.ctx); m.onSettings?.(this.s, this.ctx); }
    this.snap = this.buildSnapshot();
    this.bindInput();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host); this.resize();
    this.raf = requestAnimationFrame(this.frame);
  }

  // ── public API
  subscribe(cb: (s: EngineSnapshot) => void): () => void { this.subs.add(cb); cb(this.snap); return () => { this.subs.delete(cb); }; }
  getSnapshot(): EngineSnapshot { return (this.snap = this.buildSnapshot()); }
  private emitSnapshot(): void {
    if (this.disposed) return;
    this.dirty = false;
    this.lastSnap = performance.now();
    this.snap = this.buildSnapshot();
    for (const cb of this.subs) cb(this.snap);
  }
  setSettings(p: Partial<EngineSettings>): void {
    const o = this.s; this.s = { ...o, ...p }; const s = this.s;
    if (s.projection !== o.projection) {
      this.morphTarget = s.projection === 'globe' ? 1 : 0;
      if (s.projection === 'globe' && this.dist > 90) this.flyTo({ lat: 22, lon: this.npc.lon }, { distance: GLOBE_DIST });
      else if (s.projection === 'plane' && this.dist > 45) this.resetView();
    }
    if (s.viewMode === 'eye' && o.viewMode !== 'eye') {
      this.eyeAnchorAltM = s.eyeAltitudeM;
      this.farZoom = 1;
      this.farOrbitYaw = 0;
      this.farOrbitPitch = 0;
      this.aimEye();
      const dp = defaultPitchForAltitude(s.eyeAltitudeM);
      if (dp !== null) this.eyePitch = dp;
    }
    if (s.viewMode === 'eye' && s.eyeAltitudeM !== o.eyeAltitudeM) {
      this.eyeAnchorAltM = s.eyeAltitudeM;
      this.farZoom = 1;
      if ((s.eyeAltitudeM >= FAR_EYE_M) !== (o.eyeAltitudeM >= FAR_EYE_M) || s.eyeAltitudeM >= FAR_EYE_M) {
        this.farOrbitYaw = 0;
        this.farOrbitPitch = 0;
      }
      if (s.eyeAltitudeM >= FAR_EYE_M) this.eyeAlt = 0;
      const dp = defaultPitchForAltitude(s.eyeAltitudeM);
      if (dp !== null && s.eyeAltitudeM < FAR_EYE_M) this.eyePitch = dp;
      else if (s.eyeAltitudeM <= 5000 && o.eyeAltitudeM > 5000) this.eyePitch = Math.max(this.eyePitch, 4);
    }
    if (s.analemma !== o.analemma) {
      if (s.analemma === 'off') { if (this.savedTime !== null) { this.time = this.savedTime; this.savedTime = null; } }
      else {
        this.savedTime ??= this.time; const b = s.analemma.startsWith('moon') ? subLunar(this.time) : subSolar(this.time), globe = s.analemma.endsWith('Globe');
        this.s = { ...s, projection: globe ? 'globe' : 'plane', viewMode: 'map', tiltDeg: globe ? 38 : 52 }; this.morphTarget = globe ? 1 : 0; this.pitch = 0; this.flyTo({ lat: 0, lon: b.lon }, { distance: globe ? 62 : 120 });
      }
    }
    if (s.dome !== o.dome && s.dome !== 'off') {
      const st = DOME_STATIONS[s.dome];
      if (st) this.setNpc(st);
      if (s.viewMode !== 'eye') {
        this.s = { ...this.s, projection: 'plane', tiltDeg: 52 };
        this.morphTarget = 0;
        this.pitch = 0;
        this.flyTo(this.npc, { distance: 190 });
      } else {
        this.aimEye();
      }
    }
    this.applySettings();
  }
  private applySettings(): void {
    const s = this.s; this.eff = this.mode !== 'explore' ? { ...s, ...SIM_MASK } : s.viewMode === 'eye' ? { ...s, ...EYE_MASK } : s;
    const syncExag = terrainSyncExag(this.eff.flightExag);
    this.uniforms.uReliefExag.value = syncExag / 1000 / KM_PER_UNIT;
    this.uniforms.uDrain.value = this.eff.drainWater ? 1.0 : 0.0;
    this.surface?.setMode(this.eff.terrainMode); this.surface?.setGraticule(this.eff.showGraticule);
    this.surface?.setExaggeration(syncExag);
    this.surface?.setDrainWater(this.eff.drainWater);
    this.surface?.setShadingStyle(this.eff.shadingStyle);
    this.surface?.setContours(this.eff.reliefContours);
    this.surface?.setHachures(this.eff.reliefHachures);
    if (this.borders) this.borders.visible = this.eff.showBorders && (this.mode === 'explore' || this.mode === 'flight') && (s.viewMode === 'map' || this.mode === 'flight' || s.eyeAltitudeM > 200000);
    for (const m of this.modules) m.onSettings?.(this.eff, this.ctx);
    this.emitSnapshot();
  }
  setTime(ms: number): void { this.time = ms; this.emitSnapshot(); } now(): void { this.savedTime = null; this.setTime(Date.now()); this.speed = 1; this.playing = false; this.emitSnapshot(); }
  shiftHours(h: number): void { this.setTime(this.time + h * 3600000); }
  setPlaying(p: boolean): void { this.playing = p; this.emitSnapshot(); } setSpeed(s: number): void { this.speed = s; this.emitSnapshot(); }
  setNpc(p: LatLon): void { this.npc = { lat: clamp(p.lat, -89.9, 89.9), lon: wrapLon(p.lon) }; this.emitSnapshot(); }
  flyTo(p: LatLon, o: { distance?: number; durationMs?: number; tiltDeg?: number; azDeg?: number } = {}): void {
    const d1 = o.distance ?? 34, home = p.lat > 89.9;
    let a1 = o.azDeg !== undefined ? o.azDeg : home ? 0 : p.lon;
    a1 = this.az + wrapLon(a1 - this.az);
    if (o.tiltDeg !== undefined) {
      this.s = { ...this.s, tiltDeg: clamp(o.tiltDeg, 0, 85) };
      this.pitch = 0;
      this.emitSnapshot();
    }
    this.fly = { from: { lat: Math.min(this.focus.lat, 89.99), lon: this.focus.lon }, to: { lat: Math.max(p.lat, -89), lon: p.lon }, d0: this.dist, d1, az0: this.az, az1: a1, t: 0, dur: Math.max(0.001, (o.durationMs ?? 1600) / 1000) };
  }
  steer(x: number, y: number): void { this.steerX = x; this.steerY = y; this.keySteer = false; }
  orbit(dy: number, dp: number): void {
    if (this.s.viewMode === 'eye') {
      if (this.s.eyeAltitudeM >= FAR_EYE_M) {
        this.farOrbitYaw = wrapLon(this.farOrbitYaw + dy);
        this.farOrbitPitch = clamp(this.farOrbitPitch + dp, -165, 85);
      } else {
        this.eyeYaw = (this.eyeYaw + dy + 360) % 360;
        this.eyePitch = clamp(this.eyePitch + dp, -89, 89);
      }
      return;
    }
    this.fly = null; this.az += dy; this.pitch = clamp(this.pitch + dp, -this.s.tiltDeg, 86 - this.s.tiltDeg);
  }
  zoomBy(f: number): void {
    const sim = this.sim();
    if (sim) { sim.zoomBy(f); return; }
    if (this.s.viewMode === 'eye') {
      const next = applyEyeZoomStep({ eyeAltitudeM: this.s.eyeAltitudeM, eyeAnchorAltM: this.eyeAnchorAltM, eyeFov: this.eyeFov, farZoom: this.farZoom, eyePitch: this.eyePitch }, f);
      this.eyeFov = next.eyeFov;
      this.farZoom = next.farZoom;
      this.eyePitch = next.eyePitch;
      this.eyeAnchorAltM = next.eyeAnchorAltM;
      if (next.eyeAltitudeM !== this.s.eyeAltitudeM) {
        if (next.eyeAltitudeM >= FAR_EYE_M) this.eyeAlt = 0;
        this.s = { ...this.s, eyeAltitudeM: next.eyeAltitudeM };
        this.applySettings();
      }
      return;
    }
    this.distTarget = clamp(this.distTarget / f, 1.2, 620);
  }
  zoomToDistance(distance: number): void {
    const sim = this.sim();
    if (sim) return;
    this.fly = null;
    if (this.s.viewMode === 'eye') {
      this.s = { ...this.s, viewMode: 'map' };
      this.applySettings();
    }
    this.distTarget = clamp(distance, 1.2, 620);
    this.emitSnapshot();
  }
  resetView(): void { this.pitch = this.camera.aspect < 1 ? -12 : 0; if (this.s.viewMode === 'eye') { this.resetLook(); return; } if (this.morphTarget === 1) this.flyTo({ ...START_VIEW }, { distance: GLOBE_DIST, tiltDeg: 52, azDeg: START_VIEW.lon }); else this.flyTo({ lat: 90, lon: 0 }, { distance: HOME_DIST }); }
  /** Point the observer at whichever body is up, sun first. */
  private aimEye(): void { const a = altAz(this.npc, subSolar(this.time)), m = altAz(this.npc, subLunar(this.time)), t = a.altitude > -8 ? a : m.altitude > 0 ? m : null; this.eyeYaw = t ? t.azimuth : 0; this.eyePitch = t ? clamp(t.altitude - 30, 9, 58) : 12; this.eyeFov = 75; }
  select(x: Selection | null): void { this.selection = x; this.emitSnapshot(); }
  addRulerPoint(p: LatLon): void { this.ruler = [...this.ruler, p]; this.emitSnapshot(); } clearRuler(): void { this.ruler = []; this.emitSnapshot(); }
  setRoute(p: (LatLon & { name: string })[] | null): void { this.route = p && p.length > 1 ? { points: p, flying: false, progress: 0 } : null; this.emitSnapshot(); }
  flyRoute(on: boolean): void { if (this.route) this.route.flying = on; this.emitSnapshot(); }
  startFlight(x: FlightStart): void { if (this.raceSim.active) this.raceSim.stop(this.ctx); this.mode = 'flight'; this.applySettings(); this.flightSim.start(x, this.ctx); this.emitSnapshot(); }
  stopFlight(): void { if (this.flightSim.active) this.flightSim.stop(this.ctx); this.mode = 'explore'; this.resetCam(); }
  startRace(x: RaceStart): void { if (this.flightSim.active) this.flightSim.stop(this.ctx); this.mode = 'race'; this.applySettings(); this.raceSim.start(x, this.ctx); this.emitSnapshot(); }
  stopRace(): void { if (this.raceSim.active) this.raceSim.stop(this.ctx); this.mode = 'explore'; this.resetCam(); }
  setControls(c: Partial<ControlInput>): void { this.sim()?.setControls(c); }
  setGyro(g: { steer: number; pitch: number } | null): void { this.sim()?.setGyro(g); }
  look(y: number, p: number): void { this.sim()?.look(y, p); }
  resetLook(): void {
    const sim = this.sim();
    if (sim) { sim.resetLook(); return; }
    if (this.s.viewMode === 'eye') {
      this.farZoom = 1;
      this.farOrbitYaw = 0;
      this.farOrbitPitch = 0;
      this.eyeFov = 75;
      if (this.eyeAnchorAltM > 0 && this.eyeAnchorAltM !== this.s.eyeAltitudeM && this.s.eyeAltitudeM > this.eyeAnchorAltM) {
        this.s = { ...this.s, eyeAltitudeM: this.eyeAnchorAltM };
        this.applySettings();
      }
      this.aimEye();
      const dp = defaultPitchForAltitude(this.s.eyeAltitudeM);
      if (dp !== null) this.eyePitch = dp;
    }
  }
  dispose(): void {
    this.disposed = true; cancelAnimationFrame(this.raf); clearTimeout(this.swTimer); this.abort.abort(); this.ro.disconnect();
    for (const m of [...this.modules, this.flightSim, this.raceSim]) m.dispose?.();
    this.lodLabels?.dispose(); this.paths.dispose(); this.surface?.dispose(); this.renderer.dispose(); this.renderer.domElement.remove(); this.labels.remove(); this.subs.clear();
  }

  // ── internals
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = (): void => {
      if (this.disposed) { if (sync) gl.deleteSync(sync); return; }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.swTimer = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.swTimer = window.setTimeout(cb, 80);
      }
    };
    this.swTimer = window.setTimeout(poll, 5);
  }
  private sim() { return this.mode === 'flight' && this.flightSim.active ? this.flightSim : this.mode === 'race' && this.raceSim.active ? this.raceSim : null; }
  private resetCam(): void { this.camera.near = 0.1; this.camera.far = 4000; this.camera.fov = 45; this.camera.up.set(0, 1, 0); this.camera.updateProjectionMatrix(); this.applySettings(); }
  private govT = 0; private govN = 0; private scale = 1;
  /** Trades resolution for frame rate on weak GPUs: checks once per second, steps between 45 % and 100 %. */
  private governResolution(t: number): void {
    if (this.isSoftwareGl) return;
    this.govN++; const span = t - this.govT; if (span < 1000) return;
    const fps = (this.govN * 1000) / span; this.govT = t; this.govN = 0; if (span > 3000 || !this.ready) return;
    const next = fps < 26 ? Math.max(0.45, this.scale * 0.75) : fps > 56 ? Math.min(1, this.scale * 1.12) : this.scale;
    if (next !== this.scale) { this.scale = next; this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.ctx.isMobile ? 1.5 : 2) * next); this.resize(); }
  }
  private resize(): void { const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  private readonly frame = (t: number): void => {
    if (this.disposed) return;
    if (!this.isSoftwareGl) this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (t - (this.last || t)) / 1000); this.last = t; if (dt > 0) this.fps += (1 / dt - this.fps) * 0.05;
    if (this.playing) {
      if (this.eff.analemma === 'off') this.time += dt * 1000 * this.speed;
      else for (this.stepAcc += dt * 30; this.stepAcc >= 1; this.stepAcc--) this.time += this.eff.analemma.startsWith('moon') ? LUNAR_DAY_MS : SOLAR_DAY_MS;
    }
    this.uniforms.uTime.value += dt; this.sun = subSolar(this.time); this.moon = subLunar(this.time);
    const la = this.sun.lat * RAD, lo = this.sun.lon * RAD; this.uniforms.uSunDir.value.set(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo));
    if (Math.abs(this.morphTarget - this.morph) > 1e-4) {
      const d = this.morphTarget - this.morph; this.morph = Math.abs(d) < 0.002 ? this.morphTarget : this.morph + d * Math.min(1, dt * 3.2) ;
      this.uniforms.uMorph.value = this.morph; for (const m of this.modules) m.onMorph?.(this.morph, this.ctx);
      this.flightSim.onMorph?.(this.morph, this.ctx); this.raceSim.onMorph?.(this.morph, this.ctx); this.paths.onMorph(this.morph); this.dirty = true;
    }
    const ft = this.eff.flip === 'none' ? 0 : Math.PI, eye = this.s.viewMode === 'eye'; this.flipAngle += (ft - this.flipAngle) * Math.min(1, dt * 4);
    if (this.eff.flip === 'none' && (eye || this.mode !== 'explore')) this.flipAngle = 0; if (Math.abs(ft - this.flipAngle) < 0.002) this.flipAngle = ft;
    this.world.rotation.set(this.s.flip === 'z' ? 0 : this.flipAngle, 0, this.s.flip === 'z' ? this.flipAngle : 0);
    if ((this.steerX || this.steerY) && this.mode === 'explore') {
      const k = Math.min(1, Math.hypot(this.steerX, this.steerY)), a = Math.atan2(this.steerX, this.steerY) * DEG;
      if (eye) { const b = this.eyeYaw + a; this.npcHeading = (b + 360) % 360; this.setNpc(destination(this.npc, b, k * dt * (25 + Math.min(this.s.eyeAltitudeM, 420000) * 0.002))); }
      else if (this.s.steerTarget === 'npc') { const b = (this.morph > 0.5 ? this.focus.lon : this.npc.lon) - this.az + a; this.npcHeading = ((b % 360) + 360) % 360; this.setNpc(destination(this.npc, b, k * dt * clamp(this.dist * 9, 20, 1500))); if (this.dist < 150 && !this.fly) this.moveFocus(this.npc, Math.min(1, dt * 5)); }
      else { this.fly = null; const l0 = this.focus.lon, p = destination(this.focus.lat > 89.98 ? { lat: 89.98, lon: this.az } : this.focus, (this.focus.lat > 89.98 ? 0 : this.focus.lon - this.az) + a, k * dt * clamp(this.dist * 22, 40, 5000)); if (p.lat > -89.5) { this.focus = p; if (this.morph > 0.5) this.az += wrapLon(p.lon - l0); } }
    }
    if (this.route?.flying) { this.route.progress += dt / 20; if (this.route.progress >= 1) { this.route.progress = 1; this.route.flying = false; } if (this.dist < 150 && !eye && this.route.flying) { this.fly = null; this.moveFocus(this.paths.planePos, Math.min(1, dt * 3)); } }
    for (const m of this.modules) m.update?.(dt, this.ctx);
    const followId = this.radarMod.getSnapshot().followingId;
    if (followId && this.mode === 'explore' && !eye && !this.fly) {
      const f = this.radarMod.getFlight(followId);
      if (f && f.phase !== 'ground') this.moveFocus(f, Math.min(1, dt * 4));
      else this.radarMod.setFollowing(null);
    }
    const sim = this.sim();
    if (sim) { sim.update?.(dt, this.ctx); sim.updateCamera(dt, this.camera, this.ctx); } else if (eye) this.updateEyeCamera(dt); else this.updateExploreCamera(dt);
    this.updateSky(eye, !!sim); this.paths.update(this.ruler, this.route, this.camera.position.distanceTo(this.v1), this.mode === 'explore' && !eye);
    this.governResolution(t);
    // Vehicle-aware LOD drives mesh triangle count, shader relief sharpness, and city/peak label density
    let lodCenter: LatLon = this.focus;
    if (this.mode === 'flight' && this.flightSim.active) {
      const fs = this.flightSim.snapshot();
      lodCenter = fs;
      this.vehicleLod = computeVehicleLod({ mode: 'flight', vehicleId: fs.aircraft, speedKmh: fs.speedKmh, altitudeM: fs.altitudeM, reliefDetail: this.s.reliefDetail });
    } else if (this.mode === 'race' && this.raceSim.active) {
      const rs = this.raceSim.snapshot();
      const rt = getTrack(rs.trackId);
      lodCenter = rs;
      this.vehicleLod = computeVehicleLod({ mode: 'race', vehicleId: rt.vehicle, speedKmh: rs.speedKmh, altitudeM: rt.altitude.cruiseM, reliefDetail: this.s.reliefDetail });
    } else {
      lodCenter = eye ? this.npc : this.focus;
      this.vehicleLod = computeVehicleLod({ mode: 'explore', cameraDistance: eye ? Math.max(4, this.s.eyeAltitudeM / 2000) : this.dist, reliefDetail: this.s.reliefDetail });
    }
    this.surface?.setMeshDensity(this.vehicleLod.meshDensity);
    this.surface?.setDetailBoost(this.vehicleLod.reliefDetailBoost);
    this.surface?.setDetail(this.mode !== 'explore' || this.s.viewMode === 'eye' || this.dist < 42);
    this.world.updateMatrixWorld();
    this.camera.updateMatrixWorld();
    this.lodLabels?.update(dt, lodCenter, this.vehicleLod, this.ctx);
    this.renderer.render(this.scene, this.camera);
    if (this.dirty ? t - this.lastSnap > 40 : t - this.lastSnap > SNAP_MS) { this.dirty = false; this.lastSnap = t; this.snap = this.buildSnapshot(); for (const cb of this.subs) cb(this.snap); }
    if (this.isSoftwareGl) this.afterDraw(() => { if (!this.disposed) this.raf = requestAnimationFrame(this.frame); });
  };
  /** Portrait screens need more distance to fit the disk; close-ups need less of it. */
  private fit(): number { return Math.max(1, (0.8 + 0.33 * clamp((this.dist - 40) / 120, 0, 1)) / this.camera.aspect); }
  private moveFocus(p: LatLon, k: number): void { const l0 = this.focus.lon; this.focus = interpolateGreatCircle(this.focus, p, k); this.az += wrapLon(this.focus.lon - l0); }
  private updateExploreCamera(dt: number): void {
    if (this.fly) {
      const f = this.fly; f.t = Math.min(1, f.t + dt / f.dur); const e = f.t * f.t * (3 - 2 * f.t);
      this.focus = f.t >= 1 ? { ...f.to } : interpolateGreatCircle(f.from, f.to, e); this.dist = this.distTarget = f.d0 + (f.d1 - f.d0) * e; this.az = f.az0 + (f.az1 - f.az0) * e; if (f.t >= 1) this.fly = null;
    }
    this.dist += (this.distTarget - this.dist) * Math.min(1, dt * 8);
    const m = this.morph, F = this.focus, d = this.dist * this.fit(), wide = m * clamp((this.dist - 14) / 50, 0, 1), rel = (this.az - F.lon) * RAD;
    const drain = this.s.drainWater;
    const ground = terrainHeightUnits(elevationM(F.lat, F.lon), drain, this.s.flightExag) * clamp(1 - this.dist / 160, 0, 1);
    const tilt = (this.s.tiltDeg + this.pitch) * (1 - wide * 0.75) * RAD, n = this.v2, no = this.v3, e = this.v4;
    projectTo(F.lat, F.lon, ground, m, this.v1); normalAt(F.lat, F.lon, m, n); tangentAt(F.lat, F.lon, m, no, e);
    // dir: horizontal direction from focus towards the camera
    const dir = no.multiplyScalar(-Math.cos(rel)).addScaledVector(e, Math.sin(rel)), st = Math.sin(tilt), ct = Math.cos(tilt);
    this.camera.position.copy(this.v1).addScaledVector(n, d * ct).addScaledVector(dir, d * st); this.camera.up.copy(n).multiplyScalar(st).addScaledVector(dir, -ct);
    // Prevent camera from diving underneath the surrounding drained basin walls or sea-level datum on deep trenches
    if (m < 0.25 && this.s.viewMode === 'map' && this.dist < 140) {
      const camLL = unproject(this.camera.position, m);
      const localFloor = Number.isFinite(camLL.lat) && camLL.lat > -90
        ? Math.max(0.8, terrainHeightUnits(Math.max(0, elevationM(camLL.lat, camLL.lon)), drain, this.s.flightExag) + 1.2)
        : 1.2;
      if (this.camera.position.y < localFloor) this.camera.position.y = localFloor;
    }
    if (m > 0) this.v1.multiplyScalar(1 - wide * 0.85);
    else {
      const widePlane = clamp((this.dist - 140) / 70, 0, 1);
      this.v1.multiplyScalar(1 - widePlane * 0.92).addScaledVector(dir, clamp((this.dist - 150) / 80, 0, 1) * 13 * (1 - widePlane * 0.5));
    }
    // Fixed frame: the map camera does not follow the disk flip, so the underside turns into view
    this.camera.near = Math.max(0.02, d * 0.02); this.camera.far = d * 2 + 900; this.camera.fov = 45; this.camera.updateProjectionMatrix(); this.camera.lookAt(this.v1);
  }
  /** Height of the coarse Earth mesh here, so the observer never ends up underneath it. */
  private meshRelief(p: LatLon): number {
    const nx = this.ctx.isMobile ? 512 : 900, ny = nx / 2, u = ((p.lon + 180) / 360) * nx, v = ((90 - p.lat) / 180) * ny, x = Math.floor(u), y = Math.min(ny - 1, Math.floor(v)), fx = u - x, fy = v - y;
    const h = (i: number, j: number): number => reliefUnits(Math.max(0, elevationM(90 - (j / ny) * 180, wrapLon((i / nx) * 360 - 180)))); return (h(x, y) * (1 - fx) + h(x + 1, y) * fx) * (1 - fy) + (h(x, y + 1) * (1 - fx) + h(x + 1, y + 1) * fx) * fy + 0.006;
  }
  private updateEyeCamera(dt: number): void {
    const s = this.s, c = this.camera, m = this.morph; this.world.updateMatrixWorld();
    if (s.eyeAltitudeM >= FAR_EYE_M) { // telescope view from the Moon / the Sun with full 3D orbit + wide zoom out
      const sunView = s.eyeAltitudeM > 1e10, b = sunView ? this.sun : this.moon;
      const pose = computeFarEyePose(
        { subBody: b, morph: m, sunView, orbitYawDeg: this.farOrbitYaw, orbitPitchDeg: this.farOrbitPitch, farZoom: this.farZoom, aspect: c.aspect },
        c.position,
        c.up,
      );
      this.v1.set(0, 0, 0);
      c.fov = pose.fov; c.near = pose.near; c.far = pose.far; c.updateProjectionMatrix(); c.lookAt(this.v1);
      return;
    }
    const eyeU = eyeUnits(s.eyeAltitudeM);
    const relief = Math.max(reliefUnits(Math.max(0, elevationM(this.npc.lat, this.npc.lon))), this.meshRelief(this.npc)), want = Math.log(relief + eyeU);
    this.eyeAlt = this.eyeAlt === 0 ? want : this.eyeAlt + (want - this.eyeAlt) * Math.min(1, dt * 4);
    projectTo(this.npc.lat, this.npc.lon, Math.exp(this.eyeAlt), m, c.position); normalAt(this.npc.lat, this.npc.lon, m, this.v2); tangentAt(this.npc.lat, this.npc.lon, m, this.v3, this.v4);
    const y = this.eyeYaw * RAD, p = this.eyePitch * RAD; this.v1.copy(c.position).addScaledVector(this.v3, Math.cos(p) * Math.cos(y)).addScaledVector(this.v4, Math.cos(p) * Math.sin(y)).addScaledVector(this.v2, Math.sin(p));
    c.up.copy(this.v2); c.near = clamp(eyeU * 0.25, 0.002, 0.3); c.far = Math.max(420, eyeU * 3 + 320); c.fov = this.eyeFov * (c.aspect < 1 ? 1.15 : 1); c.updateProjectionMatrix(); c.lookAt(this.v1);
  }
  private updateSky(eye: boolean, sim: boolean): void {
    const c = this.camera, u = this.surface!.uniforms, far = eye && this.s.eyeAltitudeM >= FAR_EYE_M, local = (eye && !far) || sim; let h = 0;
    normalAt(this.npc.lat, this.npc.lon, 1, u.uNpc.value); u.uHorizon.value = Math.max(0.012, Math.acos(6371 / (6371 + Math.max(2, Math.min(this.s.eyeAltitudeM, FAR_EYE_M)) / 1000)));
    let anchor = this.npc;
    if (local) { this.world.updateMatrixWorld(); this.v1.copy(c.position); this.world.worldToLocal(this.v1); if (sim) { const p = unproject(this.v1, this.morph); this.hit.lat = clamp(p.lat, -90, 90); this.hit.lon = p.lon; anchor = this.hit; } h = this.morph < 1e-3 ? this.v1.y : Math.hypot(this.v1.x, this.v1.y - (GLOBE_R * this.morph - GLOBE_R / this.morph), this.v1.z) - GLOBE_R / this.morph; }
    const den = local ? Math.exp(-Math.max(0, h) / 3.2) : 0; this.bodies.place(c, anchor, local, den, Math.sqrt(Math.max(0, 1 - (GLOBE_R / (GLOBE_R + Math.max(0, h))) ** 2)) * this.morph);
    u.uHaze.value = local ? 0.048 * den + 0.0015 : 0; u.uHazeCol.value.copy(this.bodies.haze); u.uNightFloor.value = local ? 0.18 : 0.55;
  }
  private setRay(x: number, y: number): void { const r = this.renderer.domElement.getBoundingClientRect(); this.ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); this.ray.setFromCamera(this.ndc, this.camera); }
  /** Analytic ray/cap intersection into this.hit; no allocation. */
  private pickSurface(): boolean {
    this.world.updateMatrixWorld(); this.inv.copy(this.world.matrixWorld).invert(); const o = this.ro3.copy(this.ray.ray.origin).applyMatrix4(this.inv), d = this.rd3.copy(this.ray.ray.direction).transformDirection(this.inv); let t: number;
    if (this.morph < 1e-3) t = -o.y / d.y;
    else { const r = GLOBE_R / this.morph, cy = GLOBE_R * this.morph - r; o.y -= cy; const b = o.dot(d), q = b * b - o.lengthSq() + r * r; if (q < 0) return false; const e = Math.sqrt(q); t = -b - e; o.y += cy; if (this.morph < 0.999) { this.v1.copy(o).addScaledVector(d, t); if (t < 0 || unproject(this.v1, this.morph).lat < -90) t = -b + e; } }
    if (!(t > 0)) return false; const p = unproject(this.v1.copy(o).addScaledVector(d, t), this.morph); if (p.lat < -90) return false; this.hit.lat = p.lat; this.hit.lon = p.lon; return true;
  }
  private tap(x: number, y: number): void {
    if (this.mode !== 'explore') return; this.setRay(x, y); let best: (Selection & { distance: number }) | null = null;
    if (!this.s.rulerActive) for (const m of this.modules) { const h = m.pick?.(this.ray, this.ctx); if (h && (!best || h.distance < best.distance)) best = h; }
    if (best) { this.select({ kind: best.kind, id: best.id, label: best.label, lat: best.lat, lon: best.lon }); return; }
    if (this.s.viewMode === 'eye') return;
    if (!this.pickSurface()) { this.select(null); return; }
    const p = { lat: this.hit.lat, lon: this.hit.lon }; if (this.s.rulerActive) this.addRulerPoint(p); else this.setNpc(p);
  }
  private pan(dx: number, dy: number): void {
    this.fly = null; this.radarMod.setFollowing(null); const k = (this.dist * this.fit() * 0.83) / this.host.clientHeight, km = Math.hypot(dx, dy) * k * 200, a = Math.atan2(-dx, dy) * DEG;
    const p = destination(this.focus.lat > 89.98 ? { lat: 89.98, lon: this.az } : this.focus, (this.focus.lat > 89.98 ? 0 : this.focus.lon - this.az) + a, km), l0 = this.focus.lon;
    if (this.morph > 0.5) { if (Math.abs(p.lat) < 86) { this.focus = p; this.az += wrapLon(p.lon - l0); } } else if (p.lat > -89) this.focus = p;
  }
  private bindInput(): void {
    const el = this.renderer.domElement, o = { signal: this.abort.signal }, ptr = new Map<number, { x: number; y: number }>(); let moved = 0, pinch = 0;
    el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptr.size === 1) { moved = 0; if (this.mode === 'explore' && this.s.viewMode === 'map' && this.lighthouse) { this.setRay(e.clientX, e.clientY); this.orbDrag = this.lighthouse.hitOrb(this.ray); } } else this.orbDrag = false; pinch = 0; }, o);
    el.addEventListener('pointermove', (e) => {
      const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (ptr.size >= 2) { const [a, b] = [...ptr.values()] as [{ x: number; y: number }, { x: number; y: number }]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch > 0) this.zoomBy(d / pinch); pinch = d; return; }
      if (this.orbDrag && this.lighthouse) { this.setSettings({ eyeAltitudeM: this.lighthouse.dragAltitude(this.s.eyeAltitudeM, -dy) }); return; }
      if (moved < 5) return; if (this.sim()) this.look(dx * 0.25, dy * 0.25);
      else if (this.s.viewMode === 'eye') {
        if (((e.buttons & 2) || e.shiftKey) && this.s.eyeAltitudeM < FAR_EYE_M) {
          const spanKm = Math.max(2, Math.min(1800, this.s.eyeAltitudeM * 0.004 + 1.5));
          const b = this.eyeYaw + Math.atan2(-dx, dy) * DEG;
          this.setNpc(destination(this.npc, b, Math.hypot(dx, dy) * spanKm * 0.015));
        } else {
          const k = this.s.eyeAltitudeM >= FAR_EYE_M ? 0.35 : Math.max(0.22, (this.eyeFov / Math.max(320, this.host.clientHeight)) * 2.4);
          this.orbit(-dx * k, dy * k);
        }
      }
      else if ((this.morph > 0.5 || this.dist < 140) && !(e.buttons & 2) && !e.shiftKey) this.pan(dx, dy); else this.orbit(-dx * 0.3, -dy * 0.25);
    }, o);
    const up = (e: PointerEvent): void => { if (ptr.delete(e.pointerId) && ptr.size === 0 && moved < 5 && !this.orbDrag && e.type === 'pointerup') this.tap(e.clientX, e.clientY); pinch = 0; };
    el.addEventListener('pointerup', up, o); el.addEventListener('pointercancel', up, o);
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomBy(Math.exp(-e.deltaY * 0.0012)); }, { ...o, passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault(), o);
    const axis = (): void => { const k = this.keys, x = +(k.has('KeyD') || k.has('ArrowRight')) - +(k.has('KeyA') || k.has('ArrowLeft')), y = +(k.has('KeyW') || k.has('ArrowUp')) - +(k.has('KeyS') || k.has('ArrowDown')); if (x || y || this.keySteer) { this.steerX = x; this.steerY = y; this.keySteer = !!(x || y); } };
    addEventListener('keydown', (e) => {
      const t = e.target as HTMLElement | null; if (this.mode !== 'explore' || e.metaKey || e.ctrlKey || e.altKey || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.closest?.('[role=menu],[role=listbox],[role=dialog]')))) return;
      if (/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)) { this.keys.add(e.code); axis(); if (e.code.startsWith('Arrow')) e.preventDefault(); }
    }, o);
    addEventListener('keyup', (e) => { if (this.keys.delete(e.code)) axis(); }, o); addEventListener('blur', () => { if (this.keys.size) { this.keys.clear(); axis(); } }, o);
  }
  private sky(): SkySnapshot {
    const ph = moonPhase(this.time), s = altAz(this.npc, this.sun), m = altAz(this.npc, this.moon), a = s.altitude;
    const sub = (p: LatLon) => { const n = nearestPlace(p.lat, p.lon); return { lat: p.lat, lon: p.lon, placeName: n.name, cc: n.cc }; };
    return { sun: sub(this.sun), moon: sub(this.moon), moonPhaseName: ph.name, moonIllumination: ph.illumination, moonAgeDays: ph.ageDays,
      sunAltitude: a, sunAzimuth: s.azimuth, moonAltitude: m.altitude, moonAzimuth: m.azimuth, twilight: a > -0.833 ? 'day' : a > -6 ? 'civil' : a > -12 ? 'nautical' : a > -18 ? 'astronomical' : 'night',
      solarTimeHours: ((((this.npc.lon - this.sun.lon) / 15 + 12) % 24) + 24) % 24 };
  }
  private buildSnapshot(): EngineSnapshot {
    const sum = (p: LatLon[], f: (a: LatLon, b: LatLon) => number): number => p.reduce((s, x, i) => (i ? s + f(p[i - 1]!, x) : 0), 0);
    const eye = this.s.viewMode === 'eye';
    return { ready: this.ready, loadProgress: this.loadProgress, fps: Math.round(this.fps), mode: this.mode, settings: this.s, timeMs: this.time, playing: this.playing, speed: this.speed, morph: this.morph,
      npc: { ...this.npc, elevationM: elevationM(this.npc.lat, this.npc.lon), headingDeg: this.npcHeading }, cameraHeadingDeg: eye ? this.eyeYaw : (((this.focus.lon - this.az) % 360) + 360) % 360, cameraDistance: this.dist, cameraFocus: { lat: this.focus.lat, lon: this.focus.lon }, cameraAzDeg: this.az, sky: this.sky(), selection: this.selection,
      ruler: { points: this.ruler, greatCircleKm: sum(this.ruler, greatCircleKm), flatChordKm: sum(this.ruler, flatChordKm) },
      route: this.route && { ...this.route, greatCircleKm: sum(this.route.points, greatCircleKm), flatChordKm: sum(this.route.points, flatChordKm) },
      kobayashiLabelsVisible: this.s.showKobayashi && this.morph < 0.02 && (this.npc.lat <= -60 || this.selection?.kind === 'kobayashi'),
      radar: this.radarMod.getSnapshot(),
      vehicleLod: this.vehicleLod,
      flight: this.flightSim.active ? this.flightSim.snapshot() : null, race: this.raceSim.active ? this.raceSim.snapshot() : null };
  }
}
