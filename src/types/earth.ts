/**
 * LOCKED CONTRACT shared by engine, simulators and HUD. Owned by the lead: do not edit without asking.
 * Angles are degrees, times are epoch ms (UTC), distances km and altitudes metres unless a name says otherwise.
 */
import type { Camera, Group, PerspectiveCamera, Raycaster, Scene, Texture, Vector3, WebGLRenderer } from 'three';

// ───────── primitives
export interface LatLon { lat: number; lon: number }
export type Projection = 'plane' | 'globe';
export const TERRAIN_MODES = ['terrain', 'seasons', 'lidarXray', 'bathymetry', 'reliefSlope', 'infrared', 'sight', 'magneticOnly', 'weather', 'twilight'] as const;
export type TerrainMode = (typeof TERRAIN_MODES)[number];
export const SHADING_STYLES = ['swissImhof', 'eduardWarm', 'pattersonAtlas', 'satellite'] as const;
export type ShadingStyle = (typeof SHADING_STYLES)[number];
export const MAGNETIC_PRESETS = ['twoRing', 'equatorRing', 'fourPoleDielectric', 'planeOfInertia', 'birkelandHelix', 'doubleTorusCell', 'kobayashiOuterRing'] as const;
export type MagneticPreset = (typeof MAGNETIC_PRESETS)[number];
export const HISTORICAL_MAPS = ['gleason1892', 'mercator1569', 'piriReis1513', 'fraMauro1459', 'alIdrisi1154', 'ptolemy150', 'tartaria1587', 'antarctica1570'] as const;
export type HistoricalMapId = (typeof HISTORICAL_MAPS)[number];
export type FlipAxis = 'none' | 'x' | 'z';
export type AnalemmaPreset = 'off' | 'sunDisk' | 'sunGlobe' | 'moonDisk' | 'moonGlobe';
export type DomePreset = 'off' | 'observer' | 'rothera' | 'unionGlacier' | 'puntaArenas';
export type ViewMode = 'map' | 'eye';
/** Eye-view observer altitude presets, metres. */
export const EYE_ALTITUDES = [
  { id: 'ground', label: 'Walking', meters: 0 }, { id: 'tower', label: 'Lighthouse', meters: 60 },
  { id: 'hill', label: 'Hilltop', meters: 1000 }, { id: 'airliner', label: 'Airliner', meters: 11000 },
  { id: 'stratosphere', label: 'Stratosphere', meters: 35000 }, { id: 'iss', label: 'ISS', meters: 420000 },
  { id: 'moon', label: 'Moon', meters: 384400000 }, { id: 'sun', label: 'Sun', meters: 149597870700 },
] as const;
export type EyeAltitudeId = (typeof EYE_ALTITUDES)[number]['id'];
export type SteerTarget = 'npc' | 'camera';
export type AppMode = 'explore' | 'flight' | 'race';

