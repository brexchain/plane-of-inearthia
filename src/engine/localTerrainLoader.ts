/** Loads AWS Terrain Tiles (terrarium encoding) around a point. Fails softly: null when offline or blocked. */
import type { LatLon } from '../types/earth';
import { EARTH_R_KM } from './projection.ts';
const URL_ = (z: number, x: number, y: number): string => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
/** Geometric horizon distance over a smooth sphere */
export const horizonKm = (heightM: number): number => { const h = Math.max(0, heightM) / 1000; return Math.sqrt(2 * EARTH_R_KM * h + h * h); };
export const decodeTerrarium = (r: number, g: number, b: number): number => r * 256 + g + b / 256 - 32768;
/** Fractional web-mercator tile coordinates */
export function tileCoords(lat: number, lon: number, z: number): { x: number; y: number } {
  const n = 2 ** z, p = (Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180; return { x: ((lon + 180) / 360) * n, y: ((1 - Math.log(Math.tan(p) + 1 / Math.cos(p)) / Math.PI) / 2) * n };
}
export interface TerrainPatch { centre: LatLon; z: number; /** metres; NaN when a tile is missing or the point lies outside */ sample(lat: number, lon: number): number }
const T = 256, cache = new Map<string, Float32Array | null>();
async function tile(z: number, x: number, y: number, signal: AbortSignal): Promise<Float32Array | null> {
  const n = 2 ** z; if (y < 0 || y >= n) return null; const wx = ((x % n) + n) % n, k = `${z}/${wx}/${y}`, hit = cache.get(k); if (hit) return hit;
  try {
    const r = await fetch(URL_(z, wx, y), { signal }); if (!r.ok) return null; const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d', { willReadFrequently: true }); if (!g) return null; g.drawImage(bmp, 0, 0); bmp.close();
    const d = g.getImageData(0, 0, T, T).data, h = new Float32Array(T * T); for (let i = 0; i < h.length; i++) h[i] = decodeTerrarium(d[i * 4]!, d[i * 4 + 1]!, d[i * 4 + 2]!);
    cache.set(k, h); if (cache.size > 45) cache.delete(cache.keys().next().value!); return h;
  } catch { return null; }
}
/** 3×3 tiles around the centre. Null when the centre tile could not be loaded. */
export async function loadTerrainPatch(centre: LatLon, z: number, signal: AbortSignal): Promise<TerrainPatch | null> {
  if (Math.abs(centre.lat) > 84.5) return null; const c = tileCoords(centre.lat, centre.lon, z), x0 = Math.floor(c.x) - 1, y0 = Math.floor(c.y) - 1;
  const t = await Promise.all(Array.from({ length: 9 }, (_, i) => tile(z, x0 + (i % 3), y0 + Math.floor(i / 3), signal))); if (signal.aborted || !t[4]) return null; const n = 2 ** z;
  const px = (i: number, j: number): number => { const tx = Math.floor(i / T), ty = Math.floor(j / T); if (tx < 0 || ty < 0 || tx > 2 || ty > 2) return NaN; const d = t[ty * 3 + tx]; return d ? d[(j - ty * T) * T + (i - tx * T)]! : NaN; };
  return { centre, z, sample(lat, lon) {
    const q = tileCoords(lat, lon, z); let dx = q.x - x0; if (dx > n / 2) dx -= n; else if (dx < -n / 2) dx += n; const u = dx * T - 0.5, v = (q.y - y0) * T - 0.5, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    return (px(i, j) * (1 - fu) + px(i + 1, j) * fu) * (1 - fv) + (px(i, j + 1) * (1 - fu) + px(i + 1, j + 1) * fu) * fv;
  } };
}
