/** Eight stylised historical maps, painted on equirectangular canvases and draped over the morphing Earth. */
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Mesh, ShaderMaterial, SRGBColorSpace } from 'three';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { HISTORICAL_MAP_INFO, RECONSTRUCTION_NOTE } from '../data/historicalMapInfo';
import type { EngineContext, EngineModule, HistoricalMapId } from '../types/earth';
import { PROJECTION_GLSL, RAD } from './projection';
import { TERRAIN_HEIGHT_GLSL } from './riverFlow';

type Pt = readonly [number, number]; type Ring = Pt[]; type Shape = Ring[];
const W = 2048, H = 1024;
const X = (lon: number): number => ((lon + 180) / 360) * W, Y = (lat: number): number => ((90 - lat) / 180) * H;
const noise = (x: number, y: number): number => Math.sin(x * 0.21 + y * 0.13) * 0.5 + Math.sin(x * 0.47 - y * 0.39 + 1.7) * 0.3 + Math.sin(x * 1.1 + y * 0.9 + 4) * 0.2;
/** Deterministic pseudo-random, so a map always looks the same */
const rng = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

interface Style { seed: number; paper: string; land: string; edge: string; edgeW: number; sea?: string; warp?: (lon: number, lat: number) => Pt; clip?: Ring[]; before?: (p: Painter) => void; after?: (p: Painter) => void }

