/**
 * 3D Jet Stream & Wind Flow Animation Module.
 * Renders glowing wind ribbons at cruise altitude (FL310–FL420 scaled by live exaggeration),
 * animated directional wind darts traveling at speeds proportional to real jet-core km/h,
 * and clickable belt labels explaining wind direction & airline route strategies.
 */
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedMesh,
  Matrix4, Mesh, MeshBasicMaterial, ShaderMaterial, Vector3,
} from 'three';
import type { EngineContext, EngineModule, EngineSettings, LatLon, SharedUniforms } from '../types/earth';
import { DEM_PEAK_SCALE, flightRenderAltUnits } from './flightRadarData';
import { JET_BELTS, buildJetBeltRibbons, type JetBeltSpec } from './jetStreamData';
import { LabelSet, pickNearest, type RibbonPath } from './layerKit';
import { PROJECTION_GLSL } from './projection';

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

interface JetRiverRibbons {
  mesh: Mesh;
  dispose(): void;
}

/**
 * Creates 3D extruded atmospheric-river ribbons with GPU fluid dynamics:
 * parabolic Poiseuille velocity shear, downstream cascading wave surges,
 * fine river ripples, and glowing current filaments.
 */
function createJetRiverRibbons(paths: RibbonPath[], shared: SharedUniforms, widthPx = 5.8): JetRiverRibbons {
  let segs = 0;
  for (const p of paths) segs += p.points.length - 1;
  const A = new Float32Array(segs * 12);
  const B = new Float32Array(segs * 12);
  const M = new Float32Array(segs * 16);
  const C = new Float32Array(segs * 12);
  const idx = new Uint32Array(segs * 6);

  let q = 0;
  for (let pi = 0; pi < paths.length; pi++) {
    const p = paths[pi]!;
    const n = p.points.length - 1;
    for (let i = 0; i < n; i++, q++) {
      const a = p.points[i]!;
      const b = p.points[i + 1]!;
      const ta = i / n;
      const tb = (i + 1) / n;
      for (let k = 0; k < 4; k++) {
        const o = (q * 4 + k) * 3;
        const m = (q * 4 + k) * 4;
        const end = k >> 1;
        A[o] = a.lat; A[o + 1] = a.lon; A[o + 2] = p.alt;
        B[o] = b.lat; B[o + 1] = b.lon; B[o + 2] = p.alt;
        M[m] = end;
        M[m + 1] = k & 1 ? 1 : -1;
        M[m + 2] = end ? tb : ta;
        M[m + 3] = p.phase ?? 0;
        C[o] = p.color[0]; C[o + 1] = p.color[1]; C[o + 2] = p.color[2];
      }
    }
  }

  for (let i = 0; i < segs; i++) {
    const v = i * 4;
    const o = i * 6;
    idx[o] = v; idx[o + 1] = v + 1; idx[o + 2] = v + 2;
    idx[o + 3] = v + 2; idx[o + 4] = v + 1; idx[o + 5] = v + 3;
  }

  const geo = new BufferGeometry();
  geo.setAttribute('pa', new BufferAttribute(A, 3));
  geo.setAttribute('pb', new BufferAttribute(B, 3));
  geo.setAttribute('meta', new BufferAttribute(M, 4));
  geo.setAttribute('col', new BufferAttribute(C, 3));
  geo.setIndex(new BufferAttribute(idx, 1));

  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      ...shared,
      uRes: { value: [1280, 800] },
      uW: { value: widthPx },
      uOp: { value: 0.88 },
    },
    vertexShader: `
      attribute vec3 pa, pb;
      attribute vec4 meta;
      attribute vec3 col;
      uniform float uMorph, uW;
      uniform vec2 uRes;
      varying vec3 vC;
      varying vec2 vT;
      varying float vS;
      ${PROJECTION_GLSL}
      void main(){
        mat4 mvp = projectionMatrix * modelViewMatrix;
        vec4 a = mvp * vec4(earthProject(pa.xy, pa.z, uMorph), 1.0);
        vec4 b = mvp * vec4(earthProject(pb.xy, pb.z, uMorph), 1.0);
        vec4 p = meta.x < 0.5 ? a : b;
        vC = col;
        vT = meta.zw;
        vS = meta.y;
        if (a.w < 0.02 || b.w < 0.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec2 d = (b.xy / b.w - a.xy / a.w) * uRes;
        d = length(d) < 1e-4 ? vec2(1.0, 0.0) : normalize(d);
        p.xy += vec2(-d.y, d.x) * meta.y * uW / uRes * p.w;
        gl_Position = p;
      }
    `,
    fragmentShader: `
      uniform float uTime, uOp;
      varying vec3 vC;
      varying vec2 vT;
      varying float vS;
      void main(){
        float t = vT.x;
        float crossS = vS;

        // Fluid river velocity shear: center flows fastest, edges flow slower
        float shear = 1.0 - 0.35 * crossS * crossS;
        
        // Continuous river current coordinate moving forward with time
        float flow = t * 18.0 - uTime * 0.18 * shear + vT.y;

        // Multi-frequency fluid waves flowing downstream
        float surge = sin(flow * 6.2831853);
        float surgeCrest = smoothstep(0.40, 0.98, surge);

        // Fine river ripples and turbulence
        float ripples = sin(flow * 36.0 + sin(crossS * 6.283) * 1.5) * 0.5 + 0.5;

        // Fluid streamline filaments across the ribbon width
        float filaments = cos(crossS * 14.0 + sin(flow * 12.0) * 1.3) * 0.5 + 0.5;

        // River banks fade + luminous torrent core
        float bankFade = 1.0 - smoothstep(0.46, 1.0, abs(crossS));
        float coreGlow = exp(-crossS * crossS * 5.2);

        // Alpha calculation
        float alpha = bankFade * (0.32 + 0.45 * coreGlow + 0.18 * ripples * surgeCrest + 0.14 * filaments) * uOp;

        // Color blending with glowing crystalline wave highlights
        vec3 col = mix(vC, vec3(1.0, 1.0, 1.0), coreGlow * 0.48 + surgeCrest * 0.42 + ripples * 0.20);
        if (ripples > 0.84 && abs(crossS) < 0.62) {
          col = mix(col, vec3(1.0, 1.0, 1.0), 0.55);
          alpha = min(1.0, alpha + 0.18);
        }

        gl_FragColor = vec4(col, min(1.0, max(0.0, alpha)));
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.name = 'jetStreamRibbons';
  mesh.onBeforeRender = (r) => {
    const u = material.uniforms['uRes']!.value as number[];
    const el = r.domElement;
    u[0] = el.clientWidth || 1;
    u[1] = el.clientHeight || 1;
  };

  return {
    mesh,
    dispose() {
      geo.dispose();
      material.dispose();
    },
  };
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
  let rib: JetRiverRibbons | null = null;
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
    rib = createJetRiverRibbons(paths, ctx.uniforms, 5.8);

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
    rib = createJetRiverRibbons(paths, ctx.uniforms, 5.8);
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
