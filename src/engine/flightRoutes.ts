/**
 * 3D Yellow Planes Flight Radar & Polar Great-Circle Renderer.
 * - Supports 24h Day (1,400 scheduled global flights) and Live OpenSky ADS-B mode (with honest fallback/status).
 * - Renders aircraft at exact true altitude (m MSL) scaled by `flightExag` (1× True up to 250× Max),
 *   with vertical altitude stems so vertical relief and polar paths read clearly on both globe and flat plane.
 * - All trajectories use exact 3D unit-sphere SLERP on the globe, then project through `ctx.project()`
 *   to the flat azimuthal-equidistant plane with zero North Pole singularity.
 * - Remains visible during Free Flight so the player flies alongside live air traffic.
 */
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage,
  InstancedMesh, Line, LineBasicMaterial, LineSegments, Matrix4,
  MeshBasicMaterial, Raycaster, Vector3,
} from 'three';
import type { EngineContext, EngineModule, EngineSettings, LatLon, RadarAircraft, RadarLiveStatus, RadarMode, RadarSnapshot, Selection } from '../types/earth';
import {
  DAILY_FLIGHT_COUNT, DAY_FLIGHTS, DEFAULT_FLIGHT_EXAG, DEM_PEAK_SCALE, FLIGHT_EXAG_MAX, FLIGHT_EXAG_MIN,
  HUB_BY_IATA, POLAR_LAT_DEG, SECONDS_PER_DAY,
  buildGreatCircleTrack, flightAltitudeAtProgress, flightRenderAltUnits,
  sampleDayFlight, searchRadarAircraft, slerpGreatCircle, slerpUnitVecs,
} from './flightRadarData';
import { fetchLiveAdsb, type OpenSkyBounds } from './liveAdsb';
import { RAD, clamp } from './projection';

import { sampleJetOptimizedPath } from './jetStreamData';

const MAX_PLANES = DAILY_FLIGHT_COUNT;
const ARC_SEGMENTS = 96;
const FEATURED_ARC_INDICES = Array.from({ length: 34 }, (_, i) => i);

const COL_YELLOW = new Color(0xfacc15);       // aviation radar yellow
const COL_YELLOW_DIM = new Color(0xd99b08);   // climb / descent amber-yellow
const COL_POLAR = new Color(0x38bdf8);        // bright sky cyan for Arctic polar crossings
const COL_SELECTED = new Color(0xffffff);     // crisp white highlight for selected aircraft
const COL_LIVE = new Color(0xfde047);         // vivid lemon-yellow for live ADS-B planes
const COL_HUB = new Color(0xfb923c);          // warm orange for aircraft linked to active hub

export interface FlightRadarModule extends EngineModule {
  getSnapshot(): RadarSnapshot;
  refreshLive(bounds?: OpenSkyBounds): void;
  setWaveTimeSec(sec: number): void;
  setWavePaused(paused: boolean): void;
  setActiveHub(iata: string | null): void;
  setFollowing(id: string | null): void;
  search(query: string, opts?: { hub?: string | null; polarOnly?: boolean; limit?: number }): RadarAircraft[];
  getFlight(id: string): RadarAircraft | null;
}

function makeEmptyAircraft(): RadarAircraft {
  return {
    id: '', callsign: '', airline: '', aircraftType: '', from: '', to: '', fromCity: '', toCity: '',
    source: 'day24h', lat: 0, lon: 0, altM: 0, speedKmh: 0, headingDeg: 0, verticalRateMs: 0,
    phase: 'ground', progress: 0, distanceKm: 0, remainingKm: 0, flatChordKm: 0, maxLatDeg: 0, isPolar: false,
  };
}