class Painter {
  readonly g: CanvasRenderingContext2D; readonly rand: () => number;
  constructor(g: CanvasRenderingContext2D, seed: number) { this.g = g; this.rand = rng(seed); }
  trace(r: readonly Pt[], close = true): void { r.forEach(([lo, la], i) => { if (i) this.g.lineTo(X(lo), Y(la)); else this.g.moveTo(X(lo), Y(la)); }); if (close) this.g.closePath(); }
  fill(r: readonly Pt[], c: string): void { this.g.beginPath(); this.trace(r); this.g.fillStyle = c; this.g.fill(); }
  stroke(r: readonly Pt[], c: string, w: number, close = false): void { this.g.beginPath(); this.trace(r, close); this.g.strokeStyle = c; this.g.lineWidth = w; this.g.stroke(); }
  /** Squeezed east–west so that it reads naturally on the disk, where southern parallels are stretched. */
  text(s: string, lon: number, lat: number, size: number, c: string, o: { font?: string; space?: number; flip?: boolean } = {}): void {
    const g = this.g; g.save(); g.translate(X(lon), Y(lat)); if (o.flip) g.rotate(Math.PI); g.scale(1 / Math.max(0.7, (90 - lat) * RAD), 1);
    g.font = o.font ? o.font.replace('$', `${size}px`) : `italic ${size}px Georgia, serif`; g.letterSpacing = `${o.space ?? 0}px`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, 0, 0); g.restore();
  }
  waves(c: string, box: readonly [number, number, number, number], step: number): void {
    const g = this.g; g.strokeStyle = c; g.lineWidth = 1.2; g.beginPath();
    for (let la = box[2]; la < box[3]; la += step) for (let lo = box[0]; lo < box[1]; lo += 2) { const y = Y(la) + Math.sin(lo * 1.6 + la) * 3; if (lo === box[0]) g.moveTo(X(lo), y); else g.lineTo(X(lo), y); }
    g.stroke();
  }
  rose(lon: number, lat: number, r: number, colors: readonly string[], lines: string | null, len = 900): void {
    const g = this.g, x = X(lon), y = Y(lat); g.save(); g.translate(x, y);
    if (lines) { g.strokeStyle = lines; g.lineWidth = 0.9; g.beginPath(); for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; g.moveTo(0, 0); g.lineTo(Math.cos(a) * len, Math.sin(a) * len); } g.stroke(); }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, R = i % 4 === 0 ? r : i % 2 === 0 ? r * 0.75 : r * 0.5; g.fillStyle = colors[i % colors.length]!; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - 0.16) * R * 0.4, Math.sin(a - 0.16) * R * 0.4); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); g.lineTo(Math.cos(a + 0.16) * R * 0.4, Math.sin(a + 0.16) * R * 0.4); g.fill(); }
    g.restore();
  }
  mountains(pts: readonly Pt[], c: string, dark: string, size: number): void {
    const g = this.g; for (const [lo, la] of pts) for (let k = -1; k < 2; k++) { const x = X(lo) + k * size * 0.8, y = Y(la) + (this.rand() - 0.5) * size * 0.5; g.fillStyle = c; g.strokeStyle = dark; g.lineWidth = 1; g.beginPath(); g.moveTo(x - size * 0.6, y); g.quadraticCurveTo(x, y - size * 1.7, x + size * 0.6, y); g.fill(); g.stroke(); }
  }
  castle(lo: number, la: number, s: number, c: string): void { const g = this.g, x = X(lo), y = Y(la); g.fillStyle = c; g.fillRect(x - s, y - s, s * 2, s); g.fillRect(x - s, y - s * 1.8, s * 0.5, s); g.fillRect(x + s * 0.5, y - s * 1.8, s * 0.5, s); g.fillRect(x - s * 0.25, y - s * 2.3, s * 0.5, s * 1.4); }
  tent(lo: number, la: number, s: number, c: string): void { const g = this.g, x = X(lo), y = Y(la); g.fillStyle = c; g.strokeStyle = '#4a2c12'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * 0.8, y - s * 0.7); g.lineTo(x, y - s * 1.7); g.lineTo(x + s * 0.8, y - s * 0.7); g.lineTo(x + s, y); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x, y - s * 1.7); g.lineTo(x, y); g.stroke(); }
  graticule(c: string, step: number, box: readonly [number, number, number, number]): void { const g = this.g; g.strokeStyle = c; g.lineWidth = 0.9; g.beginPath(); for (let lo = box[0]; lo <= box[1]; lo += step) { g.moveTo(X(lo), Y(box[2])); g.lineTo(X(lo), Y(box[3])); } for (let la = box[2]; la <= box[3]; la += step) { g.moveTo(X(box[0]), Y(la)); g.lineTo(X(box[1]), Y(la)); } g.stroke(); }
}
const ellipse = (lon: number, lat: number, rx: number, ry: number, rough = 0): Ring => Array.from({ length: 121 }, (_, i): Pt => { const a = (i / 120) * Math.PI * 2, r = 1 + rough * noise(Math.cos(a) * 20, Math.sin(a) * 20); return [lon + Math.cos(a) * rx * r, lat + Math.sin(a) * ry * r]; });
const rect = (a: number, b: number, c: number, d: number, rough = 0): Ring => { const r: Pt[] = []; const j = (x: number, y: number): number => rough * noise(x * 3, y * 3); for (let x = a; x < b; x += 2) r.push([x, c + j(x, c)]); for (let y = c; y < d; y += 2) r.push([b + j(b, y), y]); for (let x = b; x > a; x -= 2) r.push([x, d + j(x, d)]); for (let y = d; y > c; y -= 2) r.push([a + j(a, y), y]); return r; };
/** Supposed southern continent: coast latitude by longitude */
const southland = (coast: (lon: number) => number): Ring => { const r: Pt[] = []; for (let lo = -180; lo <= 180; lo += 2) r.push([lo, coast(lo)]); r.push([180, -90], [-180, -90]); return r; };
const bump = (lo: number, at: number, w: number, h: number): number => h * Math.exp(-(((lo - at) / w) ** 2));
const magellanica = (lo: number): number => -62 + noise(lo, 3) * 4 + bump(lo, -68, 14, 8.5) + bump(lo, 125, 26, 38) + bump(lo, -150, 26, 22) + bump(lo, 30, 20, 9);
const OLD_WORLD_PEAKS: Pt[] = [[-4, 32], [4, 34], [8, 46], [13, 47], [44, 42], [52, 36], [70, 35], [78, 32], [86, 29], [95, 30], [60, 58], [38, 9], [100, 45]];
const oldWorld = ellipse(58, 22, 88, 58);

