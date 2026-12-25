/** Typed Open-Meteo client: cached, de-duplicated, abortable, with explicit error states. Data: Open-Meteo.com (CC BY 4.0). */
import type { LatLon } from '../types/earth';
export interface PointWeather extends LatLon {
  temperatureC: number; apparentC: number; humidity: number; precipitationMm: number; cloudCover: number; windKmh: number; windDirDeg: number; pressureHpa: number;
  code: number; description: string; icon: string; isDay: boolean; elevationM: number; /** observation time, epoch ms UTC */ timeMs: number; fetchedAt: number;
}
export type WeatherErrorKind = 'offline' | 'timeout' | 'http' | 'parse' | 'network' | 'aborted';
export class WeatherError extends Error { readonly kind: WeatherErrorKind; constructor(kind: WeatherErrorKind, msg: string) { super(msg); this.name = 'WeatherError'; this.kind = kind; } }
export interface WeatherRequest extends LatLon { /** summit or station height; downscales temperature */ elevationM?: number }
export interface WeatherOptions { signal?: AbortSignal; timeoutMs?: number; fetchImpl?: typeof fetch }

const FIELDS = 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m';
const TTL = 10 * 60_000, MAX_BATCH = 50;
const cache = new Map<string, PointWeather>();
const inflight = new Map<string, Promise<PointWeather[]>>();
const key = (p: WeatherRequest): string => `${p.lat.toFixed(2)},${p.lon.toFixed(2)},${p.elevationM === undefined ? '' : Math.round(p.elevationM)}`;

