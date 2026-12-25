/** Natural Earth borders + coastlines as one LineSegments, morphed on the GPU and draped cleanly on live terrain relief. */
import { BufferAttribute, BufferGeometry, LineSegments, ShaderMaterial, type Texture } from 'three';
import { mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { SharedUniforms } from '../types/earth';
import { PROJECTION_GLSL } from './projection';
import { TERRAIN_HEIGHT_GLSL } from './riverFlow';

export async function createBorders(shared: SharedUniforms, relief: Texture, mobile: boolean): Promise<LineSegments> {
  const topo = (await (await fetch(`/data/countries-${mobile ? '110' : '50'}m.json`)).json()) as Topology<{ countries: GeometryCollection }>;
  const g = mesh(topo, topo.objects.countries);
  const pts: number[] = [];
  for (const line of g.coordinates) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1]!, b = line[i]!;
      if (Math.abs(a[0]! - b[0]!) < 180) pts.push(a[1]!, a[0]!, b[1]!, b[0]!);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('ll', new BufferAttribute(new Float32Array(pts), 2));
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...shared, uRelief: { value: relief } },
    vertexShader: `attribute vec2 ll; uniform float uMorph, uReliefExag, uDrain; uniform sampler2D uRelief;
      ${PROJECTION_GLSL}
      ${TERRAIN_HEIGHT_GLSL}
      void main(){
        float h = overlayTerrainU(ll, uRelief, uReliefExag, uDrain) + 0.14;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(earthProject(ll, h, uMorph), 1.);
      }`,
    fragmentShader: `void main(){ gl_FragColor = vec4(.96, .98, 1., .52); }`,
  });
  const l = new LineSegments(geo, mat);
  l.frustumCulled = false;
  l.name = 'borders';
  l.renderOrder = 3;
  return l;
}
