/** 12-hour sun clock: a dial around the disk that turns with the sun. XII bright = local solar noon, XII dark = midnight; read it at your meridian. */
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import type { EngineContext, EngineModule } from '../types/earth';
import { terrainHeightUnits } from './flightRadarData';
import { DISK_R, GLOBE_R, RAD } from './projection';
const OUT = 114, IN = 101.5;
function dial(): CanvasTexture {
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, k = S / 2 / OUT, R = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']; g.translate(S / 2, S / 2);
  // angle: lon 0 at the bottom (+z), east counter-clockwise
  const P = (h: number, r: number): [number, number] => { const l = (h - 12) * 15 * RAD; return [Math.sin(l) * r * k, Math.cos(l) * r * k]; };
  for (let i = 0; i < 288; i++) { const h = i / 12, d = 0.5 + 0.5 * Math.cos((h - 12) * 15 * RAD); g.beginPath(); g.moveTo(...P(h, IN)); g.lineTo(...P(h, OUT)); g.lineTo(...P(h + 0.1, OUT)); g.lineTo(...P(h + 0.1, IN)); g.closePath(); g.fillStyle = `rgba(${20 + 215 * d ** 1.5},${28 + 150 * d ** 1.5},${60 + 10 * d},.86)`; g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 96; i++) { const h = i / 4, big = i % 4 === 0; g.beginPath(); g.moveTo(...P(h, IN)); g.lineTo(...P(h, IN + (big ? 3 : 1.4))); g.lineWidth = big ? 5 : 2; g.strokeStyle = '#fff'; g.stroke(); }
  for (let h = 0; h < 24; h++) { const [x, y] = P(h, 108.6); g.save(); g.translate(x, y); g.rotate(-(h - 12) * 15 * RAD); g.fillStyle = h > 6 && h < 18 ? '#2a1600' : '#e8eeff'; g.font = `700 ${h % 12 ? 58 : 78}px Georgia,serif`; g.fillText(R[h % 12]!, 0, 0); g.restore(); }
  for (const r of [IN, OUT - 0.4]) { g.beginPath(); g.arc(0, 0, r * k, 0, 7); g.lineWidth = 5; g.strokeStyle = '#ffdf9a'; g.stroke(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
export function createSolarClock(): EngineModule {
  const root = new Group(); let ring: Mesh<PlaneGeometry, MeshBasicMaterial> | null = null, sunHand: Line, npcHand: Line;
  const hand = (c: number): Line => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([0, 1.2, 0, 0, 1.2, OUT]), 3)); const l = new Line(g, new LineBasicMaterial({ color: c, transparent: true, opacity: 0.9 })); l.frustumCulled = false; l.renderOrder = 6; root.add(l); return l; };
  const fit = (m: number, ctx: EngineContext): void => {
    const s = ctx.settings();
    const maxReliefU = terrainHeightUnits(7000, s.drainWater, s.flightExag);
    const targetGlobeR = GLOBE_R + Math.max(8.5, maxReliefU + 2.5);
    root.scale.setScalar(1 + (targetGlobeR / DISK_R - 1) * m);
    root.position.y = (1 - m) * 0.7;
  };
  return {
    id: 'solarClock', init(ctx) { ctx.world.add(root); root.visible = false; },
    onSettings(s, ctx) { if (s.showSunClock && !ring) { ring = new Mesh(new PlaneGeometry(OUT * 2, OUT * 2), new MeshBasicMaterial({ map: dial(), transparent: true, side: DoubleSide, depthWrite: false })); ring.geometry.rotateX(-Math.PI / 2); ring.renderOrder = 5; root.add(ring); sunHand = hand(0xffc24d); npcHand = hand(0x5fd0ff); } root.visible = s.showSunClock; if (root.visible) fit(ctx.morph(), ctx); },
    onMorph(m, ctx) { if (root.visible) fit(m, ctx); },
    update(_dt, ctx) { if (!root.visible || !ring) return; fit(ctx.morph(), ctx); ring.rotation.y = sunHand.rotation.y = ctx.sunPoint().lon * RAD; npcHand.rotation.y = ctx.npc().lon * RAD; sunHand.visible = npcHand.visible = true; },
    dispose() { if (!ring) return; ring.material.map?.dispose(); ring.material.dispose(); ring.geometry.dispose(); for (const h of [sunHand, npcHand]) { h.geometry.dispose(); (h.material as LineBasicMaterial).dispose(); } },
  };
}