const WMO: [number[], string, string][] = [
  [[0], 'Clear sky', '☀️'], [[1], 'Mainly clear', '🌤️'], [[2], 'Partly cloudy', '⛅'], [[3], 'Overcast', '☁️'], [[45, 48], 'Fog', '🌫️'], [[51, 53, 55], 'Drizzle', '🌦️'], [[56, 57], 'Freezing drizzle', '🌧️'],
  [[61, 63, 65], 'Rain', '🌧️'], [[66, 67], 'Freezing rain', '🌧️'], [[71, 73, 75, 77], 'Snow', '🌨️'], [[80, 81, 82], 'Rain showers', '🌦️'], [[85, 86], 'Snow showers', '🌨️'], [[95, 96, 99], 'Thunderstorm', '⛈️'],
];
export function describeWeatherCode(code: number): { text: string; icon: string } { const m = WMO.find((x) => x[0].includes(code)); return m ? { text: m[1], icon: m[2] } : { text: `WMO code ${code}`, icon: '❔' }; }

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
/** Accepts the single-object and the array response form. Throws WeatherError('parse') on anything unexpected. */
export function parseOpenMeteo(json: unknown, points: LatLon[], fetchedAt = Date.now()): PointWeather[] {
  const list: unknown[] = Array.isArray(json) ? json : [json];
  if (list.length !== points.length) throw new WeatherError('parse', `expected ${points.length} results, got ${list.length}`);
  return list.map((raw, i) => {
    if (!isRec(raw) || !isRec(raw['current'])) throw new WeatherError('parse', 'no current block');
    const c = raw['current'], num = (k: string): number => { const v = c[k]; if (typeof v !== 'number' || !Number.isFinite(v)) throw new WeatherError('parse', `bad field ${k}`); return v; };
    const code = num('weather_code'), d = describeWeatherCode(code), t = c['time'], ms = typeof t === 'string' ? Date.parse(/Z$/.test(t) ? t : `${t}Z`) : typeof t === 'number' ? t * 1000 : NaN;
    return { lat: points[i]!.lat, lon: points[i]!.lon, temperatureC: num('temperature_2m'), apparentC: num('apparent_temperature'), humidity: num('relative_humidity_2m'), precipitationMm: num('precipitation'), cloudCover: num('cloud_cover'),
      windKmh: num('wind_speed_10m'), windDirDeg: num('wind_direction_10m'), pressureHpa: num('surface_pressure'), code, description: d.text, icon: d.icon, isDay: num('is_day') === 1,
      elevationM: typeof raw['elevation'] === 'number' ? raw['elevation'] : 0, timeMs: Number.isFinite(ms) ? ms : fetchedAt, fetchedAt };
  });
}
export function weatherUrl(points: WeatherRequest[]): string {
  const f = (x: number): string => x.toFixed(4); let u = `https://api.open-meteo.com/v1/forecast?latitude=${points.map((p) => f(p.lat)).join(',')}&longitude=${points.map((p) => f(p.lon)).join(',')}&current=${FIELDS}&timezone=GMT`;
  if (points.every((p) => p.elevationM !== undefined)) u += `&elevation=${points.map((p) => Math.round(p.elevationM!)).join(',')}`; return u;
}
async function request(points: WeatherRequest[], o: WeatherOptions): Promise<PointWeather[]> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new WeatherError('offline', 'You are offline');
  const ac = new AbortController(); let timedOut = false; const timer = setTimeout(() => { timedOut = true; ac.abort(); }, o.timeoutMs ?? 8000);
  try {
    const r = await (o.fetchImpl ?? fetch)(weatherUrl(points), { signal: ac.signal });
    if (!r.ok) throw new WeatherError('http', `Open-Meteo answered ${r.status}`);
    let j: unknown; try { j = await r.json(); } catch { if (timedOut) throw new WeatherError('timeout', 'Weather request timed out'); throw new WeatherError('parse', 'Response was not JSON'); }
    return parseOpenMeteo(j, points);
  } catch (e) {
    if (e instanceof WeatherError) throw e;
    throw timedOut ? new WeatherError('timeout', 'Weather request timed out') : new WeatherError('network', 'Weather service not reachable');
  } finally { clearTimeout(timer); }
}
/** Rejects early for this caller only; the shared request keeps running for the others and fills the cache. */
function abortable<T>(p: Promise<T>, s?: AbortSignal): Promise<T> {
  if (!s) return p; if (s.aborted) return Promise.reject(new WeatherError('aborted', 'Cancelled'));
  return new Promise((ok, no) => { const a = (): void => no(new WeatherError('aborted', 'Cancelled')); s.addEventListener('abort', a, { once: true }); p.then(ok, no).finally(() => s.removeEventListener('abort', a)); });
}
/** Results are in input order. Points with and without elevation are requested separately. */
export async function fetchWeatherBatch(points: WeatherRequest[], o: WeatherOptions = {}): Promise<PointWeather[]> {
  if (o.signal?.aborted) throw new WeatherError('aborted', 'Cancelled');
  const now = Date.now(), need = new Map<string, WeatherRequest>();
  for (const p of points) { const c = cache.get(key(p)); if (!c || now - c.fetchedAt > TTL) need.set(key(p), p); }
  const jobs: Promise<PointWeather[]>[] = [];
  for (const group of [[...need.values()].filter((p) => p.elevationM === undefined), [...need.values()].filter((p) => p.elevationM !== undefined)])
    for (let i = 0; i < group.length; i += MAX_BATCH) {
      const part = group.slice(i, i + MAX_BATCH), k = part.map(key).join('|'); let j = inflight.get(k);
      if (!j) { j = request(part, o).then((r) => { r.forEach((w, n) => cache.set(key(part[n]!), w)); while (cache.size > 300) cache.delete(cache.keys().next().value!); return r; }).finally(() => inflight.delete(k)); inflight.set(k, j); }
      jobs.push(j);
    }
  await abortable(Promise.all(jobs), o.signal);
  return points.map((p) => { const w = cache.get(key(p)); if (!w) throw new WeatherError('parse', 'missing result'); return { ...w, lat: p.lat, lon: p.lon }; });
}
export const fetchWeather = async (p: WeatherRequest, o: WeatherOptions = {}): Promise<PointWeather> => (await fetchWeatherBatch([p], o))[0]!;
export const clearWeatherCache = (): void => cache.clear();
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
export const windName = (deg: number): string => DIRS[Math.round((((deg % 360) + 360) % 360) / 45) % 8]!;