// ───────── settings (UI → engine). engine.setSettings(patch) is the only way to change them.
export interface EngineSettings {
  projection: Projection;
  flip: FlipAxis;
  terrainMode: TerrainMode;
  viewMode: ViewMode;
  eyeAltitudeM: number;
  steerTarget: SteerTarget;
  /** 0 = straight down, 85 = near-horizontal */
  tiltDeg: number;
  magneticPreset: MagneticPreset | null;
  magneticCurrent: 'AC' | 'DC';
  analemma: AnalemmaPreset;
  dome: DomePreset;
  showSunClock: boolean;
  showTimeZones: boolean;
  showConstellations: boolean;
  showWanderingStars: boolean;
  showAurora: boolean;
  showBorders: boolean;
  showGraticule: boolean;
  showCities: boolean;
  showPeaks: boolean;
  showRivers: boolean;
  showWildlife: boolean;
  showHistoryNames: boolean;
  historicalMap: HistoricalMapId | null;
  historicalMapOpacity: number;
  showAntarctica: boolean;
  showLidarSites: boolean;
  showPyramids: boolean;
  showClouds: boolean;
  showDisasters: boolean;
  showFlights: boolean;
  flightMode: 'day24h' | 'live';
  flightExag: number;
  flightWaveSpeed: number;
  flightShowArcs: boolean;
  showYachts: boolean;
  showCables: boolean;
  showIss: boolean;
  showBathymetryFlow: boolean;
  /** Global active/dormant volcanoes, calderas, and the Pacific Ring of Fire belt. */
  showVolcanoes: boolean;
  /** Drain all oceans, inland seas, and lakes to expose pure topography and seabed. */
  drainWater: boolean;
  /** Controls Earth terrain mesh triangle density. Auto scales with active vehicle speed & zoom. */
  reliefDetail: 'auto' | 'high' | 'ultra';
  /** Cartographic relief shading style inspired by classic Swiss / Shaded Relief Archive plates. */
  shadingStyle: ShadingStyle;
  /** Anti-aliased major/minor topographic and bathymetric contour lines. */
  reliefContours: boolean;
  /** Hand-engraved Lehmann/Swiss rock cliff striations and slope hachures. */
  reliefHachures: boolean;
  /** Kobayashi labels are auto-gated by the engine; this only allows the layer at all. */
  showKobayashi: boolean;
  /** Animated global Jet Stream & Trade Wind flow ribbons (speed, direction, aviation corridors). */
  showJetStreams: boolean;
  rulerActive: boolean;
}
export const DEFAULT_SETTINGS: EngineSettings = {
  projection: 'globe', flip: 'none', terrainMode: 'terrain', viewMode: 'map', eyeAltitudeM: 0, steerTarget: 'npc', tiltDeg: 52,
  magneticPreset: null, magneticCurrent: 'DC', analemma: 'sunGlobe', dome: 'off',
  showSunClock: false, showTimeZones: false, showConstellations: false, showWanderingStars: false, showAurora: false,
  showBorders: true, showGraticule: false, showCities: true, showPeaks: false, showRivers: false, showWildlife: false,
  showHistoryNames: false, historicalMap: null, historicalMapOpacity: 0.7, showAntarctica: false, showLidarSites: false, showPyramids: false,
  showClouds: false, showDisasters: false, showFlights: false, flightMode: 'day24h', flightExag: 100, flightWaveSpeed: 60, flightShowArcs: true,
  showYachts: false, showCables: false, showIss: false,
  showBathymetryFlow: false, showVolcanoes: false, drainWater: false, reliefDetail: 'auto', shadingStyle: 'eduardWarm', reliefContours: true, reliefHachures: true, showKobayashi: false, showJetStreams: false, rulerActive: false,
};

// ───────── selection (what a detail card shows)
export const SELECTION_KINDS = ['place', 'peak', 'river', 'wildlife', 'antarctica', 'history', 'kobayashi', 'lidar', 'pyramid', 'volcano', 'disaster', 'flight', 'yacht', 'cable', 'iss', 'cern', 'moon', 'point'] as const;
export type SelectionKind = (typeof SELECTION_KINDS)[number];
/** id refers to the matching dataset in src/data. 'point' is a bare map tap. */
export interface Selection extends LatLon { kind: SelectionKind; id: string; label: string }

// ───────── shared data records
export interface ExternalLink { label: string; url: string; kind: 'webcam' | 'live' | 'video' | 'info' | 'operator' | 'data' }
export interface GeoFeature extends LatLon {
  id: string; kind: 'place' | 'peak' | 'river' | 'wildlife'; name: string; country: string;
  /** ISO 3166-1 alpha-2, '' when none */
  cc: string; elevationM?: number; population?: number; facts: string[]; wildlife?: string[]; food?: string[];
  links: ExternalLink[]; path?: LatLon[]; starter?: boolean; tz?: string;
}

// ───────── sky telemetry
export interface SubPoint extends LatLon { placeName: string; cc: string }
export interface SkySnapshot {
  sun: SubPoint; moon: SubPoint; moonPhaseName: string; moonIllumination: number; moonAgeDays: number;
  /** For the NPC observer */
  sunAltitude: number; sunAzimuth: number; moonAltitude: number; moonAzimuth: number;
  twilight: 'day' | 'civil' | 'nautical' | 'astronomical' | 'night'; solarTimeHours: number;
}

