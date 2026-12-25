/**
 * Pure URL-hash encoder/decoder for shareable Plane of Inertia camera & relief views.
 * Zero DOM / Three.js dependencies so it stays directly testable with node:test.
 */
import {
  HISTORICAL_MAPS,
  SHADING_STYLES,
  TERRAIN_MODES,
  type AnalemmaPreset,
  type EngineSettings,
  type EngineSnapshot,
  type HistoricalMapId,
  type LatLon,
  type Projection,
  type ShadingStyle,
  type TerrainMode,
} from '../types/earth.ts';

export interface ShareViewState {
  lat: number;
  lon: number;
  distance: number;
  tiltDeg: number;
  azDeg: number;
  projection: Projection;
  shadingStyle: ShadingStyle;
  exag: number;
  drainWater: boolean;
  reliefContours: boolean;
  reliefHachures: boolean;
  analemma: AnalemmaPreset;
  terrainMode: TerrainMode;
  historicalMap: HistoricalMapId | null;
  showFlights: boolean;
  showPeaks: boolean;
  showCities: boolean;
  showVolcanoes?: boolean;
  playing: boolean;
  timeMs?: number;
}

const ANALEMMA_VALUES: readonly AnalemmaPreset[] = ['off', 'sunDisk', 'sunGlobe', 'moonDisk', 'moonGlobe'];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function wrapLon(lon: number): number {
  if (lon >= -180 && lon <= 180) return lon;
  let x = ((lon + 180) % 360 + 360) % 360 - 180;
  if (x === -180 && lon > 0) x = 180;
  return x;
}

