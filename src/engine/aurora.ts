/** Auroral ovals (statistical position around the geomagnetic poles, not live activity). Fully GPU-projected. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import type { EngineModule, LatLon } from '../types/earth';
import { PROJECTION_GLSL, destination } from './projection';
/** IGRF-13 centred-dipole poles, epoch 2020–25 */
export const GEOMAGNETIC_NORTH: LatLon = { lat: 80.7, lon: -72.7 }; export const GEOMAGNETIC_SOUTH: LatLon = { lat: -80.7, lon: 107.3 };
export function createAurora(): EngineModule {
  let mesh: Mesh<BufferGeometry, ShaderMaterial> | null = null;
  return {
    id: 'aurora', init() {},
    onSettings(s, ctx) {
      if (s.showAurora && !mesh) {
        const ll: number[] = [], k: number[] = [], idx: number[] = [], N = 240;
        for (const [pole, sgn] of [[GEOMAGNETIC_NORTH, 1], [GEOMAGNETIC_SOUTH, -1]] as const) for (let c = 0; c < 4; c++) { const base = ll.length / 2; for (let i = 0; i <= N; i++) { const a = (i / N) * 360, p = destination(pole, a, (20.5 + c * 1.5 + sgn * 0) * 111.2); for (const h of [0, 1]) { ll.push(p.lat, p.lon); k.push(i / N, h, c); } if (i < N) { const b = base + i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } } }
        const g = new BufferGeometry(); g.setAttribute('ll', new BufferAttribute(new Float32Array(ll), 2)); g.setAttribute('k', new BufferAttribute(new Float32Array(k), 3)); g.setIndex(idx);
        mesh = new Mesh(g, new ShaderMaterial({ transparent: true, side: DoubleSide, depthWrite: false, blending: AdditiveBlending, uniforms: { ...ctx.uniforms },
          vertexShader: `attribute vec2 ll; attribute vec3 k; uniform float uMorph,uTime,uReliefExag; uniform vec3 uSunDir; varying vec3 vK; varying float vNight; ${PROJECTION_GLSL}
            void main(){ vK=k; float w=sin(k.x*75.4+uTime*.35+k.z*2.)*.7+sin(k.x*201.+uTime*.6)*.35; vec2 q=vec2(clamp(ll.x+w,-89.8,89.8),ll.y); float peakLift=clamp(uReliefExag*6200.,0.,16.); vNight=smoothstep(.18,-.2,dot(earthNormal(q,1.),uSunDir)); gl_Position=projectionMatrix*modelViewMatrix*vec4(earthProject(q,.8+peakLift+k.y*(4.4+sin(k.x*50.+uTime)*.9),uMorph),1.); }`,
          fragmentShader: `uniform float uTime; varying vec3 vK; varying float vNight; void main(){ float r=.5+.5*sin(vK.x*620.+sin(vK.x*90.+uTime*.8)*4.+uTime*1.6); float b=pow(1.-vK.y,1.3)*smoothstep(0.,.06,vK.y); vec3 c=mix(vec3(.1,1.,.48),vec3(.88,.20,.65),smoothstep(.35,.95,vK.y)); gl_FragColor=vec4(c*b*(.48+.52*r)*(.42+.58*vNight)*.88,1.); }` }));
        mesh.frustumCulled = false; mesh.renderOrder = 6; ctx.world.add(mesh);
      }
      if (mesh) mesh.visible = s.showAurora;
    },
    dispose() { mesh?.geometry.dispose(); mesh?.material.dispose(); },
  };
}