// ───────── free flight
export const AIRCRAFT_IDS = ['cessna', 'airliner', 'fighter', 'helicopter', 'shuttle'] as const;
export type AircraftId = (typeof AIRCRAFT_IDS)[number];
export const FLIGHT_CAMERAS = ['chase', 'cockpit', 'belly', 'overhead'] as const;
export type FlightCamera = (typeof FLIGHT_CAMERAS)[number];
export type QuestCategory = 'polar' | 'peaks' | 'australia' | 'pyramids' | 'archaeology' | 'cities' | 'continents';
export interface FlightRouteInfo {
  fromIata: string;
  toIata: string;
  fromCity: string;
  toCity: string;
  from: LatLon;
  to: LatLon;
  callsign?: string;
}
export interface FlightJetStreamState {
  inBelt: boolean;
  beltId: string;
  beltName: string;
  beltShort: string;
  windSpeedKmh: number;
  tailwindKmh: number;
  boostKmh: number;
  airspeedKmh: number;
  groundSpeedKmh: number;
  altitudeM: number;
  altitudeFactor: number;
  mode: 'tailwind_boost' | 'headwind_drag' | 'crosswind' | 'neutral';
  fuelSavedPct: number;
  timeSavedMinEstimate: number;
  reason: string;
  hex: string;
}
export interface FlightSnapshot extends LatLon {
  active: boolean; aircraft: AircraftId; camera: FlightCamera; altitudeM: number; speedKmh: number; headingDeg: number; pitchDeg: number; rollDeg: number;
  throttle: number; boost: boolean; paused: boolean; muted: boolean; zoom: number; lookYaw: number; lookPitch: number;
  /** Effective camera tilt (0 = top-down, 85 = near-horizon) */
  tiltDeg: number;
  gyroActive: boolean; discovered: number; totalLandmarks: number;
  nearest: { id: string; name: string; distanceKm: number; bearingDeg: number } | null;
  questCategory: QuestCategory | null; badges: string[];
  route: FlightRouteInfo | null;
  trail: readonly LatLon[];
  /** Cleared by the simulator itself 1.8 s after it appears. */
  toast: { id: number; title: string; body: string; kind: 'discovery' | 'badge' | 'jetstream' } | null;
  jetStream?: FlightJetStreamState | null;
}
export interface FlightStart extends LatLon { aircraft: AircraftId; headingDeg?: number; altitudeM?: number; route?: FlightRouteInfo }

// ───────── racing
export const RACE_CAMERAS = ['high10km', 'chase15m', 'spotter', 'moon', 'cockpit', 'overhead'] as const;
export type RaceCamera = (typeof RACE_CAMERAS)[number];
export type RaceDifficulty = 'chill' | 'standard' | 'turbo';
export const TRACK_IDS = ['tropics-bus', 'history-wonders', 'pyramid-circuit', 'emergency-flights', 'analemma-africa', 'eclipse-chase', 'antarctica-circle', 'continent-circle', 'telecom-cables', 'yacht-current', 'river-current', 'iss-orbit', 'subsea-trenches'] as const;
export type TrackId = (typeof TRACK_IDS)[number];
export type RacePhase = 'idle' | 'countdown' | 'racing' | 'paused' | 'finished';
export type EclipsePhase = 'C1' | 'BEADS' | 'C2' | 'MAX' | 'C3' | 'C4';
export interface RaceStart { trackId: TrackId; subRouteId: string; difficulty: RaceDifficulty }
export interface RaceSnapshot extends LatLon, RaceStart {
  phase: RacePhase; countdown: number; timeMs: number; bestMs: number | null; isNewRecord: boolean;
  position: number; racers: { id: string; name: string; progress: number; isPlayer: boolean; color: string }[];
  progress: number; distanceKm: number; totalKm: number; speedKmh: number; boostCharge: number; boosting: boolean; throttle: number;
  checkpointIndex: number; checkpointCount: number; nextCheckpoint: string; fact: string | null;
  camera: RaceCamera; zoom: number; lookYaw: number; lookPitch: number; gyroActive: boolean; eclipsePhase: EclipsePhase | null;
}

