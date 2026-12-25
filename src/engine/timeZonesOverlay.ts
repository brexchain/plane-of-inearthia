/** Political time zones (Natural Earth 10m, rasterised to public/textures/timezones.png: value = (UTC offset + 12)·8 + 20). */
import { BufferAttribute, BufferGeometry, FrontSide, Mesh, NearestFilter, NoColorSpace, ShaderMaterial, TextureLoader, type Texture } from 'three';
import type { EngineModule } from '../types/earth';
import { ZONE_CITIES, formatZone } from '../data/timeZones';
import { PROJECTION_GLSL } from './projection';
import { SkyLabels } from './skyLabels';
export function createTimeZonesOverlay(): EngineModule {
  let mesh: Mesh<BufferGeometry, ShaderMaterial> | null = null, tex: Texture | null = null, labels: SkyLabels, on = false, minute = -1;
  const place: EngineModule['onMorph'] = (_m, ctx) => { labels.items.forEach((l, i) => ctx.project(ZONE_CITIES[i]!.lat, ZONE_CITIES[i]!.lon, 1, l.pos)); };
  return {
    id: 'timeZones', init(ctx) { labels = new SkyLabels(ctx, true); },
    onSettings(s, ctx) {
      if (s.showTimeZones === on) return; on = s.showTimeZones;
      if (on && !mesh) {
        tex = new TextureLoader().load('/textures/timezones.png'); tex.colorSpace = NoColorSpace; tex.magFilter = tex.minFilter = NearestFilter; tex.generateMipmaps = false;
        const nx = 240, ny = 120, ll = new Float32Array((nx + 1) * (ny + 1) * 2), id: number[] = []; for (let y = 0, i = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { ll[i++] = 90 - (y / ny) * 180; ll[i++] = -180 + (x / nx) * 360; if (x < nx && y < ny) { const a = y * (nx + 1) + x, b = a + nx + 1; id.push(a, b, a + 1, b, b + 1, a + 1); } }
        const g = new BufferGeometry(); g.setAttribute('ll', new BufferAttribute(ll, 2)); g.setIndex(id);
        mesh = new Mesh(g, new ShaderMaterial({ transparent: true, side: FrontSide, depthTest: false, depthWrite: false, uniforms: { ...ctx.uniforms, uZ: { value: tex } }, vertexShader: `attribute vec2 ll; uniform float uMorph; varying vec2 vU; ${PROJECTION_GLSL} void main(){ vU=vec2((ll.y+180.)/360.,(ll.x+90.)/180.); gl_Position=projectionMatrix*modelViewMatrix*vec4(earthProject(ll,.15,uMorph),1.); }`,
          fragmentShader: `uniform sampler2D uZ; varying vec2 vU; vec3 hue(float h){ return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); } float z(vec2 u){ return floor(texture2D(uZ,u).r*255.+.5); }
            void main(){ float v=z(vU); if(v<19.) discard; float o=(v-20.)/8.-12.; vec2 e=fwidth(vU)*.9; if(e.x>.2) e.x=0.; float b=step(.5,abs(v-z(vU+vec2(e.x,0.)))+abs(v-z(vU+vec2(0.,e.y)))); float fr=abs(fract(o)); vec3 c=hue(mod(o*5.,24.)/24.)*.8+.12; gl_FragColor=vec4(mix(c,vec3(1.),b),mix(fr>.1&&fr<.9?.46:.30,.8,b)); }` }));
        mesh.frustumCulled = false; mesh.renderOrder = 2; ctx.world.add(mesh); for (const c of ZONE_CITIES) labels.add(c.city, '#ffffff');
      }
      if (mesh) mesh.visible = on; labels.showAll(on); minute = -1; if (on) place!(ctx.morph(), ctx); else labels.update('world');
    },
    onMorph(m, ctx) { if (on) place!(m, ctx); },
    update(_dt, ctx) { if (!on) return; const t = Math.floor(ctx.timeMs() / 60000); if (t !== minute) { minute = t; ZONE_CITIES.forEach((c, i) => { labels.items[i]!.el.textContent = `${c.city} ${formatZone(c.tz, t * 60000)}`; }); } labels.update('world'); },
    dispose() { labels?.dispose(); mesh?.geometry.dispose(); mesh?.material.dispose(); tex?.dispose(); },
  };
}
