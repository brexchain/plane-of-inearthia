/** Screen-space thick polylines and animated downstream flow dots on the morphing Earth, draped to live terrain exaggeration. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Mesh, Points, ShaderMaterial, Vector2, type Texture } from 'three';
import type { LatLon, SharedUniforms } from '../types/earth';
import { PROJECTION_GLSL } from './projection';
import { TERRAIN_HEIGHT_GLSL, advanceFlowProgress, buildRiverSampleTable, riverFlowDotCount, sampleRiverAt, type RiverSampleTable } from './riverFlow';

/** Catmull-Rom densified path; fine for the short lon steps of rivers. */
export function smoothPath(p: readonly LatLon[], sub = 6): LatLon[] {
  const out: LatLon[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[i + 1]!, d = p[Math.min(p.length - 1, i + 2)]!;
    for (let k = 0; k < sub; k++) {
      const t = k / sub, t2 = t * t, t3 = t2 * t;
      const f = (x: number, y: number, z: number, w: number): number =>
        0.5 * (2 * y + (z - x) * t + (2 * x - 5 * y + 4 * z - w) * t2 + (3 * y - x - 3 * z + w) * t3);
      out.push({ lat: f(a.lat, b.lat, c.lat, d.lat), lon: f(a.lon, b.lon, c.lon, d.lon) });
    }
  }
  out.push(p[p.length - 1]!);
  return out;
}