// ───────── flight radar
export type RadarMode = 'day24h' | 'live';
export type RadarLiveStatus = 'idle' | 'loading' | 'live' | 'error' | 'offline';
export type FlightPhase = 'climb' | 'cruise' | 'descent' | 'ground';
export interface RadarAircraft extends LatLon {
  id: string;
  callsign: string;
  airline: string;
  aircraftType: string;
  from: string;
  to: string;
  fromCity: string;
  toCity: string;
  source: RadarMode;
  altM: number;
  speedKmh: number;
  headingDeg: number;
  verticalRateMs: number;
  phase: FlightPhase;
  progress: number;
  distanceKm: number;
  remainingKm: number;
  flatChordKm: number;
  maxLatDeg: number;
  isPolar: boolean;
  originCountry?: string;
}
export interface RadarSnapshot {
  mode: RadarMode;
  liveStatus: RadarLiveStatus;
  liveMessage: string | null;
  liveUpdatedAt: number | null;
  totalCount: number;
  airborneCount: number;
  polarCount: number;
  waveTimeSec: number;
  wavePaused: boolean;
  activeHub: string | null;
  followingId: string | null;
  selectedFlight: RadarAircraft | null;
}

// ───────── vehicle-aware terrain & label LOD
export type VehicleLodTier = 'ultra' | 'high' | 'medium' | 'overview' | 'orbital';
export type MeshDensity = 'standard' | 'fine' | 'ultra';
export interface VehicleLodSnapshot {
  tier: VehicleLodTier;
  label: string;
  meshDensity: MeshDensity;
  maxCities: number;
  maxPeaks: number;
  showMinorFeatures: boolean;
  labelRadiusKm: number;
  maxLabels: number;
  cameraPullbackFactor: number;
  reliefDetailBoost: number;
}

// ───────── snapshot (engine → UI, ~8 Hz, new object each time)
export interface EngineSnapshot {
  ready: boolean; loadProgress: number; fps: number; mode: AppMode; settings: Readonly<EngineSettings>;
  timeMs: number; playing: boolean; speed: number;
  /** 0 plane … 1 globe */
  morph: number;
  npc: LatLon & { elevationM: number; headingDeg: number };
  cameraHeadingDeg: number; cameraDistance: number; cameraFocus: LatLon; cameraAzDeg: number;
  sky: SkySnapshot; selection: Selection | null;
  ruler: { points: LatLon[]; greatCircleKm: number; flatChordKm: number };
  route: { points: (LatLon & { name: string })[]; flying: boolean; progress: number; greatCircleKm: number; flatChordKm: number } | null;
  kobayashiLabelsVisible: boolean;
  radar: RadarSnapshot;
  vehicleLod: VehicleLodSnapshot;
  flight: FlightSnapshot | null; race: RaceSnapshot | null;
}

/** Normalised controls, -1..1. Set every time they change; engine keeps the last value. */
export interface ControlInput { steer: number; pitch: number; throttle: number; boost: boolean }

/** Implemented by EarthEngine. The only object the UI talks to. Also at window.__earth for tests. */
export interface IEarthEngine {
  subscribe(cb: (s: EngineSnapshot) => void): () => void;
  getSnapshot(): EngineSnapshot;
  setSettings(patch: Partial<EngineSettings>): void;
  // time
  setTime(ms: number): void; now(): void; shiftHours(h: number): void; setPlaying(p: boolean): void;
  /** simulated seconds per real second */
  setSpeed(s: number): void;
  // navigation
  setNpc(p: LatLon): void; flyTo(p: LatLon, opts?: { distance?: number; durationMs?: number; tiltDeg?: number; azDeg?: number }): void;
  /** Continuous steering of NPC or camera (settings.steerTarget): x east/right, y north/forward, -1..1 */
  steer(x: number, y: number): void;
  orbit(dYaw: number, dPitch: number): void; zoomBy(factor: number): void; zoomToDistance(distance: number): void; resetView(): void;
  select(s: Selection | null): void;
  addRulerPoint(p: LatLon): void; clearRuler(): void;
  setRoute(points: (LatLon & { name: string })[] | null): void; flyRoute(on: boolean): void;
  // simulators
  startFlight(s: FlightStart): void; stopFlight(): void;
  startRace(s: RaceStart): void; stopRace(): void;
  /** Route to the active simulator */
  setControls(c: Partial<ControlInput>): void;
  /** steer/pitch from the gyroscope; null releases the gyro */
  setGyro(g: { steer: number; pitch: number } | null): void;
  look(dYawDeg: number, dPitchDeg: number): void; resetLook(): void;
  readonly flight: IFlightSim; readonly race: IRaceSim; readonly radar: IFlightRadar;
  dispose(): void;
}
export interface IFlightRadar {
  refreshLive(bounds?: { latMin: number; latMax: number; lonMin: number; lonMax: number }): void;
  setWaveTimeSec(sec: number): void;
  setWavePaused(paused: boolean): void;
  setActiveHub(iata: string | null): void;
  setFollowing(id: string | null): void;
  search(query: string, opts?: { hub?: string | null; polarOnly?: boolean; limit?: number }): RadarAircraft[];
  getFlight(id: string): RadarAircraft | null;
  focusFlight(id: string): void;
}
export interface IFlightSim {
  setAircraft(a: AircraftId): void; setCamera(c: FlightCamera): void; cycleCamera(): void; setPaused(p: boolean): void; setMuted(m: boolean): void;
  setQuestCategory(c: QuestCategory | null): void; teleport(p: LatLon): void;
  setZoom(z: number): void; setTilt(tiltDeg: number): void;
}
export interface IRaceSim { setCamera(c: RaceCamera): void; cycleCamera(): void; setPaused(p: boolean): void; restart(): void }

