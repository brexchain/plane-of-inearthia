/** GTAiroplane 6: arcade free flight over the live plane/globe. Owns the camera while active. */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, ConeGeometry, Group, InstancedBufferAttribute, InstancedMesh, Line, LineBasicMaterial, Matrix4, Mesh, MeshBasicMaterial,
  OctahedronGeometry, type PerspectiveCamera, PlaneGeometry, Quaternion, ShaderMaterial, Vector3,
} from 'three';
import { AIRCRAFT, LANDMARKS, QUESTS, type Landmark } from '../data/flightCatalog';
import { FLIGHT_CAMERAS, type AircraftId, type EngineContext, type FlightCamera, type FlightRouteInfo, type FlightSnapshot, type FlightStart, type IFlightSim, type LatLon, type QuestCategory, type SimulatorModule } from '../types/earth';
import { createAircraft, type AircraftRig } from './aircraftMeshes';
import { createFlightAudio, type FlightAudio } from './flightAudio';
import { advance, altToUnits, unitsToAlt, visualBearing } from './flightPhysics';
import { awardBadges, loadProgress, saveProgress, type FlightProgress } from './flightProgress';
import { KM_PER_UNIT, RAD, clamp, greatCircleKm, normalAt, reliefUnits, tangentAt, unproject, wrapLon } from './projection';
import { buildGreatCircleTrack, terrainHeightUnits } from './flightRadarData';
import { buildJetOptimizedTrack, computeFlightJetBoost, type FlightJetBoost } from './jetStreamData';
import { computeVehicleLod, surfaceElevationForMode } from './vehicleLod';

const RIG_SCALE = 0.2, CLEARANCE = 0.07, DISCOVER_KM = 260, TOAST_MS = 1800, PUFFS = 46, PUFF_RANGE = 8, LABELS = 5;
const MUTE_KEY = 'gtairoplane6.muted';
type Toast = NonNullable<FlightSnapshot['toast']>;

