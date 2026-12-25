/** Star field (always) + constellation figures (toggle). Positions J2000 from public/data/sky.json (d3-celestial, BSD-3). */
import { BufferAttribute, BufferGeometry, AdditiveBlending, LineBasicMaterial, LineSegments, Object3D, Points, ShaderMaterial, Vector3 } from 'three';
import type { EngineContext, EngineModule } from '../types/earth';
import { normalAt } from './projection';
import { SkyLabels } from './skyLabels';
interface SkyData { stars: [number, number, number, number][]; constellations: { id: string; name: string; en: string; rank: number; at: [number, number]; lines: [number, number][][] }[] }
/** True when the Earth (disk or globe) covers this sky direction in the map view. */
export function behindEarth(ctx: EngineContext, dir: Vector3): boolean {
  const o = ctx.camera.position; if (ctx.morph() < 0.5) { if (Math.abs(dir.y) < 1e-4) return false; const t = -o.y / dir.y; return t > 0 && Math.hypot(o.x + dir.x * t, o.z + dir.z * t) < 104; }
  const b = o.dot(dir); return b < 0 && o.lengthSq() - b * b < 34 * 34;
}
export function createConstellations(): EngineModule {
  let stars: Points | null = null, lines: LineSegments | null = null, labels: SkyLabels, sid: Object3D | undefined, cel: Object3D | undefined, on = false, dead = false; const dirs: Vector3[] = [], d = new Vector3();
  const mat = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uFade: { value: 1 }, uPx: { value: 1 } },
    vertexShader: 'attribute vec2 mb; uniform float uFade,uPx; varying vec3 vC; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); float b=pow(10.,-.4*(mb.x-1.2)); gl_PointSize=uPx*clamp(1.4+2.6*pow(b,.38),1.4,7.); vC=mix(vec3(.68,.80,1.),mb.y>.6?vec3(1.,.72,.45):vec3(1.),smoothstep(-.1,mb.y>.6?1.6:.5,mb.y))*clamp(.22+pow(b,.45),.2,1.5)*uFade; }',
    fragmentShader: 'varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vC*(1.-smoothstep(.15,1.,r)),1.); }' });
  const lm = new LineBasicMaterial({ color: 0x7fb2ff, transparent: true, opacity: 0.5, depthWrite: false });
  return {
    id: 'constellations',
    init(ctx) {
      labels = new SkyLabels(ctx); cel = ctx.scene.getObjectByName('celestial'); sid = ctx.scene.getObjectByName('sidereal'); mat.uniforms['uPx']!.value = ctx.renderer.getPixelRatio();
      void fetch('/data/sky.json').then((r) => r.json() as Promise<SkyData>).then((j) => {
        if (dead) return; const v = new Vector3(), p = new Float32Array(j.stars.length * 3), mb = new Float32Array(j.stars.length * 2); j.stars.forEach((s, i) => { normalAt(s[1], s[0], 1, v).toArray(p, i * 3); mb[i * 2] = s[2]; mb[i * 2 + 1] = s[3]; });
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('mb', new BufferAttribute(mb, 2)); stars = new Points(g, mat); stars.frustumCulled = false; stars.renderOrder = -40; sid?.add(stars);
        const q: number[] = []; for (const c of j.constellations) { for (const l of c.lines) for (let i = 1; i < l.length; i++) { normalAt(l[i - 1]![1], l[i - 1]![0], 1, v); q.push(v.x, v.y, v.z); normalAt(l[i]![1], l[i]![0], 1, v); q.push(v.x, v.y, v.z); } if (c.rank <= 2) { labels.add(c.name, '#a9c8ff'); dirs.push(normalAt(c.at[1], c.at[0], 1, new Vector3())); } }
        const lg = new BufferGeometry(); lg.setAttribute('position', new BufferAttribute(new Float32Array(q), 3)); lines = new LineSegments(lg, lm); lines.frustumCulled = false; lines.renderOrder = -39; lines.visible = on; sid?.add(lines);
      }).catch(() => undefined);
    },
    onSettings(s) { on = s.showConstellations; if (lines) lines.visible = on; if (!on && labels) { labels.showAll(false); labels.update('scene'); } },
    update(_dt, ctx) {
      const f = (cel?.userData['starFade'] as number | undefined) ?? 1; mat.uniforms['uFade']!.value = f; lm.opacity = 0.36 + 0.54 * f; if (!on || !sid || !cel) return; sid.updateWorldMatrix(true, false); const map = ctx.settings().viewMode === 'map' && ctx.mode() === 'explore';
      for (let i = 0; i < dirs.length; i++) { d.copy(dirs[i]!).transformDirection(sid.matrixWorld); const it = labels.items[i]!; it.visible = map ? !behindEarth(ctx, d) : d.dot(ctx.camera.up) > -0.02; it.pos.copy(d).multiplyScalar(cel.scale.x).add(cel.position); } labels.update('scene');
    },
    dispose() { dead = true; labels?.dispose(); stars?.geometry.dispose(); lines?.geometry.dispose(); mat.dispose(); lm.dispose(); },
  };
}