// ───────── engine internals: what modules get
export interface SharedUniforms { uMorph: { value: number }; uTime: { value: number }; uSunDir: { value: Vector3 }; uReliefExag: { value: number }; uDrain: { value: number } }
/** Passed to every module. World units: 1 unit = KM_PER_UNIT km (see engine/projection.ts). */
export interface EngineContext {
  scene: Scene;
  /** Add everything Earth-attached here: it carries the disk flip rotation. */
  world: Group;
  camera: PerspectiveCamera; renderer: WebGLRenderer;
  /** absolutely positioned full-size layer above the canvas (pointer-events none) for DOM labels */
  labels: HTMLDivElement;
  uniforms: SharedUniforms; isMobile: boolean;
  settings(): Readonly<EngineSettings>;
  mode(): AppMode; morph(): number; timeMs(): number;
  sunPoint(): LatLon; moonPoint(): LatLon; npc(): LatLon;
  /** lat/lon/altitude(units) → world-group local position under the current morph */
  project(lat: number, lon: number, altUnits: number, out: Vector3): Vector3;
  /** Metres, negative = seabed. 0 until the relief texture has loaded. */
  elevation(lat: number, lon: number): number;
  textures: { relief: Texture; day: Texture; night: Texture; clouds: Texture; moon: Texture };
  select(s: Selection | null): void; selection(): Selection | null;
  requestSnapshot(): void;
}
export interface EngineModule {
  readonly id: string;
  init(ctx: EngineContext): void;
  /** Every frame. dt = real seconds (clamped to 0.1). No allocation in here. */
  update?(dt: number, ctx: EngineContext): void;
  /** Called when any setting changed (compare what you need) and once after init. Build lazily on first show. */
  onSettings?(s: Readonly<EngineSettings>, ctx: EngineContext): void;
  /** Called every frame while morph is changing: re-project CPU geometry here. */
  onMorph?(morph: number, ctx: EngineContext): void;
  /** Nearest hit, or null */
  pick?(ray: Raycaster, ctx: EngineContext): (Selection & { distance: number }) | null;
  dispose?(): void;
}
/** A module that owns the camera while active. */
export interface SimulatorModule<TStart, TSnap> extends EngineModule {
  readonly active: boolean;
  start(s: TStart, ctx: EngineContext): void; stop(ctx: EngineContext): void;
  setControls(c: Partial<ControlInput>): void; setGyro(g: { steer: number; pitch: number } | null): void;
  look(dYawDeg: number, dPitchDeg: number): void; zoomBy(factor: number): void; resetLook(): void;
  /** Runs after update; must set ctx.camera position/orientation/near/far/fov */
  updateCamera(dt: number, camera: PerspectiveCamera, ctx: EngineContext): void;
  snapshot(): TSnap;
}
export type AnyCamera = Camera;

/** Props of every HUD component/card in src/components unless documented otherwise. */
export interface HudProps { engine: IEarthEngine; snap: EngineSnapshot }
export interface CardProps extends HudProps { selection: Selection; onClose: () => void }
