/**
 * Sky seen from inside: atmosphere dome, sun disc, globe rim glow, plus the map-view sun above its sub-solar point.
 * 'celestial' = Earth-fixed directions (normalAt(lat, lon, 1) of a body's sub-point); child 'sidereal' = RA/Dec directions.
 * In eye/flight/race views the frame is rotated onto the local horizon so altitude/azimuth are the observed ones in both projections.
 */
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, Line, LineBasicMaterial, Matrix4, Mesh, MeshBasicMaterial, Quaternion, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, Vector3, type PerspectiveCamera } from 'three';
import type { EngineContext, EngineModule, LatLon } from '../types/earth';
import { gmst } from './astronomy';
import { GLOBE_R, RAD, normalAt, tangentAt } from './projection';

/** Schematic heights of the map-view sun and moon (not to scale). */
export const bodyHeight = (morph: number): number => 26 + morph * 34;
export function glowTexture(stops: [number, string][]): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [o, s] of stops) r.addColorStop(o, s); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new CanvasTexture(c);
}
export interface SkyBodies extends EngineModule { place(camera: PerspectiveCamera, anchor: LatLon, local: boolean, density: number, dip: number): void; readonly haze: Color }
export function createSkyBodies(): SkyBodies {
  const celestial = new Group(); celestial.name = 'celestial'; const sidereal = new Group(); sidereal.name = 'sidereal'; celestial.add(sidereal);
  const haze = new Color(), n = new Vector3(), e = new Vector3(), u = new Vector3(), m1 = new Matrix4(), m2 = new Matrix4(), q = new Quaternion(), sunW = new Vector3(), v = new Vector3();
  let dome: Mesh<SphereGeometry, ShaderMaterial>, disc: Sprite, rim: Mesh<SphereGeometry, ShaderMaterial>, sun: Mesh, sunGlow: Sprite, beam: Line, track: Line, c: EngineContext, trackDec = 999;
  const D = { uUp: { value: new Vector3(0, 1, 0) }, uSun: { value: new Vector3() }, uDen: { value: 0 }, uDip: { value: 0 } };
  return {
    id: 'skyBodies', haze,
    init(ctx) {
      c = ctx; ctx.scene.add(celestial);
      dome = new Mesh(new SphereGeometry(1, 48, 32), new ShaderMaterial({ side: BackSide, transparent: true, depthWrite: false, uniforms: D,
        vertexShader: 'varying vec3 vD; void main(){ vD=mat3(modelMatrix)*position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*vD*50.,1.); gl_Position=vec4(p.xy,p.w*.99999,p.w); /* drawn after opaque objects, only where nothing is */ }',
        fragmentShader: `varying vec3 vD; uniform vec3 uUp,uSun; uniform float uDen,uDip;
          void main(){ vec3 d=normalize(vD); float h=dot(d,uUp)+uDip, s=dot(uSun,uUp), hh=max(h,0.);
            float dayF=smoothstep(-.14,.14,s), tw=exp(-pow((s+.03)/.12,2.)); float m=dot(d,uSun);
            vec3 sky=mix(vec3(.50,.68,.90),vec3(.08,.24,.62),pow(hh,.62))*dayF; float az=.5+.5*dot(normalize(d-uUp*h+1e-4),normalize(uSun-uUp*s+1e-4));
            sky+=tw*(vec3(1.,.38,.10)*exp(-hh*7.)*pow(az,3.)*.95+vec3(.45,.20,.42)*exp(-hh*3.)*.35+vec3(.05,.09,.22)*.5);
            sky+=vec3(1.,.85,.6)*pow(max(m,0.),220.)*.5*dayF+vec3(1.,.8,.55)*pow(max(m,0.),12.)*.14*dayF; sky+=vec3(.006,.010,.024);
            // thin blue limb once the observer is above the atmosphere
            float thin=1.-uDen; float limb=exp(-abs(h)*mix(4.,26.,thin)); sky=mix(sky,vec3(.35,.62,1.)*dayF+sky*.3,limb*thin); float a=clamp(uDen*(.10+dayF*.95+tw*.7)+limb*thin*.85*dayF,0.,1.);
            gl_FragColor=vec4(sky,a);
            #include <colorspace_fragment>
          }` }));
      dome.renderOrder = -30; dome.frustumCulled = false; ctx.scene.add(dome);
      const gt = glowTexture([[0, 'rgba(255,255,245,1)'], [0.16, 'rgba(255,250,225,1)'], [0.2, 'rgba(255,225,150,.55)'], [0.5, 'rgba(255,190,90,.14)'], [1, 'rgba(255,170,60,0)']]);
      const sm = new SpriteMaterial({ map: gt, blending: AdditiveBlending, depthWrite: false, transparent: true });
      disc = new Sprite(sm); disc.scale.setScalar(0.105); disc.renderOrder = -28; celestial.add(disc);
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(121 * 3), 3));
      track = new Line(g, new LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.75, depthWrite: false })); track.renderOrder = -29; track.frustumCulled = false; celestial.add(track);
      sun = new Mesh(new SphereGeometry(2.6, 32, 24), new MeshBasicMaterial({ color: 0xffe9a8 })); ctx.world.add(sun);
      sunGlow = new Sprite(new SpriteMaterial({ map: gt, blending: AdditiveBlending, depthWrite: false, transparent: true })); sunGlow.scale.setScalar(26); ctx.world.add(sunGlow);
      const bg = new BufferGeometry(); bg.setAttribute('position', new BufferAttribute(new Float32Array(6), 3));
      beam = new Line(bg, new LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.45 })); beam.frustumCulled = false; ctx.world.add(beam);
      rim = new Mesh(new SphereGeometry(GLOBE_R * 1.045, 64, 48), new ShaderMaterial({ side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uA: { value: 0 } },
        vertexShader: 'varying vec3 vN,vP; void main(){ vN=normalize(mat3(modelMatrix)*normal); vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
        fragmentShader: 'varying vec3 vN,vP; uniform float uA; void main(){ float f=abs(dot(vN,normalize(cameraPosition-vP))); gl_FragColor=vec4(vec3(.30,.60,1.)*pow(smoothstep(0.,.42,f),1.6)*uA,1.); }' }));
      ctx.world.add(rim);
    },
    place(camera, anchor, local, density, dip) {
      const morph = c.morph(), s = c.sunPoint();
      celestial.position.copy(camera.position); celestial.scale.setScalar(camera.far * 0.7); sidereal.rotation.y = -gmst(c.timeMs()) * RAD;
      if (local) {
        tangentAt(anchor.lat, anchor.lon, 1, n, e); normalAt(anchor.lat, anchor.lon, 1, u); m2.makeBasis(e, u, v.copy(n).negate()).invert();
        tangentAt(anchor.lat, anchor.lon, morph, n, e); normalAt(anchor.lat, anchor.lon, morph, u); m1.makeBasis(e, u, v.copy(n).negate()).multiply(m2);
        celestial.quaternion.setFromRotationMatrix(m1).premultiply(q.copy(c.world.quaternion)); D.uUp.value.copy(u).applyQuaternion(c.world.quaternion);
      } else celestial.quaternion.identity();
      normalAt(s.lat, s.lon, 1, disc.position); disc.visible = local; sunW.copy(disc.position).applyQuaternion(celestial.quaternion); D.uSun.value.copy(sunW);
      dome.visible = local; dome.position.copy(camera.position); D.uDen.value = density; D.uDip.value = dip;
      const h = sunW.dot(D.uUp.value), df = Math.min(1, Math.max(0, (h + 0.12) / 0.26)), tw = Math.exp(-(((h + 0.03) / 0.12) ** 2)); haze.setRGB(0.015 + 0.42 * df + 0.2 * tw, 0.02 + 0.58 * df + 0.08 * tw, 0.04 + 0.78 * df + 0.06 * tw);
      celestial.userData['starFade'] = local ? 1 - Math.min(1, density * 3 * (df * 1.15 + tw * 0.15)) : 0.85;
      track.visible = local && c.settings().dome !== 'off';
      if (track.visible && Math.abs(trackDec - s.lat) > 0.02) { trackDec = s.lat; const a = track.geometry.getAttribute('position') as BufferAttribute; for (let i = 0; i <= 120; i++) { normalAt(s.lat, i * 3, 1, v); a.setXYZ(i, v.x, v.y, v.z); } a.needsUpdate = true; }
      const far = c.settings().viewMode === 'eye' && c.settings().eyeAltitudeM > 1e8;
      sun.visible = sunGlow.visible = beam.visible = !local && !far && c.mode() === 'explore' && c.settings().analemma.slice(0, 3) !== 'sun'; rim.visible = morph > 0.6 && !local;
      if (sun.visible) {
        const H = bodyHeight(morph); sun.scale.setScalar(1 - morph * 0.45); sunGlow.scale.setScalar(26 - morph * 10); c.project(s.lat, s.lon, H, sun.position); sunGlow.position.copy(sun.position);
        const a = beam.geometry.getAttribute('position') as BufferAttribute; c.project(s.lat, s.lon, 0.2, v); a.setXYZ(0, v.x, v.y, v.z); a.setXYZ(1, sun.position.x, sun.position.y, sun.position.z); a.needsUpdate = true;
      }
      if (rim.visible) rim.material.uniforms['uA']!.value = (morph - 0.6) * 2.5 * 0.9;
    },
    dispose() { for (const o of [dome, rim, sun, track, beam]) { o.geometry.dispose(); (o.material as ShaderMaterial).dispose(); } (disc.material as SpriteMaterial).map?.dispose(); },
  };
}
