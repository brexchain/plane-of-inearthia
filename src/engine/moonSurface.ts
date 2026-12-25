/** The Moon: textured, correctly lit body over its sub-lunar point (map) and in the observer's sky. Tap it for the eyepiece. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Line, LineBasicMaterial, Matrix4, Mesh, Object3D, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import type { EngineModule } from '../types/earth';
import { moonElongation } from './astronomy';
import { RAD, normalAt } from './projection';
import { bodyHeight } from './skyBodies';
const VS = 'varying vec3 vN; varying vec2 vU; void main(){ vN=mat3(modelMatrix)*normal; vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
export function createMoonSurface(): EngineModule {
  let map: Mesh<SphereGeometry, ShaderMaterial>, sky: Mesh<SphereGeometry, ShaderMaterial>, beam: Line, cel: Object3D | undefined; const g = new SphereGeometry(1, 48, 32), n = new Vector3(), x = new Vector3(), y = new Vector3(), z = new Vector3(), m = new Matrix4(), v = new Vector3(), s = new Vector3();
  /** Near side (texture centre, +X) towards Earth, lunar north ≈ celestial north */
  const face = (o: Object3D): void => { x.copy(n).negate(); y.set(0, 1, 0).addScaledVector(x, -x.y).normalize(); z.crossVectors(x, y); m.makeBasis(x, y, z); o.quaternion.setFromRotationMatrix(m); };
  return {
    id: 'moonSurface',
    init(ctx) {
      const mk = (k: string, add: boolean): ShaderMaterial => new ShaderMaterial({ transparent: add, depthWrite: !add, ...(add ? { blending: AdditiveBlending } : {}), uniforms: { uT: { value: ctx.textures.moon }, uL: { value: new Vector3(1, 0, 0) } }, vertexShader: VS, fragmentShader: `uniform sampler2D uT; uniform vec3 uL; varying vec3 vN; varying vec2 vU; void main(){ float l=smoothstep(-.03,.35,dot(normalize(vN),uL)); gl_FragColor=vec4(texture2D(uT,vU).rgb*${k},1.);\n#include <colorspace_fragment>\n}` });
      map = new Mesh(g, mk('(l*1.5+.10)', false)); map.scale.setScalar(2.4); ctx.world.add(map); cel = ctx.scene.getObjectByName('celestial'); sky = new Mesh(g, mk('(l*1.9+.012)', true)); sky.scale.setScalar(0.0115); sky.renderOrder = -27; sky.frustumCulled = false; cel?.add(sky);
      const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(6), 3)); beam = new Line(b, new LineBasicMaterial({ color: 0xbcd0ff, transparent: true, opacity: 0.35 })); beam.frustumCulled = false; ctx.world.add(beam);
    },
    update(_dt, ctx) {
      const p = ctx.moonPoint(), S = ctx.settings(), explore = ctx.mode() === 'explore', inside = !explore || S.viewMode === 'eye'; map.visible = beam.visible = !inside; sky.visible = inside && !(explore && S.eyeAltitudeM > 1e8);
      if (map.visible) {
        const h = bodyHeight(ctx.morph()) * 0.86; ctx.project(p.lat, p.lon, h, map.position); normalAt(p.lat, p.lon, ctx.morph(), n); face(map); // The map moon shows its true phase to the viewer (north up, waxing side right), whatever the schematic layout
        const el = moonElongation(ctx.timeMs()) * RAD; ctx.world.localToWorld(v.copy(map.position)); s.copy(ctx.camera.position).sub(v).normalize(); v.set(1, 0, 0).applyQuaternion(ctx.camera.quaternion); map.material.uniforms['uL']!.value.copy(s).multiplyScalar(-Math.cos(el)).addScaledVector(v, Math.sin(el)).normalize();
        const a = beam.geometry.getAttribute('position') as BufferAttribute; ctx.project(p.lat, p.lon, 0.2, v); a.setXYZ(0, v.x, v.y, v.z); a.setXYZ(1, map.position.x, map.position.y, map.position.z); a.needsUpdate = true;
      } else if (cel) { normalAt(p.lat, p.lon, 1, n); sky.position.copy(n); face(sky); sky.material.uniforms['uL']!.value.copy(ctx.uniforms.uSunDir.value).applyQuaternion(cel.quaternion); }
    },
    pick(ray, ctx) {
      const o = map.visible ? map : sky; if (!o.visible) return null; o.getWorldPosition(v); const r = map.visible ? 3.4 : (cel?.scale.x ?? 1) * 0.03; if (ray.ray.distanceToPoint(v) > r) return null;
      const p = ctx.moonPoint(); return { kind: 'moon', id: 'moon', label: 'Moon', lat: p.lat, lon: p.lon, distance: v.distanceTo(ray.ray.origin) };
    },
    dispose() { g.dispose(); map?.material.dispose(); sky?.material.dispose(); beam?.geometry.dispose(); },
  };
}