export function createThickLines(paths: readonly (readonly LatLon[])[], shared: SharedUniforms, relief: Texture, color: number, px: number): Mesh<BufferGeometry, ShaderMaterial> {
  const a: number[] = [], b: number[] = [], s: number[] = [], idx: number[] = [];
  let n = 0;
  for (const p of paths) {
    for (let i = 1; i < p.length; i++) {
      const u = p[i - 1]!, v = p[i]!, t0 = (i - 1) / (p.length - 1), t1 = i / (p.length - 1);
      for (const [end, side] of [[0, -1], [0, 1], [1, -1], [1, 1]] as const) {
        a.push(u.lat, u.lon);
        b.push(v.lat, v.lon);
        s.push(end, side, end ? t1 : t0);
      }
      idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
      n += 4;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('llA', new BufferAttribute(new Float32Array(a), 2));
  g.setAttribute('llB', new BufferAttribute(new Float32Array(b), 2));
  g.setAttribute('seg', new BufferAttribute(new Float32Array(s), 3));
  g.setIndex(idx);
  const m = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -6,
    uniforms: { ...shared, uRelief: { value: relief }, uRes: { value: new Vector2(1, 1) }, uPx: { value: px }, uColor: { value: new Color(color) } },
    vertexShader: `attribute vec2 llA, llB; attribute vec3 seg; uniform float uMorph, uPx, uReliefExag, uDrain; uniform vec2 uRes; uniform sampler2D uRelief; varying vec2 vS;
      ${PROJECTION_GLSL}
      ${TERRAIN_HEIGHT_GLSL}
      vec4 at(vec2 l){ float h = overlayTerrainU(l, uRelief, uReliefExag, uDrain) + 0.16; return projectionMatrix * modelViewMatrix * vec4(earthProject(l, h, uMorph), 1.); }
      void main(){ vec4 A=at(llA), B=at(llB); vec2 d=(B.xy/B.w-A.xy/A.w)*uRes; d=length(d)>1e-5?normalize(d):vec2(1.,0.); vec4 p=seg.x<.5?A:B;
        p.xy += (vec2(-d.y,d.x)*seg.y + d*(seg.x*2.-1.)*.5)*uPx*(.62+.42*seg.z)/uRes*p.w*2.; vS=vec2(seg.z,seg.y); gl_Position=p; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uTime; varying vec2 vS;
      void main(){
        // Subtle animated downstream shimmer travelling from source (0) to mouth (1)
        float wave = pow(fract(vS.x * 5.0 - uTime * 0.45), 4.0);
        vec3 c = mix(uColor * 0.88, vec3(0.88, 0.97, 1.0), wave * 0.52);
        gl_FragColor = vec4(c, (1. - pow(abs(vS.y), 3.5)) * (0.86 + 0.14 * wave));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

export interface RiverFlowDots {
  points: Points<BufferGeometry, ShaderMaterial>;
  update(dt: number, visible: boolean): void;
  dispose(): void;
}

/**
 * Animated downstream indicator droplets streaming along every river from source → mouth.
 * Draped cleanly onto live exaggerated terrain via uRelief + uReliefExag + uDrain.
 */
export function createRiverFlowDots(ids: readonly string[], paths: readonly (readonly LatLon[])[], shared: SharedUniforms, relief: Texture): RiverFlowDots {
  const tables: RiverSampleTable[] = [];
  const dots: { riverIdx: number; t: number; phase: number }[] = [];
  for (let i = 0; i < paths.length; i++) {
    const tbl = buildRiverSampleTable(ids[i] ?? `r${i}`, paths[i]!);
    tables.push(tbl);
    const n = riverFlowDotCount(tbl.lengthKm, 4, 14);
    for (let k = 0; k < n; k++) {
      dots.push({ riverIdx: i, t: (k + (i % 3) * 0.17) / n, phase: (i * 0.37 + k * 0.21) % 1 });
    }
  }

  const ll = new Float32Array(dots.length * 2);
  const alpha = new Float32Array(dots.length);
  const sizeAttr = new Float32Array(dots.length);
  const llAttr = new BufferAttribute(ll, 2);
  llAttr.setUsage(DynamicDrawUsage);
  const aAttr = new BufferAttribute(alpha, 1);
  aAttr.setUsage(DynamicDrawUsage);
  for (let i = 0; i < dots.length; i++) {
    sizeAttr[i] = 0.85 + 0.35 * ((i % 3) / 2);
  }
  const sync = (): void => {
    for (let i = 0; i < dots.length; i++) {
      const d = dots[i]!;
      const s = sampleRiverAt(tables[d.riverIdx]!, d.t);
      ll[i * 2] = s.lat;
      ll[i * 2 + 1] = s.lon;
      // Smoothly fade in at source and fade out at river mouth
      alpha[i] = Math.min(1, d.t * 8) * Math.min(1, (1 - d.t) * 6);
    }
    llAttr.needsUpdate = true;
    aAttr.needsUpdate = true;
  };
  sync();

  const geo = new BufferGeometry();
  // Dummy position attribute required for Three.js bounding/draw count
  geo.setAttribute('position', new BufferAttribute(new Float32Array(dots.length * 3), 3));
  geo.setAttribute('ll', llAttr);
  geo.setAttribute('aAlpha', aAttr);
  geo.setAttribute('aSize', new BufferAttribute(sizeAttr, 1));

  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { ...shared, uRelief: { value: relief }, uPx: { value: 1 } },
    vertexShader: `attribute vec2 ll; attribute float aAlpha, aSize; uniform float uMorph, uReliefExag, uDrain, uPx; uniform sampler2D uRelief; varying float vA;
      ${PROJECTION_GLSL}
      ${TERRAIN_HEIGHT_GLSL}
      void main(){
        vA = aAlpha;
        float h = overlayTerrainU(ll, uRelief, uReliefExag, uDrain) + 0.24;
        vec3 p = earthProject(ll, h, uMorph);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uPx * aSize * (280.0 / max(12.0, -mv.z)), 4.5, 13.0);
      }`,
    fragmentShader: `varying float vA;
      void main(){
        float r = length(gl_PointCoord - 0.5) * 2.0;
        if (r > 1.0) discard;
        float core = 1.0 - smoothstep(0.0, 0.42, r);
        float halo = (1.0 - smoothstep(0.28, 1.0, r)) * 0.72;
        vec3 col = mix(vec3(0.18, 0.82, 1.0), vec3(0.95, 1.0, 1.0), core);
        gl_FragColor = vec4(col, (core + halo) * vA);
        #include <colorspace_fragment>
      }`,
  });

  const points = new Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;

  return {
    points,
    update(dt: number, visible: boolean) {
      points.visible = visible;
      if (!visible) return;
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i]!;
        d.t = advanceFlowProgress(d.t, dt, tables[d.riverIdx]!.lengthKm, 460);
      }
      sync();
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