function numParam(params: URLSearchParams, key: string): number | null {
  const raw = params.get(key);
  if (raw === null || raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function boolParam(params: URLSearchParams, key: string): boolean | null {
  const raw = params.get(key);
  if (raw === '1' || raw === 'true') return true;
  if (raw === '0' || raw === 'false') return false;
  return null;
}

/** Encode a camera + cartography state into a compact, readable URL hash (`#lat=...`). */
export function encodeShareHash(state: ShareViewState): string {
  const params = new URLSearchParams();
  params.set('lat', clamp(state.lat, -90, 90).toFixed(2));
  params.set('lon', wrapLon(state.lon).toFixed(2));
  params.set('d', clamp(state.distance, 1.2, 620).toFixed(1));
  params.set('t', Math.round(clamp(state.tiltDeg, 0, 85)).toString());
  params.set('az', wrapLon(state.azDeg).toFixed(1));
  params.set('p', state.projection);
  params.set('s', state.shadingStyle);
  params.set('x', Math.round(clamp(state.exag, 1, 500)).toString());
  params.set('w', state.drainWater ? '0' : '1'); // w=0 means drained Dry Earth, w=1 means Water On
  params.set('c', state.reliefContours ? '1' : '0');
  params.set('h', state.reliefHachures ? '1' : '0');
  if (state.analemma !== 'off') params.set('an', state.analemma);
  if (state.terrainMode !== 'terrain') params.set('tm', state.terrainMode);
  if (state.historicalMap) params.set('hm', state.historicalMap);
  if (state.showFlights) params.set('fl', '1');
  if (state.showPeaks) params.set('pk', '1');
  if (!state.showCities) params.set('ct', '0');
  if (state.showVolcanoes) params.set('vf', '1');
  params.set('pl', state.playing ? '1' : '0');
  if (typeof state.timeMs === 'number' && Number.isFinite(state.timeMs)) {
    params.set('utc', Math.round(state.timeMs).toString());
  }
  return `#${params.toString()}`;
}

/** Parse and validate a URL hash back into a ShareViewState, or null if absent/invalid. */
export function decodeShareHash(hash: string): ShareViewState | null {
  const cleaned = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!cleaned || !cleaned.includes('=')) return null;
  const params = new URLSearchParams(cleaned);
  const lat = numParam(params, 'lat');
  const lon = numParam(params, 'lon');
  if (lat === null || lon === null) return null;

  const d = numParam(params, 'd');
  const t = numParam(params, 't');
  const az = numParam(params, 'az');
  const x = numParam(params, 'x');
  const utc = numParam(params, 'utc');

  const pRaw = params.get('p');
  const projection: Projection = pRaw === 'plane' || pRaw === 'globe' ? pRaw : 'globe';

  const sRaw = params.get('s');
  const shadingStyle: ShadingStyle = (SHADING_STYLES as readonly string[]).includes(sRaw ?? '')
    ? (sRaw as ShadingStyle)
    : 'eduardWarm';

  const anRaw = params.get('an');
  const analemma: AnalemmaPreset = (ANALEMMA_VALUES as readonly string[]).includes(anRaw ?? '')
    ? (anRaw as AnalemmaPreset)
    : 'off';

  const tmRaw = params.get('tm');
  const terrainMode: TerrainMode = (TERRAIN_MODES as readonly string[]).includes(tmRaw ?? '')
    ? (tmRaw as TerrainMode)
    : 'terrain';

  const hmRaw = params.get('hm');
  const historicalMap: HistoricalMapId | null = (HISTORICAL_MAPS as readonly string[]).includes(hmRaw ?? '')
    ? (hmRaw as HistoricalMapId)
    : null;

  const waterOn = boolParam(params, 'w');
  const drainWater = waterOn === null ? true : !waterOn;
  const reliefContours = boolParam(params, 'c') ?? true;
  const reliefHachures = boolParam(params, 'h') ?? true;
  const showFlights = boolParam(params, 'fl') ?? false;
  const showPeaks = boolParam(params, 'pk') ?? false;
  const showCities = boolParam(params, 'ct') ?? true;
  const showVolcanoes = boolParam(params, 'vf') ?? false;
  const playing = boolParam(params, 'pl') ?? false;

  const validUtc = utc !== null && utc >= Date.UTC(1900, 0, 1) && utc <= Date.UTC(2200, 0, 1)
    ? Math.round(utc)
    : undefined;

  return {
    lat: clamp(lat, -90, 90),
    lon: wrapLon(lon),
    distance: clamp(d ?? (projection === 'globe' ? 62 : 230), 1.2, 620),
    tiltDeg: clamp(t ?? 52, 0, 85),
    azDeg: wrapLon(az ?? lon),
    projection,
    shadingStyle,
    exag: clamp(x ?? 100, 1, 500),
    drainWater,
    reliefContours,
    reliefHachures,
    analemma,
    terrainMode,
    historicalMap,
    showFlights,
    showPeaks,
    showCities,
    showVolcanoes,
    playing,
    timeMs: validUtc,
  };
}

/** Build a full shareable URL string from any base URL (stripping prior hash/fragment). */
export function buildShareUrl(baseUrl: string, state: ShareViewState): string {
  const hashIdx = baseUrl.indexOf('#');
  const cleanBase = hashIdx >= 0 ? baseUrl.slice(0, hashIdx) : baseUrl;
  return `${cleanBase}${encodeShareHash(state)}`;
}

/** Convert a live EngineSnapshot into a ShareViewState. */
export function snapshotToShareState(
  snap: Pick<EngineSnapshot, 'settings' | 'cameraDistance' | 'cameraFocus' | 'cameraAzDeg' | 'npc' | 'playing' | 'timeMs'>,
  overrideTarget?: LatLon,
): ShareViewState {
  const s = snap.settings;
  const target = overrideTarget ?? snap.cameraFocus ?? snap.npc;
  return {
    lat: target.lat,
    lon: target.lon,
    distance: snap.cameraDistance,
    tiltDeg: s.tiltDeg,
    azDeg: snap.cameraAzDeg,
    projection: s.projection,
    shadingStyle: s.shadingStyle,
    exag: s.flightExag,
    drainWater: s.drainWater,
    reliefContours: s.reliefContours,
    reliefHachures: s.reliefHachures,
    analemma: s.analemma,
    terrainMode: s.terrainMode,
    historicalMap: s.historicalMap,
    showFlights: s.showFlights,
    showPeaks: s.showPeaks,
    showCities: s.showCities,
    showVolcanoes: s.showVolcanoes,
    playing: snap.playing,
    timeMs: snap.timeMs,
  };
}

/** Convert a parsed ShareViewState into the EngineSettings patch to apply on boot. */
export function shareStateToSettings(state: ShareViewState): Partial<EngineSettings> {
  return {
    projection: state.projection,
    viewMode: 'map',
    shadingStyle: state.shadingStyle,
    flightExag: state.exag,
    drainWater: state.drainWater,
    reliefContours: state.reliefContours,
    reliefHachures: state.reliefHachures,
    analemma: state.analemma,
    terrainMode: state.terrainMode,
    historicalMap: state.historicalMap,
    showFlights: state.showFlights,
    showPeaks: state.showPeaks,
    showCities: state.showCities,
    ...(state.showVolcanoes !== undefined ? { showVolcanoes: state.showVolcanoes } : {}),
    tiltDeg: state.tiltDeg,
  };
}