const STYLES: Record<HistoricalMapId, Style> = {
  gleason1892: { seed: 3, paper: '#efe4c4', land: '', edge: '#5b4630', edgeW: 1.2, before: (p) => { p.graticule('rgba(150,60,50,.55)', 15, [-180, 180, -90, 90]); },
    after: (p) => { p.fill(southland(() => -84), 'rgba(250,250,246,.9)'); for (let i = 0; i < 24; i++) p.text(`${(i + 11) % 12 + 1} ${i < 12 ? 'A.M.' : 'P.M.'}`, -180 + i * 15 + 7.5, -86.5, 19, '#7a1f16', { font: 'bold $ Georgia, serif' });
      p.stroke([[-180, 23.4], [180, 23.4]], '#b3261e', 2); p.stroke([[-180, -23.4], [180, -23.4]], '#b3261e', 2); p.stroke([[-180, 0], [180, 0]], '#b3261e', 3); p.text('PACIFIC OCEAN', -140, -18, 26, '#5b4630', { space: 4 }); p.text('ATLANTIC OCEAN', -28, 12, 20, '#5b4630', { space: 2 }); p.text('INDIAN OCEAN', 78, -20, 24, '#5b4630', { space: 3 }); p.text('SOUTHERN ICE', 40, -78, 24, '#5b4630', { space: 6 }); } },
  mercator1569: { seed: 11, paper: '#b79a63', land: '#f0e2b8', edge: '#4b2f14', edgeW: 2, warp: (lo, la) => [lo + noise(la * 2, lo) * 2.2 + (lo < -95 && la > 20 ? (lo + 95) * 0.28 : 0), la + noise(lo * 2, la) * 1.4],
    before: (p) => { for (const [lo, la] of [[-30, 15], [-120, -10], [80, -10], [-30, -35], [150, 20]] as const) p.rose(lo, la, 34, ['#7c2d12', '#e9d9ac'], 'rgba(75,47,20,.4)'); },
    after: (p) => { const s = southland(magellanica); p.fill(s, '#e6d3a0'); p.stroke(s.slice(0, -2), '#4b2f14', 2.5); for (const lo of [0, 90, 180, -90]) { const isl = ellipse(lo === 180 ? 160 : lo, 80, 36, 4.6, 0.25); p.fill(isl, '#e6d3a0'); p.stroke(isl, '#4b2f14', 1.8, true); }
      p.text('TERRA AUSTRALIS', 20, -70, 40, '#4b2f14', { space: 8 }); p.text('MARE PACIFICUM', -135, 6, 26, '#4b2f14', { space: 3 }); p.text('AMERICA', -58, -8, 26, '#4b2f14', { space: 4 }); p.text('AFRICA', 20, 8, 28, '#4b2f14', { space: 5 }); p.text('EUROPA', 18, 52, 20, '#4b2f14', { space: 3 }); p.text('ASIA', 90, 48, 28, '#4b2f14', { space: 10 }); p.text('POLUS ARCTICUS', -45, 86, 14, '#4b2f14'); p.mountains(OLD_WORLD_PEAKS, '#c9ad70', '#4b2f14', 9); } },
  piriReis1513: { seed: 7, paper: '#d8b77c', land: '#c99e5c', edge: '#5a2d0c', edgeW: 3, clip: [rect(-82, 8, -56, 46, 2.2)], warp: (lo, la) => [lo + noise(la * 3, lo * 2) * 2.5 + (la < -25 && lo < -30 ? (-25 - la) * 0.75 : 0), la + noise(lo * 3, la) * 1.6],
    before: (p) => { for (const [lo, la] of [[-38, 24], [-32, -8], [-20, 4], [-52, 6]] as const) p.rose(lo, la, 30, ['#b3261e', '#1d3a5f', '#e2c48c', '#1d3a5f'], 'rgba(140,35,20,.45)', 700); },
    after: (p) => { const bottom: Ring = [[-60, -46], [-40, -47], [-15, -48], [6, -49], [8, -58], [-82, -58], [-80, -40], [-66, -44]]; p.fill(bottom, '#c99e5c'); p.stroke(bottom, '#5a2d0c', 3, true); p.mountains([[-66, -10], [-64, -20], [-62, -30], [-62, 0]], '#a9743a', '#5a2d0c', 14); p.castle(-5, 39, 9, '#b3261e'); p.castle(-4, 33, 8, '#1d3a5f'); for (const [lo, la] of [[-30, 32], [-28, -16], [-44, 14]] as const) { p.g.fillStyle = '#5a2d0c'; p.g.beginPath(); p.g.arc(X(lo), Y(la), 11, 0, Math.PI); p.g.fill(); p.g.fillRect(X(lo) - 1.5, Y(la) - 22, 3, 22); p.g.fillStyle = '#f3e3bd'; p.g.fillRect(X(lo) - 9, Y(la) - 19, 18, 14); } } },
  fraMauro1459: { seed: 5, paper: '#17417a', land: '#e6d6a8', edge: '#7a5a1a', edgeW: 2, clip: [oldWorld], warp: (lo, la) => [lo + noise(la * 3, lo * 2) * 4, la * (la < 0 ? 0.82 : 1) + noise(lo * 3, la * 2) * 2.6], before: (p) => { p.waves('rgba(190,215,245,.55)', [-40, 160, -40, 84], 2.2); },
    after: (p) => { for (let i = 0; i < 90; i++) { const lo = -5 + p.rand() * 115, la = 12 + p.rand() * 40; p.castle(lo, la, 3.5 + p.rand() * 3, i % 3 ? '#a43a22' : '#2f5f9e'); } p.mountains(OLD_WORLD_PEAKS, '#5e8a4a', '#2c4a1f', 9); p.stroke(oldWorld, '#d9a520', 16, true); p.stroke(oldWorld, '#17315c', 4, true); p.text('AFRICA', 20, 6, 28, '#8a1f12', { flip: true, space: 4 }); p.text('ASIA', 90, 42, 30, '#8a1f12', { flip: true, space: 8 }); p.text('EVROPA', 20, 50, 20, '#8a1f12', { flip: true, space: 2 }); } },
  alIdrisi1154: { seed: 9, paper: '#3c7fa8', land: '#ead9a4', edge: '#8f1d14', edgeW: 2.5, clip: [ellipse(62, 28, 92, 52)], warp: (lo, la) => [lo + (la < 8 ? (8 - la) * 1.9 * Math.max(0, Math.min(1, (lo - 8) / 40)) : 0) + noise(la * 2, lo) * 3.5, (la < 0 ? la * 0.55 : la) + noise(lo * 2.4, la * 2) * 2.4], before: (p) => { p.waves('rgba(235,245,250,.7)', [-40, 160, -30, 84], 3); },
    after: (p) => { for (let i = 0; i <= 7; i++) p.stroke([[-35, 2 + i * 9], [158, 2 + i * 9]], 'rgba(143,29,20,.75)', 2); p.mountains([...OLD_WORLD_PEAKS, [20, 20], [30, 24], [110, 35], [15, 12]], '#a65f9c', '#4c1d45', 15); p.mountains([[25, 45], [65, 50], [82, 44], [2, 43]], '#d58a2b', '#6d3d08', 14); for (let i = 1; i <= 7; i++) p.text(`الإقليم ${['١', '٢', '٣', '٤', '٥', '٦', '٧'][i - 1]!}`, -22, -2.5 + i * 9, 19, '#fff3cf', { flip: true }); p.stroke(ellipse(62, 28, 92, 52), '#e7c55a', 12, true); } },
  ptolemy150: { seed: 13, paper: '#8fb9c4', land: '#f1e6c6', edge: '#6b4a1e', edgeW: 2, clip: [rect(-26, 156, -20, 66)], warp: (lo, la) => [(lo > 60 ? 60 + (lo - 60) * 1.22 : lo) + noise(la * 2, lo) * 2, (lo > 66 && lo < 90 && la < 24 ? 24 + (la - 24) * 0.42 : la) + noise(lo * 2, la) * 1.3],
    before: (p) => { const s: Pt[] = [[30, -20]]; for (let lo = 30; lo <= 156; lo += 3) s.push([lo, -11 + noise(lo, 1) * 2.4 + bump(lo, 156, 18, 40)]); s.push([156, -20]); p.fill(s, '#f1e6c6'); p.stroke(s, '#6b4a1e', 2, true); },
    after: (p) => { p.graticule('rgba(107,74,30,.55)', 10, [-20, 150, -20, 60]); const t = ellipse(81, 4, 8, 8, 0.15); p.fill(t, '#e3c98d'); p.stroke(t, '#6b4a1e', 2, true); p.text('TAPROBANE', 81, 4, 15, '#6b1f12'); p.text('LIBYA', 18, 18, 24, '#6b1f12', { space: 5 }); p.text('INDICVM MARE', 80, -5, 20, '#23505c', { space: 3 }); p.text('SCYTHIA', 80, 52, 22, '#6b1f12', { space: 5 }); p.text('TERRA INCOGNITA', 90, -15.5, 20, '#6b1f12', { space: 5 }); p.stroke(rect(-26, 156, -20, 66), '#b88a3a', 18, true); for (let i = 0; i < 12; i++) { const top = i < 6; p.g.fillStyle = '#f7d9b8'; p.g.strokeStyle = '#6b4a1e'; p.g.lineWidth = 1.5; p.g.beginPath(); p.g.arc(X(-10 + (i % 6) * 30), Y(top ? 63 : -18), 11, 0, 7); p.g.fill(); p.g.stroke(); } } },
  tartaria1587: { seed: 17, paper: '#cfd6b8', land: '#efd9a0', edge: '#3f2a12', edgeW: 2, clip: [rect(38, 178, 14, 82), rect(-180, -112, 14, 82)], warp: (lo, la) => [lo + noise(la * 2, lo) * 2.4, la + noise(lo * 2, la) * 1.6], before: (p) => { p.g.fillStyle = 'rgba(63,42,18,.28)'; for (let i = 0; i < 5200; i++) p.g.fillRect(X(-180 + p.rand() * 360), Y(14 + p.rand() * 68), 3, 1); },
    after: (p) => { const zone = (lo: number, la: number, rx: number, ry: number, c: string): void => { const z = ellipse(lo, la, rx, ry, 0.22); p.fill(z, c); p.stroke(z, 'rgba(63,42,18,.8)', 1.5, true); }; zone(62, 57, 14, 9, 'rgba(210,110,100,.45)'); zone(96, 60, 16, 9, 'rgba(230,170,60,.5)'); zone(80, 43, 16, 7, 'rgba(120,165,90,.5)'); zone(113, 31, 11, 9, 'rgba(220,130,120,.5)'); zone(140, 64, 16, 7, 'rgba(120,165,90,.45)');
      p.tent(100, 48, 30, '#b3261e'); p.tent(114, 50, 20, '#e2b23c'); p.tent(90, 49, 20, '#3e7d5a'); p.tent(125, 60, 18, '#b3261e'); p.text('TARTARIA', 92, 66, 38, '#3f2a12', { space: 14, font: '$ Georgia, serif' }); p.text('MAGNI CHAMI REGNVM', 100, 40, 17, '#7a1f16'); p.text('CATAIO', 116, 40, 17, '#3f2a12', { space: 3 }); p.text('CHINA', 112, 28, 19, '#3f2a12', { space: 3 }); p.text('STRETTO DI ANIAN', -170, 60, 15, '#7a1f16'); p.text('AMERICAE PARS', -132, 48, 18, '#3f2a12'); p.mountains([[60, 62], [78, 34], [90, 30], [86, 50], [108, 55]], '#c49a55', '#3f2a12', 10); for (const c of STYLES.tartaria1587.clip!) p.stroke(c, '#3f2a12', 12, true); } },
  antarctica1570: { seed: 19, paper: '#7fa9b0', land: '#e2cf9a', edge: '#3a2a18', edgeW: 2, clip: [southland(() => -8)], warp: (lo, la) => [lo + noise(la * 2, lo) * 2, la],
    before: (p) => { p.waves('rgba(30,60,70,.35)', [-180, 180, -80, -8], 2.6); },
    after: (p) => { const s = southland(magellanica); p.fill(s, '#ecd79a'); p.stroke(s.slice(0, -2), '#4a7a3a', 9); p.stroke(s.slice(0, -2), '#3a2a18', 2.5); p.text('TERRA AVSTRALIS NONDVM COGNITA', -20, -72, 46, '#3a2a18', { space: 8, font: '$ Georgia, serif' }); p.text('TERRA AVSTRALIS NONDVM COGNITA', 150, -76, 40, '#3a2a18', { space: 6, font: '$ Georgia, serif' }); p.text('Tierra del Fuego', -68, -57, 20, '#7a1f16'); p.text('Psitacorum regio', 28, -59, 22, '#7a1f16'); p.text('Beach', 122, -31, 24, '#7a1f16'); p.text('Lucach', 128, -40, 22, '#7a1f16'); p.text('Maletur', 118, -45, 22, '#7a1f16'); p.text('Fretum Magellanicum', -95, -50, 17, '#1f3b45'); p.mountains([[-60, -68], [40, -66], [125, -52], [-145, -52], [80, -72]], '#c7a45c', '#3a2a18', 13); p.rose(-20, -35, 40, ['#7c2d12', '#ecd79a'], 'rgba(58,42,24,.35)', 420); } },
};
const NO_ANTARCTICA = new Set<HistoricalMapId>(['mercator1569', 'piriReis1513', 'fraMauro1459', 'alIdrisi1154', 'ptolemy150', 'tartaria1587', 'antarctica1570']);

