/** Screen-space thick polylines on the morphing Earth, projected on the GPU. */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial, Vector2, type Texture } from 'three';
import type { LatLon, SharedUniforms } from '../types/earth';
import { KM_PER_UNIT, PROJECTION_GLSL, RELIEF_EXAGGERATION } from './projection';

/** Catmull-Rom densified path; fine for the short lon steps of rivers. */
export function smoothPath(p: readonly LatLon[], sub = 6): LatLon[] {
  const out: LatLon[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[i + 1]!, d = p[Math.min(p.length - 1, i + 2)]!;
    for (let k = 0; k < sub; k++) { const t = k / sub, t2 = t * t, t3 = t2 * t, f = (x: number, y: number, z: number, w: number): number => 0.5 * (2 * y + (z - x) * t + (2 * x - 5 * y + 4 * z - w) * t2 + (3 * y - x - 3 * z + w) * t3);
      out.push({ lat: f(a.lat, b.lat, c.lat, d.lat), lon: f(a.lon, b.lon, c.lon, d.lon) }); }
  }
  out.push(p[p.length - 1]!); return out;
}
export function createThickLines(paths: readonly (readonly LatLon[])[], shared: SharedUniforms, relief: Texture, color: number, px: number): Mesh<BufferGeometry, ShaderMaterial> {
  const a: number[] = [], b: number[] = [], s: number[] = [], idx: number[] = []; let n = 0;
  for (const p of paths) for (let i = 1; i < p.length; i++) {
    const u = p[i - 1]!, v = p[i]!, t0 = (i - 1) / (p.length - 1), t1 = i / (p.length - 1);
    for (const [end, side] of [[0, -1], [0, 1], [1, -1], [1, 1]] as const) { a.push(u.lat, u.lon); b.push(v.lat, v.lon); s.push(end, side, end ? t1 : t0); }
    idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); n += 4;
  }
  const g = new BufferGeometry(); g.setAttribute('llA', new BufferAttribute(new Float32Array(a), 2)); g.setAttribute('llB', new BufferAttribute(new Float32Array(b), 2)); g.setAttribute('seg', new BufferAttribute(new Float32Array(s), 3)); g.setIndex(idx);
  const m = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { ...shared, uRelief: { value: relief }, uRes: { value: new Vector2(1, 1) }, uPx: { value: px }, uColor: { value: new Color(color) }, uExag: { value: RELIEF_EXAGGERATION / 1000 / KM_PER_UNIT } },
    vertexShader: `attribute vec2 llA, llB; attribute vec3 seg; uniform float uMorph, uPx, uExag; uniform vec2 uRes; uniform sampler2D uRelief; varying vec2 vS; ${PROJECTION_GLSL}
      vec4 at(vec2 l){ float r=texture2D(uRelief, vec2((l.y+180.)/360.,(l.x+90.)/180.)).r; return projectionMatrix*modelViewMatrix*vec4(earthProject(l, r*r*8849.*uExag+.14, uMorph),1.); }
      void main(){ vec4 A=at(llA), B=at(llB); vec2 d=(B.xy/B.w-A.xy/A.w)*uRes; d=length(d)>1e-5?normalize(d):vec2(1.,0.); vec4 p=seg.x<.5?A:B;
        p.xy += (vec2(-d.y,d.x)*seg.y + d*(seg.x*2.-1.)*.5)*uPx*(.55+.45*seg.z)/uRes*p.w*2.; vS=vec2(seg.z,seg.y); gl_Position=p; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uTime; varying vec2 vS; void main(){ float f=.75+.25*sin(vS.x*60.-uTime*4.); gl_FragColor=vec4(uColor*(.8+.4*f), (1.-pow(abs(vS.y),4.))*.95); }` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; return mesh;
}
