/**
 * 3D Jet Stream & Wind Flow Animation Module.
 * Renders glowing wind ribbons at cruise altitude (FL310–FL420 scaled by live exaggeration),
 * animated directional wind darts traveling at speeds proportional to real jet-core km/h,
 * and clickable belt labels explaining wind direction & airline route strategies.
 */
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedMesh,
  Matrix4, MeshBasicMaterial, Vector3,
} from 'three';
import type { EngineContext, EngineModule, EngineSettings, LatLon } from '../types/earth';
import { DEM_PEAK_SCALE, flightRenderAltUnits } from './flightRadarData';
import { JET_BELTS, buildJetBeltRibbons, type JetBeltSpec } from './jetStreamData';
import { LabelSet, createRibbons, pickNearest, type RibbonPath, type Ribbons } from './layerKit';

function jetShellAltU(altM: number, drain: boolean, exag: number): number {
  const cappedExag = Math.min(exag, 65);
  return flightRenderAltUnits(altM, 0, drain, cappedExag, 0.05, DEM_PEAK_SCALE).planeU;
}

interface StreamAnim {
  belt: JetBeltSpec;
  pts: LatLon[];
  dartOffset: number;
  count: number;
}

/** Sleek 3D wind arrow / chevron pointing along +Z. */
function buildWindDartGeometry(): BufferGeometry {
  const verts = new Float32Array([
    0, 0.04, 1.0,    -0.55, 0, -0.55,   0, 0.02, -0.18,
    0, 0.04, 1.0,     0, 0.02, -0.18,   0.55, 0, -0.55,
    0, -0.02, 1.0,    0, 0.02, -0.18,  -0.55, 0, -0.55,
    0, -0.02, 1.0,    0.55, 0, -0.55,   0, 0.02, -0.18,
  ]);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createJetStreams(): EngineModule {
  let rib: Ribbons | null = null;
  let darts: InstancedMesh | null = null;
  let labels: LabelSet | null = null;
  let on = false;
  let exag = 100;
  let drain = false;
  let flowPhase = 0;

  const streams: StreamAnim[] = [];
  let totalDarts = 0;
  const _a = new Vector3();
  const _b = new Vector3();
  const _up = new Vector3();
  const _fwd = new Vector3();
  const _side = new Vector3();
  const _scale = new Vector3();
  const _mat = new Matrix4();
  const _camW = new Vector3();

  const labelAnchors = JET_BELTS.map((b, idx) => ({
    id: `jet:${b.id}`,
    belt: b,
    lat: b.coreLat,
    lon: idx === 4 ? -125 : idx === 0 ? -38 : idx === 2 ? -100 : idx === 1 ? 75 : 140,
    label: `${b.name} (${b.windDirDeg < 180 ? 'W → E' : 'E → W'} ~${b.avgKmh} km/h)`,
    alt: 1.8,
  }));

  function samplePathAt(pts: readonly LatLon[], u: number): { a: LatLon; b: LatLon } {
    const n = pts.length - 1;
    const t = (((u % 1) + 1) % 1) * n;
    const i = Math.min(n - 1, Math.floor(t));
    const f = t - i;
    const p0 = pts[i]!;
    const p1 = pts[i + 1]!;
    return {
      a: { lat: p0.lat + (p1.lat - p0.lat) * f, lon: p0.lon + (p1.lon - p0.lon) * f },
      b: p1,
    };
  }

  function ribbonPathsForExag(ctx: EngineContext): RibbonPath[] {
    const paths: RibbonPath[] = [];
    streams.length = 0;
    let offset = 0;
    for (let bi = 0; bi < JET_BELTS.length; bi++) {
      const b = JET_BELTS[bi]!;
      const lines = buildJetBeltRibbons(b, 120);
      const dartsPerLine = b.avgKmh >= 180 ? 18 : b.avgKmh >= 130 ? 14 : 10;
      for (let li = 0; li < lines.length; li++) {
        const pts = lines[li]!;
        const altU = jetShellAltU(b.altM, drain, exag);
        paths.push({
          points: pts,
          alt: altU,
          color: b.color,
          phase: bi * 0.17 + li * 0.35,
        });
        streams.push({ belt: b, pts, dartOffset: offset, count: dartsPerLine });
        offset += dartsPerLine;
      }
    }
    totalDarts = offset;
    void ctx;
    return paths;
  }

  function build(ctx: EngineContext): void {
    const paths = ribbonPathsForExag(ctx);
    rib = createRibbons(paths, ctx.uniforms, {
      widthPx: 3.4,
      opacity: 0.72,
      pulses: 7,
      pulseSpeed: 0.065,
      pulseLen: 0.11,
    });
    rib.mesh.name = 'jetStreamRibbons';
    rib.mesh.renderOrder = 6;

    const geo = buildWindDartGeometry();
    const mat = new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, transparent: true, opacity: 0.92 });
    darts = new InstancedMesh(geo, mat, totalDarts);
    darts.name = 'jetStreamDarts';
    darts.frustumCulled = false;
    darts.renderOrder = 7;
    const col = new Color();
    for (const s of streams) {
      col.setRGB(s.belt.color[0], s.belt.color[1], s.belt.color[2]);
      for (let k = 0; k < s.count; k++) darts.setColorAt(s.dartOffset + k, col);
    }
    if (darts.instanceColor) darts.instanceColor.needsUpdate = true;

    ctx.world.add(rib.mesh, darts);

    labels = new LabelSet(
      ctx,
      'jet',
      labelAnchors.map((a) => ({
        id: a.id,
        lat: a.lat,
        lon: a.lon,
        alt: jetShellAltU(a.belt.altM, drain, exag) + 0.35,
        text: `${a.belt.shortName} · ${a.belt.windDirDeg < 180 ? 'W→E' : 'E→W'} ${a.belt.avgKmh} km/h`,
        className: a.belt.avgKmh >= 180 ? 'text-rose-200 border-rose-400/35' : a.belt.avgKmh >= 120 ? 'text-amber-200 border-amber-400/35' : 'text-sky-200 border-sky-400/35',
        priority: a.belt.avgKmh,
      })),
      (l) => {
        const hit = labelAnchors.find((x) => x.id === l.id);
        if (hit) ctx.select({ kind: 'point', id: hit.id, label: `${hit.label} — ${hit.belt.description}`, lat: hit.lat, lon: hit.lon });
      },
    );
  }

  function rebuildAltitudes(ctx: EngineContext): void {
    if (!rib) return;
    rib.dispose();
    rib.mesh.removeFromParent();
    const paths = ribbonPathsForExag(ctx);
    rib = createRibbons(paths, ctx.uniforms, {
      widthPx: 3.4,
      opacity: 0.72,
      pulses: 7,
      pulseSpeed: 0.065,
      pulseLen: 0.11,
    });
    rib.mesh.name = 'jetStreamRibbons';
    rib.mesh.renderOrder = 6;
    rib.mesh.visible = on;
    ctx.world.add(rib.mesh);
    if (labels) {
      for (const a of labelAnchors) {
        labels.move(a.id, a.lat, a.lon, jetShellAltU(a.belt.altM, drain, exag) + 0.35);
      }
    }
  }

  function syncSettings(s: Readonly<EngineSettings>, ctx: EngineContext): void {
    const exagChanged = s.flightExag !== exag || s.drainWater !== drain;
    exag = s.flightExag;
    drain = s.drainWater;
    const nextOn = s.showJetStreams;
    if (nextOn !== on) {
      on = nextOn;
      if (on && !rib) build(ctx);
      if (rib) rib.mesh.visible = on;
      if (darts) darts.visible = on;
      if (!on) labels?.hideAll();
    } else if (on && exagChanged && rib) {
      rebuildAltitudes(ctx);
    }
  }

  return {
    id: 'jetStreams',
    init() {},
    onSettings(s, ctx) {
      syncSettings(s, ctx);
    },
    update(dt, ctx) {
      if (!on || !darts || !rib) return;
      // Advance normalized flow phase; faster belts visually streak faster proportionally to avgKmh
      flowPhase = (flowPhase + dt * 0.025) % 1000;
      const under = ctx.settings().flip !== 'none';
      labels?.update(dt, ctx, under);

      ctx.world.updateMatrixWorld();
      const fovScale = Math.tan(ctx.camera.fov * (Math.PI / 180) * 0.5);

      for (let si = 0; si < streams.length; si++) {
        const st = streams[si]!;
        const speedMul = st.belt.avgKmh / 160;
        const altU = jetShellAltU(st.belt.altM, drain, exag) + 0.08;
        for (let k = 0; k < st.count; k++) {
          const u = (k / st.count + flowPhase * speedMul + si * 0.07) % 1;
          const samp = samplePathAt(st.pts, u);
          ctx.project(samp.a.lat, samp.a.lon, altU, _a);
          ctx.project(samp.b.lat, samp.b.lon, altU, _b);
          ctx.project(samp.a.lat, samp.a.lon, altU + 1, _up).sub(_a).normalize();
          _fwd.copy(_b).sub(_a);
          if (_fwd.lengthSq() < 1e-8) _fwd.set(1, 0, 0);
          else _fwd.normalize();
          _side.crossVectors(_up, _fwd);
          if (_side.lengthSq() < 1e-8) _side.set(0, 0, 1);
          else _side.normalize();
          _up.crossVectors(_fwd, _side).normalize();

          _camW.copy(_a);
          ctx.world.localToWorld(_camW);
          const camDist = _camW.distanceTo(ctx.camera.position);
          const sz = Math.max(0.18, Math.min(2.2, camDist * fovScale * 0.015));
          _mat.makeBasis(_side, _up, _fwd).scale(_scale.set(sz, sz, sz * (0.9 + 0.35 * speedMul))).setPosition(_a);
          darts.setMatrixAt(st.dartOffset + k, _mat);
        }
      }
      darts.instanceMatrix.needsUpdate = true;
    },
    pick: (ray, ctx) => {
      if (!on) return null;
      const items = labelAnchors.map((a) => ({
        id: a.id,
        label: `${a.label} — ${a.belt.description}`,
        lat: a.lat,
        lon: a.lon,
        alt: jetShellAltU(a.belt.altM, drain, exag) + 0.35,
      }));
      return pickNearest(ray, ctx, 'point', items, 0.025, ctx.settings().flip !== 'none');
    },
    dispose() {
      rib?.dispose();
      darts?.geometry.dispose();
      (darts?.material as MeshBasicMaterial | undefined)?.dispose();
      darts?.removeFromParent();
      labels?.dispose();
    },
  };
}
