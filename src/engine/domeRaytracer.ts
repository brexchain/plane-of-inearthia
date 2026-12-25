/**
 * Dome model: sun rays inside a double ellipsoidal dome are reflected once and traced to the plane; where they bunch up is the
 * "second sun" caustic. A geometric what-if, clearly labelled. The sky itself (skyBodies) always shows the observed sun directions.
 */
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Group, LineBasicMaterial, LineSegments, Mesh, Points, PointsMaterial, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import type { EngineModule, EngineContext, DomePreset } from '../types/earth';
import { altAz } from './astronomy';
import { DISK_R } from './projection';
import { SkyLabels, type SkyLabel } from './skyLabels';
const A = 104, B = 52, A2 = 116, B2 = 62, NP = 6000, NR = 56, SUN_H = 26;
const TITLE: Record<Exclude<DomePreset, 'off'>, string> = { observer: 'Observer sky', rothera: 'Rothera Station · 67.57° S', unionGlacier: 'Union Glacier · 79.77° S', puntaArenas: 'Punta Arenas · 53.16° S' };
export function createDomeRaytracer(): EngineModule {
  const root = new Group(), o = new Vector3(), d = new Vector3(), p = new Vector3(), n = new Vector3(), grid = new Uint16Array(64 * 64); let built = false, pts: Points, rays: LineSegments, labels: SkyLabels, second: SkyLabel, card: HTMLDivElement, body: HTMLParagraphElement, preset: DomePreset = 'off', lastLat = 999, lastLon = 999, tick = 0;
  /** From o along d to the inner dome; p = hit, d = reflected direction. Returns distance to the plane after the bounce, or -1. */
  const bounce = (): number => {
    const ia = 1 / (A * A), ib = 1 / (B * B), a = (d.x * d.x + d.z * d.z) * ia + d.y * d.y * ib, b = (o.x * d.x + o.z * d.z) * ia + o.y * d.y * ib, c = (o.x * o.x + o.z * o.z) * ia + o.y * o.y * ib - 1, t = (-b + Math.sqrt(Math.max(0, b * b - a * c))) / a;
    p.copy(o).addScaledVector(d, t); if (p.y <= 0) return -1; n.set(p.x * ia, p.y * ib, p.z * ia).normalize(); d.addScaledVector(n, -2 * d.dot(n)); return d.y < -1e-3 ? -p.y / d.y : -1;
  };
  const trace = (ctx: EngineContext): void => {
    const s = ctx.sunPoint(); ctx.project(s.lat, s.lon, SUN_H, o); const a = pts.geometry.getAttribute('position') as BufferAttribute, r = rays.geometry.getAttribute('position') as BufferAttribute; grid.fill(0); let k = 0, best = 0, bi = 0;
    for (let i = 0; i < NP; i++) { const y = 1 - (i + 0.5) / NP * 1.2, h = Math.sqrt(Math.max(0, 1 - y * y)), f = i * 2.399963; d.set(Math.cos(f) * h, y, Math.sin(f) * h); const t = bounce(); if (t < 0) continue; const x = p.x + d.x * t, z = p.z + d.z * t; if (Math.hypot(x, z) > DISK_R) continue; a.setXYZ(k++, x, 0.7, z); const c = Math.floor((x / DISK_R + 1) * 31.99) + 64 * Math.floor((z / DISK_R + 1) * 31.99); const v = ++grid[c]!; if (v > best) { best = v; bi = c; } }
    pts.geometry.setDrawRange(0, k); a.needsUpdate = true; let q = 0;
    for (let i = 0; i < NR; i++) { const f = (i / NR) * Math.PI * 2, e = 0.35 + (i % 4) * 0.18; d.set(Math.cos(f) * Math.cos(e), Math.sin(e), Math.sin(f) * Math.cos(e)); const t = bounce(); r.setXYZ(q++, o.x, o.y, o.z); r.setXYZ(q++, p.x, p.y, p.z); r.setXYZ(q++, p.x, p.y, p.z); if (t > 0 && Math.hypot(p.x + d.x * t, p.z + d.z * t) < A) r.setXYZ(q++, p.x + d.x * t, 0.5, p.z + d.z * t); else r.setXYZ(q++, p.x, p.y, p.z); }
    r.needsUpdate = true; second.pos.set(((bi % 64) + 0.5) / 32 * DISK_R - DISK_R, 3, (Math.floor(bi / 64) + 0.5) / 32 * DISK_R - DISK_R);
  };
  const build = (ctx: EngineContext): void => {
    built = true; const mk = (a: number, b: number, c: string, k: number): void => { const m = new Mesh(new SphereGeometry(1, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2), new ShaderMaterial({ side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: 'varying vec3 vN,vP; varying vec2 vU; void main(){ vU=uv; vN=normalize(mat3(modelMatrix)*normal); vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }', fragmentShader: `varying vec3 vN,vP; varying vec2 vU; void main(){ float f=1.-abs(dot(normalize(vN),normalize(cameraPosition-vP))); vec2 g=abs(fract(vU*vec2(24.,12.)-.5)-.5)/fwidth(vU*vec2(24.,12.)); float l=1.-min(min(g.x,g.y),1.); gl_FragColor=vec4(${c}*(pow(f,2.5)*.55+l*.10+.025)*${k.toFixed(2)},1.); }` })); m.scale.set(a, b, a); m.renderOrder = 7; root.add(m); };
    mk(A, B, 'vec3(.45,.75,1.)', 1); mk(A2, B2, 'vec3(.7,.55,1.)', 0.7);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(NP * 3), 3)); pts = new Points(g, new PointsMaterial({ color: 0xffb347, size: 1.1, transparent: true, opacity: 0.65, blending: AdditiveBlending, depthWrite: false })); pts.frustumCulled = false; pts.renderOrder = 6;
    const h = new BufferGeometry(); h.setAttribute('position', new BufferAttribute(new Float32Array(NR * 12), 3)); rays = new LineSegments(h, new LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.3, blending: AdditiveBlending, depthWrite: false })); rays.frustumCulled = false; rays.renderOrder = 6; root.add(pts, rays); ctx.world.add(root); second = labels.add('◎ second-sun caustic (dome model)', '#ffcf87');
    card = document.createElement('div'); card.dataset['testid'] = 'dome-card'; card.style.cssText = 'position:absolute;left:8px;bottom:112px;width:min(264px,64vw);padding:9px 11px;border-radius:12px;background:rgba(2,6,23,.82);border:1px solid rgba(255,255,255,.12);color:#dbe6fb;font:12px/1.4 ui-sans-serif,system-ui,sans-serif;pointer-events:auto'; const h3 = document.createElement('strong'); h3.style.cssText = 'display:block;color:#ffd98a;padding-right:30px'; const x = document.createElement('button'); x.textContent = '×'; x.setAttribute('aria-label', 'Close dome note'); x.style.cssText = 'position:absolute;right:4px;top:3px;width:32px;height:32px;color:#f87171;font-size:20px;cursor:pointer'; x.onclick = () => { card.style.display = 'none'; }; body = document.createElement('p'); body.style.margin = '3px 0 0'; card.append(h3, x, body); ctx.labels.append(card);
  };
  return {
    id: 'domeRaytracer', init(ctx) { labels = new SkyLabels(ctx); },
    onSettings(s, ctx) { if (s.dome === preset) return; preset = s.dome; if (preset === 'off') { root.visible = false; if (built) { card.style.display = 'none'; second.visible = false; labels.update('world'); } return; } if (!built) build(ctx); card.style.display = 'block'; card.firstChild!.textContent = TITLE[preset]; lastLat = 999; tick = 0; },
    update(_dt, ctx) {
      if (preset === 'off') return; root.visible = second.visible = ctx.morph() < 0.02 && ctx.settings().viewMode === 'map'; const s = ctx.sunPoint();
      if (root.visible && (Math.abs(s.lat - lastLat) > 0.4 || Math.abs(s.lon - lastLon) > 0.7)) { lastLat = s.lat; lastLon = s.lon; trace(ctx); } labels.update('world');
      if (tick++ % 20) return; const q = ctx.npc(), a = altAz(q, s), noon = 90 - Math.abs(q.lat - s.lat), mid = Math.abs(q.lat + s.lat) - 90, south = q.lat < s.lat;
      body.textContent = `Sun now: elevation ${a.altitude.toFixed(1)}°, azimuth ${a.azimuth.toFixed(0)}°. Today ${noon.toFixed(1)}° at solar noon, ${mid.toFixed(1)}° at midnight: ${mid > -0.83 ? 'midnight sun, it circles the whole horizon' : noon < -0.83 ? 'polar night' : 'it rises and sets'}, moving ${south ? 'right to left through north' : 'left to right through south'}. These are the observed directions (24 h sun was filmed at Union Glacier in Dec 2024). ${ctx.settings().viewMode === 'map' ? 'The domes, rays and second sun are an illustrative model and do not predict them.' : 'The amber line is the sun’s path today.'}`;
    },
    dispose() { labels?.dispose(); card?.remove(); root.traverse((x) => { if (x instanceof Mesh || x instanceof Points || x instanceof LineSegments) { x.geometry.dispose(); (x.material as ShaderMaterial).dispose(); } }); },
  };
}