async function loadShapes(): Promise<Shape[]> {
  const t = (await (await fetch('/data/countries-110m.json')).json()) as Topology<{ countries: GeometryCollection; land: GeometryCollection }>;
  const out: Shape[] = [];
  for (const f of feature(t, t.objects.countries).features) { const g = f.geometry; if (g.type === 'Polygon') out.push(g.coordinates as unknown as Shape); else if (g.type === 'MultiPolygon') for (const p of g.coordinates) out.push(p as unknown as Shape); }
  return out;
}
const NEW_WORLD_OR_OZ = (r: Ring): boolean => { let lo = 0, la = 0; for (const p of r) { lo += p[0]; la += p[1]; } lo /= r.length; la /= r.length; return lo < -30 || (lo > 112 && la < -9); };

function paint(id: HistoricalMapId, shapes: readonly Shape[]): HTMLCanvasElement {
  const st = STYLES[id], c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, p = new Painter(g, st.seed);
  g.save(); if (st.clip) { g.beginPath(); for (const r of st.clip) p.trace(r); g.clip(); }
  g.fillStyle = st.paper; g.fillRect(0, 0, W, H); st.before?.(p);
  const warp = st.warp ?? ((lo: number, la: number): Pt => [lo, la]), oldOnly = id === 'fraMauro1459' || id === 'alIdrisi1154' || id === 'ptolemy150';
  const pastel = ['#e8b7a0', '#c9d3a0', '#efd58a', '#b9cfc9', '#dcb8c4', '#d6c3e0'];
  const kept = shapes.map((s, i) => ({ s, i })).filter(({ s }) => !(NO_ANTARCTICA.has(id) && s[0]!.some((q) => q[1] < -62)) && !(oldOnly && NEW_WORLD_OR_OZ(s[0]!)) && !(id === 'mercator1569' && NEW_WORLD_OR_OZ(s[0]!) && s[0]![0]![0] > 100));
  // Outline first and wide, fill on top: only the outer coast keeps its line, except on Gleason's political map
  const draw = (s: Shape): void => { g.beginPath(); for (const r of s) p.trace(r.map(([lo, la]) => warp(lo, la))); };
  g.lineJoin = 'round';
  if (id !== 'gleason1892') { g.strokeStyle = st.edge; g.lineWidth = st.edgeW * 2 + 1.5; for (const k of kept) { draw(k.s); g.stroke(); } }
  for (const k of kept) { draw(k.s); g.fillStyle = st.land || pastel[k.i % pastel.length]!; g.fill(); g.strokeStyle = st.land || st.edge; g.lineWidth = 1.2; g.stroke(); }
  st.after?.(p);
  // Paper ageing
  for (let i = 0; i < 260; i++) { const x = p.rand() * W, y = p.rand() * H, r = 20 + p.rand() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(80,45,10,${(p.rand() * 0.07).toFixed(3)})`); gr.addColorStop(1, 'rgba(80,45,10,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.restore(); return c;
}

export function createHistoricalMaps(): EngineModule {
  let mesh: Mesh<BufferGeometry, ShaderMaterial> | null = null, caption: HTMLDivElement | null = null, shapes: Promise<Shape[]> | null = null, want: HistoricalMapId | null = null, shown: HistoricalMapId | null = null, disposed = false;
  const cache = new Map<HistoricalMapId, CanvasTexture>();
  const build = (ctx: EngineContext): Mesh<BufferGeometry, ShaderMaterial> => {
    const nx = ctx.isMobile ? 360 : 720, ny = nx / 2, ll = new Float32Array((nx + 1) * (ny + 1) * 2), ix = new Uint32Array(nx * ny * 6);
    for (let y = 0, i = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { ll[i++] = 90 - (y / ny) * 180; ll[i++] = -180 + (x / nx) * 360; }
    for (let y = 0, i = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const a = y * (nx + 1) + x, b = a + nx + 1; ix[i++] = a; ix[i++] = b; ix[i++] = a + 1; ix[i++] = b; ix[i++] = b + 1; ix[i++] = a + 1; }
    const geo = new BufferGeometry(); geo.setAttribute('ll', new BufferAttribute(ll, 2)); geo.setIndex(new BufferAttribute(ix, 1));
    const m = new Mesh(geo, new ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16, side: DoubleSide,
      uniforms: { ...ctx.uniforms, uRelief: { value: ctx.textures.relief }, map: { value: null }, uOp: { value: 0.7 } },
      vertexShader: `attribute vec2 ll; uniform float uMorph,uReliefExag,uDrain; uniform sampler2D uRelief; varying vec2 vU; ${PROJECTION_GLSL} ${TERRAIN_HEIGHT_GLSL} void main(){ vU=vec2((ll.y+180.)/360.,(ll.x+90.)/180.); float h=overlayTerrainU(ll,uRelief,uReliefExag,uDrain)+.28; gl_Position=projectionMatrix*modelViewMatrix*vec4(earthProject(ll, h, uMorph),1.); }`,
      fragmentShader: `uniform sampler2D map,uRelief; uniform float uOp; varying vec2 vU; void main(){ if(!gl_FrontFacing) discard; vec4 t=texture2D(map,vU); float s=texture2D(uRelief,vU).b; gl_FragColor=vec4(t.rgb*(.86+.28*s),t.a*uOp);
        #include <colorspace_fragment>
      }` }));
    m.frustumCulled = false; m.renderOrder = 2; m.visible = false; m.name = 'historicalMap'; ctx.world.add(m); return m;
  };
  const show = (id: HistoricalMapId, ctx: EngineContext): void => {
    const apply = (t: CanvasTexture): void => { if (disposed || want !== id || !mesh || !caption) return; mesh.material.uniforms['map']!.value = t; shown = id; const n = HISTORICAL_MAP_INFO[id]; caption.replaceChildren(); const b = document.createElement('b'); b.textContent = `${n.title} — ${n.author}, ${n.date}`; caption.append(b, document.createElement('br'), RECONSTRUCTION_NOTE); };
    const hit = cache.get(id); if (hit) { apply(hit); return; }
    shapes ??= loadShapes();
    shapes.then((s) => { if (disposed) return; let t = cache.get(id); if (!t) { t = new CanvasTexture(paint(id, s)); t.colorSpace = SRGBColorSpace; t.anisotropy = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy()); cache.set(id, t); if (cache.size > 3) { const old = cache.keys().next().value; if (old && old !== id) { cache.get(old)?.dispose(); cache.delete(old); } } } apply(t); }, () => { shapes = null; });
  };
  return {
    id: 'historicalMaps', init() {},
    onSettings(s, ctx) {
      want = s.historicalMap;
      if (!want) {
        if (mesh) mesh.visible = false;
        if (caption) caption.style.display = 'none';
        return;
      }
      mesh ??= build(ctx);
      if (!caption) { caption = document.createElement('div'); caption.dataset['testid'] = 'historical-map-caption'; caption.className = 'absolute left-2 bottom-24 max-w-[240px] rounded-lg border border-amber-200/20 bg-slate-950/75 px-2 py-1.5 text-[11px] leading-snug text-amber-50/90'; caption.style.display = 'none'; ctx.labels.append(caption); }
      mesh.material.uniforms['uOp']!.value = s.historicalMapOpacity; if (shown !== want) show(want, ctx);
    },
    update(_dt, ctx) { if (!mesh || !caption) return; const v = want !== null && shown === want && ctx.mode() === 'explore'; if (v !== mesh.visible) { mesh.visible = v; caption.style.display = v ? '' : 'none'; } },
    dispose() { disposed = true; for (const t of cache.values()) t.dispose(); caption?.remove(); if (mesh) { mesh.geometry.dispose(); mesh.material.dispose(); mesh.removeFromParent(); } },
  };
}