export function createFreeFlightSystem(): SimulatorModule<FlightStart, FlightSnapshot> & IFlightSim {
  let ctx: EngineContext | null = null, active = false, rig: AircraftRig | null = null, audio: FlightAudio | null = null;
  let aircraft: AircraftId = 'cessna', camMode: FlightCamera = 'chase', quest: QuestCategory | null = null;
  let progress: FlightProgress = loadProgress(), found = new Set(progress.discovered);
  let muted = ((): boolean => { try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; } })();
  const pos = { lat: 0, lon: 0, headingDeg: 0 };
  let alt = 1, pitch = 0, roll = 0, kmh = 0, throttle = 0.6, boosting = false, paused = false, zoom = 1, lookYaw = 0, lookPitch = 0, snapCamera = true;
  let currentJetBoost: FlightJetBoost | null = null, lastJetMode: FlightJetBoost['mode'] = 'neutral', jetToastCooldown = 0;
  const input = { steer: 0, pitch: 0, throttle: 0, boost: false };
  let gyro: { steer: number; pitch: number } | null = null;
  let toast: Toast | null = null, toastEnd = 0, toastId = 0, tick = 0, slowSaved = 0, rimCooldown = 0; const queue: Toast[] = [];
  let nearest: FlightSnapshot['nearest'] = null; const near: Landmark[] = [];
  let activeRoute: FlightRouteInfo | null = null;
  let trail: LatLon[] = [];

  // scratch
  const P = new Vector3(), N = new Vector3(), E = new Vector3(), F0 = new Vector3(), R = new Vector3(), fwd = new Vector3(), up = new Vector3(), camF = new Vector3(), cam = new Vector3(), tgt = new Vector3(), cup = new Vector3(), v = new Vector3(), w = new Vector3();
  const M = new Matrix4(), Q = new Quaternion(), S = new Vector3(), Y = new Vector3(0, 1, 0), ORIGIN = new Vector3(0, 0, 0), tint = new Color();

  // scenery, built once on first launch
  const root = new Group(); root.name = 'freeFlight'; root.visible = false;
  let pillars: InstancedMesh | null = null, gems: InstancedMesh | null = null, puffs: Mesh<PlaneGeometry, ShaderMaterial> | null = null, puffPos: InstancedBufferAttribute | null = null;
  let routeDirectLine: Line | null = null, routeJetLine: Line | null = null;
  const labelEls: HTMLDivElement[] = [], labelText: string[] = [];

  function buildScenery(c: EngineContext): void {
    if (pillars) return;
    const pg = new ConeGeometry(0.05, 1.5, 8, 1, true); pg.rotateX(Math.PI); pg.translate(0, 0.75, 0);
    pillars = new InstancedMesh(pg, new MeshBasicMaterial({ transparent: true, opacity: 0.42, blending: AdditiveBlending, depthWrite: false }), LANDMARKS.length);
    gems = new InstancedMesh(new OctahedronGeometry(0.09), new MeshBasicMaterial(), LANDMARKS.length);
    pillars.frustumCulled = false; gems.frustumCulled = false; root.add(pillars, gems);

    const g = new PlaneGeometry(1, 1); puffPos = new InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4); g.setAttribute('aPuff', puffPos);
    puffs = new Mesh(g, new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uDay: { value: 1 } },
      vertexShader: `attribute vec4 aPuff; varying vec2 vU; varying float vA; varying float vS; void main(){ vU=uv*2.-1.; vS=aPuff.w; vec4 m=modelViewMatrix*vec4(aPuff.xyz,1.); float d=-m.z; vA=smoothstep(.12,.7,d)*(1.-smoothstep(4.5,7.5,d)); m.xy+=position.xy*vec2(1.7,.8)*aPuff.w; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform float uDay; varying vec2 vU; varying float vA; varying float vS;
        float b(vec2 c,float r){ return smoothstep(r,0.,length(vU-c)); }
        void main(){ float k=fract(vS*37.); float a=b(vec2(0.),.8)+b(vec2(-.42,-.12+.1*k),.5)+b(vec2(.4,-.1),.55)+b(vec2(.1-.3*k,.28),.5); a=smoothstep(.12,1.3,a)*vA*.75; if(a<.004) discard;
        vec3 c=mix(vec3(.10,.13,.2),mix(vec3(.72,.79,.88),vec3(1.),smoothstep(-.4,.4,vU.y)),uDay); gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }` }));
    (g as PlaneGeometry & { isInstancedBufferGeometry?: boolean; instanceCount?: number }).isInstancedBufferGeometry = true; (g as PlaneGeometry & { instanceCount?: number }).instanceCount = PUFFS;
    puffs.frustumCulled = false; root.add(puffs);

    for (let i = 0; i < LABELS; i++) {
      const el = document.createElement('div'); el.style.cssText = 'position:absolute;left:0;top:0;padding:2px 7px;border-radius:8px;background:rgba(2,6,23,.72);color:#e6f4ff;font:600 11px system-ui;white-space:nowrap;display:none;will-change:transform';
      c.labels.append(el); labelEls.push(el); labelText.push('');
    }
    const dGeo = new BufferGeometry(); dGeo.setAttribute('position', new BufferAttribute(new Float32Array(73 * 3), 3));
    routeDirectLine = new Line(dGeo, new LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75, depthWrite: false }));
    routeDirectLine.frustumCulled = false; routeDirectLine.visible = false; routeDirectLine.renderOrder = 6;
    const jGeo = new BufferGeometry(); jGeo.setAttribute('position', new BufferAttribute(new Float32Array(73 * 3), 3));
    routeJetLine = new Line(jGeo, new LineBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.9, depthWrite: false }));
    routeJetLine.frustumCulled = false; routeJetLine.visible = false; routeJetLine.renderOrder = 7;
    root.add(routeDirectLine, routeJetLine);
  }
  function updateRouteLines(): void {
    if (!routeDirectLine || !routeJetLine || !ctx) return;
    if (!activeRoute) { routeDirectLine.visible = false; routeJetLine.visible = false; return; }
    const directPts = buildGreatCircleTrack(activeRoute.from, activeRoute.to, 72);
    const jetPts = buildJetOptimizedTrack(activeRoute.from, activeRoute.to, 72);
    const dAttr = routeDirectLine.geometry.getAttribute('position') as BufferAttribute;
    const jAttr = routeJetLine.geometry.getAttribute('position') as BufferAttribute;
    const dArr = dAttr.array as Float32Array, jArr = jAttr.array as Float32Array;
    const s = ctx.settings();
    const baseFlightU = clamp(alt, 0.45, 2.6);
    for (let i = 0; i <= 72; i++) {
      const dp = directPts[i]!, jp = jetPts[i]!;
      const dGround = terrainHeightUnits(surfaceElevationForMode(ctx.elevation(dp.lat, dp.lon), s.drainWater), s.drainWater, s.flightExag);
      const jGround = terrainHeightUnits(surfaceElevationForMode(ctx.elevation(jp.lat, jp.lon), s.drainWater), s.drainWater, s.flightExag);
      const dU = Math.max(baseFlightU, dGround + 0.38);
      const jU = Math.max(baseFlightU + 0.08, jGround + 0.46);
      ctx.project(dp.lat, dp.lon, dU, v); dArr[i * 3] = v.x; dArr[i * 3 + 1] = v.y; dArr[i * 3 + 2] = v.z;
      ctx.project(jp.lat, jp.lon, jU, v); jArr[i * 3] = v.x; jArr[i * 3 + 1] = v.y; jArr[i * 3 + 2] = v.z;
    }
    dAttr.needsUpdate = true; jAttr.needsUpdate = true;
    routeDirectLine.visible = true; routeJetLine.visible = true;
  }
  function placeBeacon(i: number): void {
    const c = ctx!, l = LANDMARKS[i]!, southOnPlane = l.id === 'south-pole' && c.morph() < 0.5, lat = southOnPlane ? -89.4 : l.lat, lon = southOnPlane ? pos.lon : l.lon;
    c.project(lat, lon, reliefUnits(Math.max(0, c.elevation(lat, lon))), v); normalAt(lat, lon, c.morph(), w); Q.setFromUnitVectors(Y, w);
    const got = found.has(l.id), k = quest && quest !== l.category ? 0.35 : got ? 0.55 : 1; S.setScalar(k);
    pillars!.setMatrixAt(i, M.compose(v, Q, S)); v.addScaledVector(w, 1.5 * k); gems!.setMatrixAt(i, M.compose(v, Q, S));
    tint.setHex(got ? 0x4ade80 : QUESTS[l.category].color); pillars!.setColorAt(i, tint); gems!.setColorAt(i, tint);
  }
  function flushBeacons(): void { for (const m of [pillars!, gems!]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
  function placeBeacons(): void { for (let i = 0; i < LANDMARKS.length; i++) placeBeacon(i); flushBeacons(); }

  function basis(): void {
    const m = ctx!.morph(); ctx!.project(pos.lat, pos.lon, alt, P); normalAt(pos.lat, pos.lon, m, N); tangentAt(pos.lat, pos.lon, m, F0, E);
    const h = pos.headingDeg * RAD; F0.multiplyScalar(Math.cos(h)).addScaledVector(E, Math.sin(h)); R.crossVectors(F0, N).normalize();
    fwd.copy(F0).multiplyScalar(Math.cos(pitch)).addScaledVector(N, Math.sin(pitch)); up.crossVectors(R, fwd).normalize();
    up.multiplyScalar(Math.cos(roll)).addScaledVector(R, Math.sin(roll)); w.crossVectors(fwd, up); M.makeBasis(w, up, v.copy(fwd).negate());
    if (rig) { rig.group.position.copy(P); rig.group.quaternion.setFromRotationMatrix(M); }
  }
  /** Highest ground (units) around the aircraft; tracks live exaggeration (1×–500×) and descends into drained ocean/lake basins. */
  function groundUnits(lat: number, lon: number): number {
    const c = ctx!, s = c.settings(), drain = s.drainWater, k = 0.22 / Math.max(0.2, Math.cos(lat * RAD));
    const e0 = Math.max(
      surfaceElevationForMode(c.elevation(lat, lon), drain),
      surfaceElevationForMode(c.elevation(lat + 0.22, lon), drain),
      surfaceElevationForMode(c.elevation(lat - 0.22, lon), drain),
      surfaceElevationForMode(c.elevation(lat, wrapLon(lon + k)), drain),
      surfaceElevationForMode(c.elevation(lat, wrapLon(lon - k)), drain),
    );
    return terrainHeightUnits(e0, drain, s.flightExag);
  }
  function seedPuff(i: number, anywhere: boolean): void {
    const a = Math.random() * Math.PI * 2, r = anywhere ? Math.sqrt(Math.random()) * PUFF_RANGE : PUFF_RANGE * (0.75 + Math.random() * 0.22);
    // New puffs appear ahead, in the fade zone
    const fa = anywhere ? a : (Math.random() - 0.5) * 2.6; v.copy(P).addScaledVector(F0, Math.cos(fa) * r).addScaledVector(R, Math.sin(fa) * r);
    const l = unproject(v, ctx!.morph()); if (l.lat < -90 || !Number.isFinite(l.lat)) { puffPos!.setXYZW(i, 0, -9999, 0, 0); return; }
    ctx!.project(l.lat, l.lon, reliefUnits(Math.max(0, ctx!.elevation(l.lat, l.lon))) * 0.7 + 0.3 + Math.random() * 0.45, v); puffPos!.setXYZW(i, v.x, v.y, v.z, 0.45 + Math.random() * 0.75);
  }
  function movePuffs(): void {
    let changed = false;
    for (let i = 0; i < PUFFS; i++) { const dx = puffPos!.getX(i) - P.x, dy = puffPos!.getY(i) - P.y, dz = puffPos!.getZ(i) - P.z; if (dx * dx + dy * dy + dz * dz > PUFF_RANGE * PUFF_RANGE * 1.25 && alt < 9) { seedPuff(i, false); changed = true; } }
    if (changed) puffPos!.needsUpdate = true;
  }
  function pushToast(kind: Toast['kind'], title: string, body: string): void { queue.push({ id: ++toastId, title, body, kind }); }
  function stepToast(): void {
    if (toast && performance.now() >= toastEnd) { toast = null; ctx!.requestSnapshot(); }
    if (!toast && queue.length) { toast = queue.shift()!; toastEnd = performance.now() + TOAST_MS; audio?.chime(toast.kind === 'badge'); ctx!.requestSnapshot(); }
  }
  function badges(): void { const b = awardBadges(progress); for (const x of b) pushToast('badge', `${x.emoji} ${x.name}`, 'Badge earned'); if (b.length) saveProgress(progress); }
  /** 5 Hz: discoveries, nearest target, records. Allocation is fine here. */
  function slowTick(): void {
    const c = ctx!; let changed = false;
    for (let i = 0; i < LANDMARKS.length; i++) {
      const l = LANDMARKS[i]!; if (found.has(l.id) || greatCircleKm(pos, l) > DISCOVER_KM) continue;
      found.add(l.id); progress.discovered.push(l.id); changed = true; pushToast('discovery', l.name, l.fact);
      if (LANDMARKS.every((x) => x.category !== l.category || found.has(x.id))) pushToast('discovery', `${QUESTS[l.category].label} quest complete`, 'All landmarks in this quest found');
    }
    if (changed) { saveProgress(progress); placeBeacons(); } else if (c.morph() < 0.5) { placeBeacon(LANDMARKS.findIndex((x) => x.id === 'south-pole')); flushBeacons(); }
    badges(); if (progress.slowSeconds - slowSaved > 5) { slowSaved = progress.slowSeconds; saveProgress(progress); }
    near.length = 0; near.push(...LANDMARKS); near.sort((a, b) => greatCircleKm(pos, a) - greatCircleKm(pos, b));
    const t = near.find((x) => !found.has(x.id) && (!quest || x.category === quest));
    nearest = t ? { id: t.id, name: t.name, distanceKm: greatCircleKm(pos, t), bearingDeg: visualBearing(pos, t, c.morph()) } : null; near.length = LABELS;
    for (let i = 0; i < LABELS; i++) { const l = near[i]!, s = (found.has(l.id) ? '✓ ' : '') + l.name; if (labelText[i] !== s) { labelText[i] = s; labelEls[i]!.textContent = s; } }
  }
  function moveLabels(camera: PerspectiveCamera): void {
    const c = ctx!, el0 = c.renderer.domElement, W = el0.clientWidth, H = el0.clientHeight, globe = c.morph() > 0.5;
    for (let i = 0; i < LABELS; i++) {
      const el = labelEls[i]!, l = near[i]; let show = false;
      if (l && !(l.id === 'south-pole' && !globe)) {
        c.project(l.lat, l.lon, reliefUnits(Math.max(0, c.elevation(l.lat, l.lon))) + 1.75, v); normalAt(l.lat, l.lon, c.morph(), w);
        const d = v.distanceTo(cam); show = d < 22 && (!globe || w.dot(S.copy(cam).sub(v)) > 0); c.world.localToWorld(v).project(camera);
        show = show && v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95; if (show) el.style.transform = `translate(${((v.x + 1) * W) / 2}px,${((1 - v.y) * H) / 2}px) translate(-50%,-100%)`;
      }
      const disp = show ? 'block' : 'none'; if (el.style.display !== disp) el.style.display = disp;
    }
  }
  function mountRig(id: AircraftId): void {
    rig?.dispose(); aircraft = id; rig = createAircraft(id); rig.group.scale.setScalar(RIG_SCALE); root.add(rig.group);
    if (!progress.flown.includes(id)) { progress.flown.push(id); saveProgress(progress); } audio?.setKind(AIRCRAFT[id].sound);
  }

  return {
    id: 'freeFlight',
    get active() { return active; },
    init(c) { ctx = c; c.world.add(root); },
    start(s, c) {
      ctx = c; if (active) this.stop(c); buildScenery(c); progress = loadProgress(); found = new Set(progress.discovered); slowSaved = progress.slowSeconds;
      active = true; paused = false; root.visible = true; pos.lat = clamp(s.lat, -89.4, 89.9); pos.lon = wrapLon(s.lon); pos.headingDeg = s.headingDeg ?? 90;
      activeRoute = s.route ?? null;
      trail = [{ lat: pos.lat, lon: pos.lon }];
      const spec = AIRCRAFT[s.aircraft]; throttle = 0.6; pitch = 0; roll = 0; gyro = null; input.steer = input.pitch = input.throttle = 0; input.boost = false;
      audio = createFlightAudio(spec.sound, muted); mountRig(s.aircraft);
      const startAltM = s.altitudeM ?? Math.min(spec.ceilingM * 0.55, 6500);
      alt = Math.max(altToUnits(startAltM), groundUnits(pos.lat, pos.lon) + 0.35);
      kmh = spec.minKmh + (spec.maxKmh - spec.minKmh) * 0.4; zoom = 1; lookYaw = lookPitch = 0; snapCamera = true; toast = null; queue.length = 0; tick = 0;
      currentJetBoost = null; lastJetMode = 'neutral'; jetToastCooldown = 0;
      basis(); for (let i = 0; i < PUFFS; i++) seedPuff(i, true); puffPos!.needsUpdate = true; placeBeacons(); updateRouteLines(); slowTick();
    },
    stop() {
      if (!active) return; active = false; root.visible = false; activeRoute = null; trail = []; currentJetBoost = null; lastJetMode = 'neutral'; saveProgress(progress); audio?.stop(); audio = null; rig?.dispose(); rig = null; gyro = null; toast = null; queue.length = 0;
      for (const el of labelEls) el.style.display = 'none';
    },
    setControls(c) { if (c.steer !== undefined) input.steer = clamp(c.steer, -1, 1); if (c.pitch !== undefined) input.pitch = clamp(c.pitch, -1, 1); if (c.throttle !== undefined) input.throttle = clamp(c.throttle, -1, 1); if (c.boost !== undefined) input.boost = c.boost; },
    setGyro(g) { gyro = g; },
    look(y, p) { lookYaw = ((lookYaw + y + 540) % 360) - 180; lookPitch = clamp(lookPitch + p, -75, 75); },
    zoomBy(f) { zoom = clamp(zoom * f, 0.0045, 6); },
    resetLook() { lookYaw = 0; lookPitch = 0; zoom = 1; snapCamera = true; ctx?.requestSnapshot(); },
    onSettings() { if (active) { placeBeacons(); updateRouteLines(); } },
    onMorph() { if (active) { placeBeacons(); updateRouteLines(); } },
    update(dt, c) {
      if (!active || !rig) return; stepToast();
      const spec = AIRCRAFT[aircraft], heli = aircraft === 'helicopter';
      if (!paused) {
        const steer = clamp(input.steer + (gyro?.steer ?? 0), -1, 1), pull = clamp(input.pitch + (gyro?.pitch ?? 0), -1, 1);
        throttle = clamp(throttle + input.throttle * dt * 0.55, 0, 1); boosting = input.boost && throttle > 0.05;
        const metres = unitsToAlt(alt), top = aircraft === 'shuttle' ? spec.maxKmh * clamp(metres / 100000, 0.35, 1) : spec.maxKmh;
        const want = (spec.minKmh + (Math.max(top, spec.minKmh) - spec.minKmh) * throttle) * (boosting ? 1.3 : 1); kmh += (want - kmh) * Math.min(1, dt * 1.4);

        // Compute atmospheric coupling with high-altitude jet streams
        currentJetBoost = computeFlightJetBoost(pos.lat, pos.lon, pos.headingDeg, kmh, metres);
        const effectiveKmh = currentJetBoost.groundSpeedKmh;

        // Advance over Earth based on real boosted ground speed
        const s = (effectiveKmh / 3600) * (spec.timeCompression / KM_PER_UNIT), ease = Math.min(1, dt * 3.4 * spec.agility);
        roll += (steer * (heli ? 0.45 : aircraft === 'fighter' ? 1.25 : 0.85) - roll) * ease; pitch += ((heli ? -throttle * 0.2 + pull * 0.16 : pull * (aircraft === 'cessna' ? 0.42 : 0.62)) - pitch) * ease;
        pos.headingDeg = (pos.headingDeg + steer * 38 * spec.agility * dt + 360) % 360;

        // Contextual toast notifications when entering jet stream boost or severe headwind drag
        jetToastCooldown = Math.max(0, jetToastCooldown - dt);
        if (currentJetBoost.mode !== lastJetMode && jetToastCooldown <= 0) {
          if (currentJetBoost.mode === 'tailwind_boost') {
            jetToastCooldown = 22;
            pushToast('jetstream', `⚡ ${currentJetBoost.beltShort} Tailwind (+${currentJetBoost.boostKmh} km/h)`, `Jet-Powered Economy Flight: ~${currentJetBoost.fuelSavedPct}% less fuel · saving up to ${currentJetBoost.timeSavedMinEstimate} min!`);
          } else if (currentJetBoost.mode === 'headwind_drag') {
            jetToastCooldown = 22;
            pushToast('jetstream', `💨 Severe Headwind Drag (${currentJetBoost.boostKmh} km/h)`, `Airlines detour around this corridor to avoid burning ~${Math.round(Math.abs(currentJetBoost.boostKmh) / Math.max(100, kmh) * 100)}% more fuel.`);
          }
          lastJetMode = currentJetBoost.mode;
        }

        rimCooldown -= dt;
        if (advance(pos, s * dt * Math.cos(pitch), c.morph()) && rimCooldown <= 0) { rimCooldown = 25; pushToast('discovery', 'Rim of the map', 'This whole edge is one point on Earth: the South Pole, stretched by the projection.'); }
        const ground = groundUnits(pos.lat, pos.lon) + CLEARANCE, ceiling = Math.max(altToUnits(spec.ceilingM), ground + 0.2);
        alt += heli ? pull * 0.42 * dt : s * Math.sin(pitch) * dt * (aircraft === 'shuttle' ? 1.3 : 0.7);
        if (alt > ceiling) alt += (ceiling - alt) * Math.min(1, dt * 4); if (alt < ground) alt += (ground - alt) * Math.min(1, dt * 14);
        progress.topKmh = Math.max(progress.topKmh, effectiveKmh); progress.topAltM = Math.max(progress.topAltM, unitsToAlt(alt)); if (kmh < 150) progress.slowSeconds += dt;
        rig.update(dt, throttle, boosting); audio?.update(throttle, boosting, kmh / spec.maxKmh); tick += dt;
        if (tick > 0.2) {
          tick = 0; slowTick();
          const lastT = trail[trail.length - 1];
          if (!lastT || greatCircleKm(lastT, pos) > 55) {
            trail.push({ lat: pos.lat, lon: pos.lon });
            if (trail.length > 140) trail.shift();
          }
        }
      }
      basis(); movePuffs();
      const sun = c.sunPoint(), sinAlt = Math.sin(pos.lat * RAD) * Math.sin(sun.lat * RAD) + Math.cos(pos.lat * RAD) * Math.cos(sun.lat * RAD) * Math.cos((pos.lon - sun.lon) * RAD);
      const day = clamp((sinAlt + 0.14) / 0.3, 0, 1);
      puffs!.material.uniforms['uDay']!.value = day;
    },
    updateCamera(dt, camera, c) {
      if (snapCamera) { camF.copy(F0); snapCamera = false; } else camF.lerp(F0, Math.min(1, dt * 4.5));
      camF.addScaledVector(N, -camF.dot(N)); if (camF.lengthSq() < 1e-4) camF.copy(F0); camF.normalize();
      const yaw = lookYaw * RAD, lp = lookPitch * RAD; let fov = 58;
      let camDistForFar = 20;
      if (camMode === 'cockpit') {
        fov = clamp(68 / Math.max(0.25, zoom), 18, 100); cam.copy(P).addScaledVector(fwd, 0.085).addScaledVector(up, 0.02);
        tgt.copy(fwd).applyAxisAngle(up, -yaw); w.crossVectors(tgt, up).normalize(); tgt.applyAxisAngle(w, -lp).add(cam); cup.copy(up);
      } else if (camMode === 'belly') {
        fov = clamp(72 / Math.max(0.25, zoom), 20, 105); cam.copy(P).addScaledVector(up, -0.16).addScaledVector(fwd, -0.5);
        tgt.copy(F0).multiplyScalar(Math.cos(lp - 0.04)).addScaledVector(N, -Math.sin(lp - 0.04)).applyAxisAngle(N, -yaw).add(cam); cup.copy(N);
      } else {
        const lod = computeVehicleLod({ mode: 'flight', vehicleId: aircraft, speedKmh: kmh, altitudeM: unitsToAlt(alt), reliefDetail: c.settings().reliefDetail });
        const over = camMode === 'overhead';
        const d = ((over ? 2.4 : 0.62) * lod.cameraPullbackFactor) / zoom;
        camDistForFar = d;
        const el = clamp((over ? 86 : 15) + lookPitch, 2, 90) * RAD;
        const overview = clamp((0.18 - zoom) / 0.16, 0, 1);
        v.copy(camF).applyAxisAngle(N, -yaw);
        tgt.copy(P).addScaledVector(N, over ? 0 : 0.05).lerp(ORIGIN, overview * 0.92);
        cam.copy(tgt).addScaledVector(v, -Math.cos(el) * d).addScaledVector(N, Math.sin(el) * d);
        cup.copy(over ? v : N); if (!over) cup.addScaledVector(R, Math.sin(roll) * 0.12);
        if (zoom > 0.2) {
          const l = unproject(cam, c.morph());
          if (Number.isFinite(l.lat) && l.lat > -90) { c.project(l.lat, l.lon, groundUnits(l.lat, l.lon) + 0.05, w); normalAt(l.lat, l.lon, c.morph(), v); const h = w.sub(cam).dot(v); if (h > 0) cam.addScaledVector(v, h); }
        }
      }
      if (rig) rig.group.visible = camMode !== 'cockpit';
      c.world.updateMatrixWorld(true);
      camera.up.copy(cup).transformDirection(c.world.matrixWorld); camera.position.copy(c.world.localToWorld(v.copy(cam))); camera.lookAt(c.world.localToWorld(w.copy(tgt)));
      camera.near = zoom < 0.08 ? 0.25 : 0.012;
      camera.far = Math.max(900, camDistForFar * 4 + 400);
      camera.fov = camera.aspect < 0.8 ? Math.min(100, fov * 1.22) : fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); moveLabels(camera);
    },
    snapshot() {
      const over = camMode === 'overhead';
      const el = clamp((over ? 86 : 15) + lookPitch, 2, 90);
      return { active, aircraft, camera: camMode, lat: pos.lat, lon: pos.lon, altitudeM: unitsToAlt(alt), speedKmh: currentJetBoost ? currentJetBoost.groundSpeedKmh : kmh, headingDeg: pos.headingDeg, pitchDeg: pitch / RAD, rollDeg: roll / RAD, throttle, boost: boosting, paused, muted,
        zoom, lookYaw, lookPitch, tiltDeg: Math.round(clamp(90 - el, 0, 85)), gyroActive: gyro !== null, discovered: found.size, totalLandmarks: LANDMARKS.length, nearest, questCategory: quest, badges: [...progress.badges], route: activeRoute, trail, toast,
        jetStream: currentJetBoost };
    },
    setAircraft(a) { if (!active || a === aircraft) return; mountRig(a); kmh = Math.min(kmh, AIRCRAFT[a].maxKmh); badges(); ctx?.requestSnapshot(); },
    setCamera(m) { camMode = m; lookYaw = lookPitch = 0; zoom = 1; snapCamera = true; ctx?.requestSnapshot(); },
    cycleCamera() { this.setCamera(FLIGHT_CAMERAS[(FLIGHT_CAMERAS.indexOf(camMode) + 1) % FLIGHT_CAMERAS.length]!); },
    setPaused(p) { paused = p; if (p) audio?.update(0, false, 0); ctx?.requestSnapshot(); },
    setMuted(m) { muted = m; audio?.setMuted(m); try { localStorage.setItem(MUTE_KEY, m ? '1' : '0'); } catch { /* private mode */ } ctx?.requestSnapshot(); },
    setQuestCategory(q) { quest = q; if (active) { placeBeacons(); slowTick(); } ctx?.requestSnapshot(); },
    setZoom(z) { zoom = clamp(z, 0.0045, 6); ctx?.requestSnapshot(); },
    setTilt(tiltDeg) {
      if (camMode === 'cockpit' || camMode === 'belly') camMode = 'chase';
      const targetEl = 90 - clamp(tiltDeg, 0, 85);
      const baseEl = camMode === 'overhead' ? 86 : 15;
      lookPitch = clamp(targetEl - baseEl, -75, 75);
      ctx?.requestSnapshot();
    },
    teleport(p) {
      if (!active) return; pos.lat = clamp(p.lat, -89.4, 89.9); pos.lon = wrapLon(p.lon); alt = Math.max(alt, groundUnits(pos.lat, pos.lon) + 0.3); snapCamera = true;
      basis(); for (let i = 0; i < PUFFS; i++) seedPuff(i, true); puffPos!.needsUpdate = true; slowTick(); ctx?.requestSnapshot();
    },
    dispose() {
      if (ctx) this.stop(ctx); root.removeFromParent(); for (const el of labelEls) el.remove();
      for (const m of [pillars, gems, puffs]) if (m) { m.geometry.dispose(); (m.material as MeshBasicMaterial).dispose(); }
      for (const l of [routeDirectLine, routeJetLine]) if (l) { l.geometry.dispose(); (l.material as LineBasicMaterial).dispose(); }
    },
  };
}