/** Crisp 3D swept-wing commercial jet silhouette pointing nose-forward along +Z. */
function buildJetGeometry(): BufferGeometry {
  const verts = new Float32Array([
    // Fuselage top wedge (nose +Z to tail -Z)
    0, 0.08, 1.05,   -0.16, 0, -0.95,    0.16, 0, -0.95,
    0, 0.08, 1.05,    0.16, 0, -0.95,    0, -0.06, -0.95,
    0, 0.08, 1.05,    0, -0.06, -0.95,  -0.16, 0, -0.95,
    // Swept main wings
    0, 0.02, 0.42,   -1.08, 0.04, -0.34, -0.14, 0.01, -0.22,
    0, 0.02, 0.42,    0.14, 0.01, -0.22,  1.08, 0.04, -0.34,
    // Tail horizontal stabilizers
    0, 0.02, -0.52,  -0.46, 0.04, -0.96,  0, 0.02, -0.84,
    0, 0.02, -0.52,   0, 0.02, -0.84,     0.46, 0.04, -0.96,
    // Vertical tail fin
    0, 0.02, -0.46,   0, 0.34, -0.98,     0, 0.02, -0.96,
  ]);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createFlightRoutes(): FlightRadarModule {
  let ctxRef: EngineContext | null = null;
  let on = false;
  let mode: RadarMode = 'day24h';
  let exag = DEFAULT_FLIGHT_EXAG;
  let drain = true;
  let waveSpeed = 60;
  let showArcs = true;
  let waveTimeSec = (() => {
    const d = new Date();
    return d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds();
  })();
  let wavePaused = false;
  let activeHub: string | null = null;
  let followingId: string | null = null;

  // Live ADS-B state
  let liveStatus: RadarLiveStatus = 'idle';
  let liveMessage: string | null = null;
  let liveUpdatedAt: number | null = null;
  let liveAircraft: RadarAircraft[] = [];
  let liveAc: AbortController | null = null;
  let lastLiveFetchedForMode = false;

  // 3D objects (lazy-built on first show)
  let planes: InstancedMesh | null = null;
  let stems: LineSegments | null = null;
  let stemPosArr: Float32Array | null = null;
  let stemColArr: Float32Array | null = null;
  let featuredArcs: LineSegments | null = null;
  let selArc: Line | null = null;
  let selJetArc: Line | null = null;
  let selGround: Line | null = null;
  let selTrackKey = '';

  // Pre-allocated state buffers for zero-GC updates
  const dayStates: RadarAircraft[] = Array.from({ length: MAX_PLANES }, makeEmptyAircraft);
  const posUnitsX = new Float32Array(MAX_PLANES);
  const posUnitsY = new Float32Array(MAX_PLANES);
  const posUnitsZ = new Float32Array(MAX_PLANES);
  const posActive = new Uint8Array(MAX_PLANES);
  let activeListCount = 0;
  let airborneCount = 0;
  let polarCount = 0;
  let selectedFlight: RadarAircraft | null = null;
  let lastMorph = -1;
  let lastExag = -1;
  let lastArcMorph = -1;
  let lastArcExag = -1;
  let disposed = false;

  // Reusable scratch math objects
  const _a = new Vector3();
  const _b = new Vector3();
  const _g = new Vector3();
  const _up = new Vector3();
  const _fwd = new Vector3();
  const _side = new Vector3();
  const _scale = new Vector3();
  const _camW = new Vector3();
  const _mat = new Matrix4();
  const _tmpLL: LatLon = { lat: 0, lon: 0 };
  const _tmpLL2: LatLon = { lat: 0, lon: 0 };
  const _hiddenMat = new Matrix4().makeScale(0, 0, 0);

  // Precomputed SLERP tracks for featured polar/trunk corridors
  const featuredTracks = FEATURED_ARC_INDICES.map((idx) => {
    const f = DAY_FLIGHTS[idx]!;
    return { def: f, pts: buildGreatCircleTrack(f.from, f.to, 64) };
  });

  function currentList(): readonly RadarAircraft[] {
    return mode === 'live' && liveAircraft.length > 0 ? liveAircraft : dayStates;
  }

  function currentCount(): number {
    return mode === 'live' && liveAircraft.length > 0 ? liveAircraft.length : MAX_PLANES;
  }

  function build(ctx: EngineContext): void {
    const jetGeo = buildJetGeometry();
    const jetMat = new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide });
    planes = new InstancedMesh(jetGeo, jetMat, MAX_PLANES);
    planes.name = 'radarPlanes';
    planes.frustumCulled = false;
    planes.renderOrder = 8;
    // Seed instance colors once so Three.js allocates instanceColor buffer
    for (let i = 0; i < MAX_PLANES; i++) planes.setColorAt(i, COL_YELLOW);
    if (planes.instanceColor) planes.instanceColor.needsUpdate = true;
    ctx.world.add(planes);

    // Vertical altitude stems (2 vertices per aircraft)
    stemPosArr = new Float32Array(MAX_PLANES * 2 * 3);
    stemColArr = new Float32Array(MAX_PLANES * 2 * 3);
    const stemGeo = new BufferGeometry();
    const spAttr = new BufferAttribute(stemPosArr, 3);
    const scAttr = new BufferAttribute(stemColArr, 3);
    spAttr.setUsage(DynamicDrawUsage);
    scAttr.setUsage(DynamicDrawUsage);
    stemGeo.setAttribute('position', spAttr);
    stemGeo.setAttribute('color', scAttr);
    const stemMat = new LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.26, depthWrite: false });
    stems = new LineSegments(stemGeo, stemMat);
    stems.name = 'radarStems';
    stems.frustumCulled = false;
    stems.renderOrder = 5;
    ctx.world.add(stems);

    // Featured polar & trunk great-circle arcs (SLERP on unit sphere, projected to current morph)
    const segsTotal = featuredTracks.reduce((sum, t) => sum + (t.pts.length - 1), 0);
    const arcPos = new Float32Array(segsTotal * 2 * 3);
    const arcCol = new Float32Array(segsTotal * 2 * 3);
    const arcGeo = new BufferGeometry();
    arcGeo.setAttribute('position', new BufferAttribute(arcPos, 3));
    arcGeo.setAttribute('color', new BufferAttribute(arcCol, 3));
    const arcMat = new LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.38, depthWrite: false });
    featuredArcs = new LineSegments(arcGeo, arcMat);
    featuredArcs.name = 'radarPolarArcs';
    featuredArcs.frustumCulled = false;
    featuredArcs.renderOrder = 4;
    ctx.world.add(featuredArcs);

    // Selected aircraft Direct Great Circle arc (cyan) + Jet-Optimized Wind arc (warm amber/rose) + ground shadow
    const sGeo = new BufferGeometry();
    sGeo.setAttribute('position', new BufferAttribute(new Float32Array((ARC_SEGMENTS + 1) * 3), 3));
    selArc = new Line(sGeo, new LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9, depthWrite: false }));
    selArc.name = 'radarSelectedArc';
    selArc.frustumCulled = false;
    selArc.visible = false;
    selArc.renderOrder = 7;
    ctx.world.add(selArc);

    const jGeo = new BufferGeometry();
    jGeo.setAttribute('position', new BufferAttribute(new Float32Array((ARC_SEGMENTS + 1) * 3), 3));
    selJetArc = new Line(jGeo, new LineBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.95, depthWrite: false }));
    selJetArc.name = 'radarSelectedJetArc';
    selJetArc.frustumCulled = false;
    selJetArc.visible = false;
    selJetArc.renderOrder = 8;
    ctx.world.add(selJetArc);

    const gGeo = new BufferGeometry();
    gGeo.setAttribute('position', new BufferAttribute(new Float32Array((ARC_SEGMENTS + 1) * 3), 3));
    selGround = new Line(gGeo, new LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5, depthWrite: false }));
    selGround.name = 'radarSelectedGround';
    selGround.frustumCulled = false;
    selGround.visible = false;
    selGround.renderOrder = 3;
    ctx.world.add(selGround);

    rebuildFeaturedArcs(ctx);
  }

  function rebuildFeaturedArcs(ctx: EngineContext): void {
    if (!featuredArcs) return;
    const m = ctx.morph();
    const posAttr = featuredArcs.geometry.getAttribute('position') as BufferAttribute;
    const colAttr = featuredArcs.geometry.getAttribute('color') as BufferAttribute;
    const pArr = posAttr.array as Float32Array;
    const cArr = colAttr.array as Float32Array;
    let o = 0;
    for (let ti = 0; ti < featuredTracks.length; ti++) {
      const tr = featuredTracks[ti]!;
      const f = tr.def;
      const pts = tr.pts;
      const n = pts.length - 1;
      const cr = f.isPolar ? 0.22 : 0.98;
      const cg = f.isPolar ? 0.74 : 0.8;
      const cb = f.isPolar ? 0.97 : 0.08;
      for (let i = 0; i < n; i++) {
        const pa = pts[i]!;
        const pb = pts[i + 1]!;
        const ha = flightAltitudeAtProgress(i / n, f.distanceKm, f.cruiseAltM, f.from.elevM, f.to.elevM).altM;
        const hb = flightAltitudeAtProgress((i + 1) / n, f.distanceKm, f.cruiseAltM, f.from.elevM, f.to.elevM).altM;
        const ua = flightRenderAltUnits(ha, ctx.elevation(pa.lat, pa.lon), drain, exag, 0.012, DEM_PEAK_SCALE).planeU;
        const ub = flightRenderAltUnits(hb, ctx.elevation(pb.lat, pb.lon), drain, exag, 0.012, DEM_PEAK_SCALE).planeU;
        ctx.project(pa.lat, pa.lon, ua, _a);
        ctx.project(pb.lat, pb.lon, ub, _b);
        pArr[o] = _a.x; pArr[o + 1] = _a.y; pArr[o + 2] = _a.z;
        cArr[o] = cr; cArr[o + 1] = cg; cArr[o + 2] = cb;
        o += 3;
        pArr[o] = _b.x; pArr[o + 1] = _b.y; pArr[o + 2] = _b.z;
        cArr[o] = cr; cArr[o + 1] = cg; cArr[o + 2] = cb;
        o += 3;
      }
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    lastArcMorph = m;
    lastArcExag = exag;
  }

  function updateSelectedTrack(ctx: EngineContext, sel: RadarAircraft | null): void {
    if (!selArc || !selGround || !selJetArc) return;
    if (!sel || sel.source !== 'day24h') {
      selArc.visible = false;
      selJetArc.visible = false;
      selGround.visible = false;
      selTrackKey = '';
      return;
    }
    const def = DAY_FLIGHTS.find((x) => x.id === sel.id);
    if (!def) {
      selArc.visible = false;
      selJetArc.visible = false;
      selGround.visible = false;
      selTrackKey = '';
      return;
    }
    const m = ctx.morph();
    const key = `${def.id}:${m.toFixed(3)}:${exag.toFixed(1)}:${drain ? 1 : 0}`;
    if (key === selTrackKey && selArc.visible) return;
    selTrackKey = key;

    const aAttr = selArc.geometry.getAttribute('position') as BufferAttribute;
    const jAttr = selJetArc.geometry.getAttribute('position') as BufferAttribute;
    const gAttr = selGround.geometry.getAttribute('position') as BufferAttribute;
    const aArr = aAttr.array as Float32Array;
    const jArr = jAttr.array as Float32Array;
    const gArr = gAttr.array as Float32Array;

    for (let i = 0; i <= ARC_SEGMENTS; i++) {
      const t = i / ARC_SEGMENTS;
      slerpGreatCircle(def.from, def.to, t, _tmpLL);
      const prof = flightAltitudeAtProgress(t, def.distanceKm, def.cruiseAltM, def.from.elevM, def.to.elevM);
      const gElev = ctx.elevation(_tmpLL.lat, _tmpLL.lon);
      const { planeU, groundU } = flightRenderAltUnits(prof.altM, gElev, drain, exag, 0.015, DEM_PEAK_SCALE);
      ctx.project(_tmpLL.lat, _tmpLL.lon, planeU, _a);
      ctx.project(_tmpLL.lat, _tmpLL.lon, groundU + 0.015, _g);
      const jp = sampleJetOptimizedPath(def.from, def.to, t);
      const jElev = ctx.elevation(jp.lat, jp.lon);
      const jAlt = flightRenderAltUnits(prof.altM, jElev, drain, exag, 0.018, DEM_PEAK_SCALE).planeU + 0.02;
      ctx.project(jp.lat, jp.lon, jAlt, _b);
      const o = i * 3;
      aArr[o] = _a.x; aArr[o + 1] = _a.y; aArr[o + 2] = _a.z;
      jArr[o] = _b.x; jArr[o + 1] = _b.y; jArr[o + 2] = _b.z;
      gArr[o] = _g.x; gArr[o + 1] = _g.y; gArr[o + 2] = _g.z;
    }
    aAttr.needsUpdate = true;
    jAttr.needsUpdate = true;
    gAttr.needsUpdate = true;
    (selArc.material as LineBasicMaterial).color.setHex(def.isPolar ? 0x38bdf8 : 0xfacc15);
    selArc.visible = on;
    selJetArc.visible = on;
    selGround.visible = on;
  }

  function applyVisibility(): void {
    if (planes) planes.visible = on;
    if (stems) stems.visible = on && exag > 1.5;
    if (featuredArcs) featuredArcs.visible = on && showArcs && mode === 'day24h';
    if (!on) {
      if (selArc) selArc.visible = false;
      if (selJetArc) selJetArc.visible = false;
      if (selGround) selGround.visible = false;
    }
  }

  function syncSettings(s: Readonly<EngineSettings>, ctx: EngineContext): void {
    const modeChanged = s.flightMode !== mode;
    const exagChanged = s.flightExag !== exag;
    const drainChanged = s.drainWater !== drain;
    on = s.showFlights;
    mode = s.flightMode;
    exag = clamp(s.flightExag, FLIGHT_EXAG_MIN, FLIGHT_EXAG_MAX);
    drain = s.drainWater;
    waveSpeed = Math.max(1, s.flightWaveSpeed);
    showArcs = s.flightShowArcs;

    if (on && !planes) build(ctx);
    applyVisibility();

    if (on && mode === 'live' && (modeChanged || !lastLiveFetchedForMode)) {
      lastLiveFetchedForMode = true;
      refreshLive(hubBounds(activeHub));
    }
    if (exagChanged || modeChanged || drainChanged) {
      selTrackKey = '';
      if (on && ctxRef) rebuildFeaturedArcs(ctxRef);
      ctx.requestSnapshot();
    }
  }

  function hubBounds(iata: string | null): OpenSkyBounds | undefined {
    if (!iata) return undefined;
    const h = HUB_BY_IATA[iata];
    if (!h) return undefined;
    return {
      latMin: Math.max(-89, h.lat - 14),
      latMax: Math.min(89, h.lat + 14),
      lonMin: Math.max(-180, h.lon - 20),
      lonMax: Math.min(180, h.lon + 20),
    };
  }

  function refreshLive(bounds?: OpenSkyBounds): void {
    if (disposed) return;
    liveAc?.abort();
    const ac = new AbortController();
    liveAc = ac;
    liveStatus = 'loading';
    liveMessage = bounds ? `Scanning live ADS-B near ${activeHub ?? 'hub'}…` : 'Fetching global live ADS-B from OpenSky…';
    ctxRef?.requestSnapshot();

    void fetchLiveAdsb({ bounds: bounds ?? hubBounds(activeHub), maxCount: MAX_PLANES, signal: ac.signal })
      .then((res) => {
        if (disposed || ac.signal.aborted) return;
        liveAircraft = res.aircraft;
        liveUpdatedAt = res.updatedAt;
        liveStatus = 'live';
        liveMessage = res.aircraft.length > 0
          ? `OpenSky live ADS-B · ${res.aircraft.length.toLocaleString('en-US')} airborne`
          : 'OpenSky returned 0 airborne aircraft in this sector';
        ctxRef?.requestSnapshot();
      })
      .catch((err: unknown) => {
        if (disposed || ac.signal.aborted) return;
        const kind = err && typeof err === 'object' && 'kind' in err ? (err as { kind?: string }).kind : 'network';
        const msg = err instanceof Error ? err.message : 'Live ADS-B unavailable';
        liveStatus = kind === 'offline' ? 'offline' : 'error';
        liveMessage = liveAircraft.length > 0
          ? `${msg} (keeping last snapshot)`
          : `${msg} — showing 24h simulated schedule`;
        ctxRef?.requestSnapshot();
      });
  }

  function syncDayStates(): void {
    for (let i = 0; i < MAX_PLANES; i++) {
      sampleDayFlight(DAY_FLIGHTS[i]!, waveTimeSec, dayStates[i]!);
    }
  }

  function getFlight(id: string): RadarAircraft | null {
    if (id.startsWith('adsb-')) {
      return liveAircraft.find((x) => x.id === id) ?? null;
    }
    const dayDef = DAY_FLIGHTS.find((x) => x.id === id);
    if (dayDef) {
      return sampleDayFlight(dayDef, waveTimeSec, makeEmptyAircraft());
    }
    // Check classic flight route ids (e.g. 'sin-jfk') by matching airport pair
    const pair = id.toUpperCase().split('-');
    if (pair.length === 2) {
      const m = DAY_FLIGHTS.find((x) => x.from.iata === pair[0] && x.to.iata === pair[1]);
      if (m) return sampleDayFlight(m, waveTimeSec, makeEmptyAircraft());
    }
    return null;
  }

  return {
    id: 'flightRoutes',
    init(ctx) {
      ctxRef = ctx;
      syncDayStates();
    },
    onSettings(s, ctx) {
      ctxRef = ctx;
      syncSettings(s, ctx);
    },
    update(dt, ctx) {
      if (!on || !planes || !stems || !stemPosArr || !stemColArr) return;
      ctx.world.updateMatrixWorld();

      if (mode === 'day24h' && !wavePaused && ctx.mode() !== 'race') {
        waveTimeSec = (waveTimeSec + dt * waveSpeed) % SECONDS_PER_DAY;
      }

      const m = ctx.morph();
      const usingLive = mode === 'live' && liveAircraft.length > 0;
      const count = usingLive ? liveAircraft.length : MAX_PLANES;
      activeListCount = count;
      const selId = ctx.selection()?.kind === 'flight' ? ctx.selection()!.id : null;
      const showStems = exag > 1.5;

      let air = 0;
      let pol = 0;
      let foundSel: RadarAircraft | null = null;
      const fovScale = Math.tan(ctx.camera.fov * RAD * 0.5);
      const isFreeFlight = ctx.mode() === 'flight';

      for (let i = 0; i < MAX_PLANES; i++) {
        if (i >= count) {
          planes.setMatrixAt(i, _hiddenMat);
          posActive[i] = 0;
          const so = i * 6;
          stemPosArr[so] = 0; stemPosArr[so + 1] = -9999; stemPosArr[so + 2] = 0;
          stemPosArr[so + 3] = 0; stemPosArr[so + 4] = -9999; stemPosArr[so + 5] = 0;
          continue;
        }

        const f = usingLive ? liveAircraft[i]! : sampleDayFlight(DAY_FLIGHTS[i]!, waveTimeSec, dayStates[i]!);
        if (f.phase === 'ground') {
          planes.setMatrixAt(i, _hiddenMat);
          posActive[i] = 0;
          const so = i * 6;
          stemPosArr[so] = 0; stemPosArr[so + 1] = -9999; stemPosArr[so + 2] = 0;
          stemPosArr[so + 3] = 0; stemPosArr[so + 4] = -9999; stemPosArr[so + 5] = 0;
          continue;
        }

        air++;
        if (f.isPolar || f.lat >= POLAR_LAT_DEG) pol++;
        const isSel = selId === f.id;
        if (isSel) foundSel = { ...f };

        const gElev = ctx.elevation(f.lat, f.lon);
        const { planeU: altU, groundU } = flightRenderAltUnits(f.altM, gElev, drain, exag, 0.012, DEM_PEAK_SCALE);

        ctx.project(f.lat, f.lon, altU, _a);
        ctx.project(f.lat, f.lon, groundU, _g);

        posUnitsX[i] = _a.x;
        posUnitsY[i] = _a.y;
        posUnitsZ[i] = _a.z;
        posActive[i] = 1;

        // Forward direction along current projected surface (exact SLERP tangent for 24h Day, spherical step for live ADS-B)
        if (!usingLive) {
          const def = DAY_FLIGHTS[i]!;
          const p = f.progress;
          if (p < 0.996) {
            slerpUnitVecs(def.ax, def.ay, def.az, def.bx, def.by, def.bz, def.omega, def.sinOm, p + 0.004, _tmpLL2);
            ctx.project(_tmpLL2.lat, _tmpLL2.lon, altU, _b);
            _fwd.copy(_b).sub(_a);
          } else {
            slerpUnitVecs(def.ax, def.ay, def.az, def.bx, def.by, def.bz, def.omega, def.sinOm, Math.max(0, p - 0.004), _tmpLL2);
            ctx.project(_tmpLL2.lat, _tmpLL2.lon, altU, _b);
            _fwd.copy(_a).sub(_b);
          }
        } else {
          const hRad = f.headingDeg * RAD;
          const la1 = f.lat * RAD;
          const lo1 = f.lon * RAD;
          const dAng = 0.005; // ~32 km forward along sphere (safe at any latitude including poles)
          const sinLa1 = Math.sin(la1); const cosLa1 = Math.cos(la1);
          const sinD = Math.sin(dAng); const cosD = Math.cos(dAng);
          const sinLa2 = clamp(sinLa1 * cosD + cosLa1 * sinD * Math.cos(hRad), -1, 1);
          const la2 = Math.asin(sinLa2);
          const lo2 = lo1 + Math.atan2(Math.sin(hRad) * sinD * cosLa1, cosD - sinLa1 * sinLa2);
          ctx.project(la2 * (180 / Math.PI), lo2 * (180 / Math.PI), altU, _b);
          _fwd.copy(_b).sub(_a);
        }

        ctx.project(f.lat, f.lon, altU + 1, _up).sub(_a).normalize();
        if (_fwd.lengthSq() < 1e-8) _fwd.set(0, 0, 1);
        else _fwd.normalize();
        _side.crossVectors(_up, _fwd);
        if (_side.lengthSq() < 1e-8) _side.set(1, 0, 0);
        else _side.normalize();
        _up.crossVectors(_fwd, _side).normalize();

        _camW.copy(_a);
        ctx.world.localToWorld(_camW);
        const camDist = _camW.distanceTo(ctx.camera.position);
        const baseSz = isFreeFlight ? 0.014 : 0.0095;
        const sz = clamp(camDist * fovScale * baseSz * (isSel ? 2.2 : 1.0), isFreeFlight ? 0.06 : 0.08, isSel ? 4.2 : 1.65);
        _mat.makeBasis(_side, _up, _fwd).scale(_scale.set(sz, sz, sz)).setPosition(_a);
        planes.setMatrixAt(i, _mat);

        const isHubLinked = !!(activeHub && (f.from === activeHub || f.to === activeHub));
        const col = isSel ? COL_SELECTED
          : isHubLinked ? COL_HUB
            : f.isPolar ? COL_POLAR
              : usingLive ? COL_LIVE
                : (f.phase === 'climb' || f.phase === 'descent') ? COL_YELLOW_DIM
                  : COL_YELLOW;
        planes.setColorAt(i, col);

        // Altitude drop-stem from ground projection up to aircraft true/exaggerated height
        const so = i * 6;
        if (showStems && (isSel || isHubLinked || f.isPolar || camDist < 170 || i % 3 === 0)) {
          stemPosArr[so] = _g.x; stemPosArr[so + 1] = _g.y; stemPosArr[so + 2] = _g.z;
          stemPosArr[so + 3] = _a.x; stemPosArr[so + 4] = _a.y; stemPosArr[so + 5] = _a.z;
          stemColArr[so] = col.r * 0.25; stemColArr[so + 1] = col.g * 0.25; stemColArr[so + 2] = col.b * 0.25;
          stemColArr[so + 3] = col.r; stemColArr[so + 4] = col.g; stemColArr[so + 5] = col.b;
        } else {
          stemPosArr[so] = 0; stemPosArr[so + 1] = -9999; stemPosArr[so + 2] = 0;
          stemPosArr[so + 3] = 0; stemPosArr[so + 4] = -9999; stemPosArr[so + 5] = 0;
        }
      }

      airborneCount = air;
      polarCount = pol;
      selectedFlight = foundSel;

      planes.instanceMatrix.needsUpdate = true;
      if (planes.instanceColor) planes.instanceColor.needsUpdate = true;
      stems.visible = showStems;
      if (showStems) {
        (stems.geometry.getAttribute('position') as BufferAttribute).needsUpdate = true;
        (stems.geometry.getAttribute('color') as BufferAttribute).needsUpdate = true;
      }

      if (showArcs && mode === 'day24h' && (m !== lastArcMorph || exag !== lastArcExag || m !== lastMorph || exag !== lastExag)) {
        rebuildFeaturedArcs(ctx);
      }
      lastMorph = m;
      lastExag = exag;

      updateSelectedTrack(ctx, selectedFlight);
    },
    onMorph(_morph, ctx) {
      if (!on) return;
      selTrackKey = '';
      if (showArcs && mode === 'day24h') rebuildFeaturedArcs(ctx);
    },
    pick(ray: Raycaster, ctx: EngineContext): (Selection & { distance: number }) | null {
      if (!on || !planes) return null;
      const list = currentList();
      const count = activeListCount || currentCount();
      let best: (Selection & { distance: number }) | null = null;
      let bestAng = 0.028;

      for (let i = 0; i < count; i++) {
        if (!posActive[i]) continue;
        _a.set(posUnitsX[i]!, posUnitsY[i]!, posUnitsZ[i]!);
        ctx.world.localToWorld(_a);
        const f = list[i]!;
        ctx.project(f.lat, f.lon, 1, _up);
        ctx.project(f.lat, f.lon, 0, _b);
        _up.sub(_b).transformDirection(ctx.world.matrixWorld);
        _g.copy(_a).sub(ray.ray.origin);
        if (_up.dot(_g) > 0) continue; // behind globe horizon
        const dist = _g.length();
        if (dist < 0.001) continue;
        const ang = ray.ray.distanceToPoint(_a) / dist;
        if (ang < bestAng) {
          bestAng = ang;
          best = {
            kind: 'flight',
            id: f.id,
            label: f.source === 'live' ? `${f.callsign} (Live ADS-B)` : `${f.callsign} · ${f.from} → ${f.to}`,
            lat: f.lat,
            lon: f.lon,
            distance: dist,
          };
        }
      }
      return best;
    },
    getSnapshot(): RadarSnapshot {
      return {
        mode,
        liveStatus,
        liveMessage,
        liveUpdatedAt,
        totalCount: mode === 'live' && liveAircraft.length > 0 ? liveAircraft.length : MAX_PLANES,
        airborneCount,
        polarCount,
        waveTimeSec,
        wavePaused,
        activeHub,
        followingId,
        selectedFlight,
      };
    },
    refreshLive,
    setWaveTimeSec(sec: number) {
      waveTimeSec = ((sec % SECONDS_PER_DAY) + SECONDS_PER_DAY) % SECONDS_PER_DAY;
      syncDayStates();
      ctxRef?.requestSnapshot();
    },
    setWavePaused(paused: boolean) {
      wavePaused = paused;
      ctxRef?.requestSnapshot();
    },
    setActiveHub(iata: string | null) {
      activeHub = iata ? iata.toUpperCase() : null;
      if (mode === 'live') refreshLive(hubBounds(activeHub));
      ctxRef?.requestSnapshot();
    },
    setFollowing(id: string | null) {
      followingId = id;
      ctxRef?.requestSnapshot();
    },
    search(query: string, opts?: { hub?: string | null; polarOnly?: boolean; limit?: number }): RadarAircraft[] {
      const list = currentList();
      if (mode !== 'live' || liveAircraft.length === 0) syncDayStates();
      return searchRadarAircraft(list, query, { hub: opts?.hub ?? activeHub, polarOnly: opts?.polarOnly, limit: opts?.limit ?? 80 });
    },
    getFlight,
    dispose() {
      disposed = true;
      liveAc?.abort();
      planes?.geometry.dispose();
      (planes?.material as MeshBasicMaterial | undefined)?.dispose();
      planes?.removeFromParent();
      stems?.geometry.dispose();
      (stems?.material as LineBasicMaterial | undefined)?.dispose();
      stems?.removeFromParent();
      featuredArcs?.geometry.dispose();
      (featuredArcs?.material as LineBasicMaterial | undefined)?.dispose();
      featuredArcs?.removeFromParent();
      selArc?.geometry.dispose();
      (selArc?.material as LineBasicMaterial | undefined)?.dispose();
      selArc?.removeFromParent();
      selJetArc?.geometry.dispose();
      (selJetArc?.material as LineBasicMaterial | undefined)?.dispose();
      selJetArc?.removeFromParent();
      selGround?.geometry.dispose();
      (selGround?.material as LineBasicMaterial | undefined)?.dispose();
      selGround?.removeFromParent();
    },
  };
}
