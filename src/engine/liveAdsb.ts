/**
 * OpenSky Network public ADS-B live state client.
 * Never fabricates live tracks: returns explicit status/error states so the UI stays truthful when offline or rate-limited.
 */
import type { FlightPhase, RadarAircraft } from '../types/earth.ts';
import { POLAR_LAT_DEG } from './flightRadarData.ts';

export interface OpenSkyBounds {
  latMin: number;
  latMax: number;
  lonMin: number;
  lonMax: number;
}

export interface LiveAdsbResult {
  aircraft: RadarAircraft[];
  updatedAt: number;
}

export class LiveAdsbError extends Error {
  readonly kind: 'offline' | 'timeout' | 'rate_limit' | 'http' | 'parse' | 'network' | 'aborted';
  constructor(kind: LiveAdsbError['kind'], message: string) {
    super(message);
    this.name = 'LiveAdsbError';
    this.kind = kind;
  }
}

export function openSkyUrl(bounds?: OpenSkyBounds): string {
  const base = 'https://opensky-network.org/api/states/all';
  if (!bounds) return base;
  const q = new URLSearchParams({
    lamin: bounds.latMin.toFixed(2),
    lamax: bounds.latMax.toFixed(2),
    lomin: bounds.lonMin.toFixed(2),
    lomax: bounds.lonMax.toFixed(2),
  });
  return `${base}?${q.toString()}`;
}

/**
 * Parse OpenSky `/api/states/all` JSON response.
 * Row layout: [0] icao24, [1] callsign, [2] origin_country, [5] lon, [6] lat,
 * [7] baro_altitude (m), [8] on_ground, [9] velocity (m/s), [10] true_track (deg),
 * [11] vertical_rate (m/s), [13] geo_altitude (m).
 */
export function parseOpenSkyStates(json: unknown, maxCount = 1400): RadarAircraft[] {
  if (!json || typeof json !== 'object') throw new LiveAdsbError('parse', 'Malformed ADS-B payload');
  const states = (json as { states?: unknown }).states;
  if (!Array.isArray(states)) return [];
  const out: RadarAircraft[] = [];
  for (let i = 0; i < states.length && out.length < maxCount; i++) {
    const r = states[i];
    if (!Array.isArray(r) || r.length < 12) continue;
    const icao24 = typeof r[0] === 'string' ? r[0].trim() : '';
    const lon = r[5];
    const lat = r[6];
    const onGround = r[8] === true;
    if (!icao24 || typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (onGround) continue;
    const geoAlt = typeof r[13] === 'number' && Number.isFinite(r[13]) ? r[13] : null;
    const baroAlt = typeof r[7] === 'number' && Number.isFinite(r[7]) ? r[7] : null;
    const altM = Math.max(0, geoAlt ?? baroAlt ?? 0);
    const velMs = typeof r[9] === 'number' && Number.isFinite(r[9]) ? r[9] : 0;
    const trackDeg = typeof r[10] === 'number' && Number.isFinite(r[10]) ? r[10] : 0;
    const vertMs = typeof r[11] === 'number' && Number.isFinite(r[11]) ? r[11] : 0;
    const rawCs = typeof r[1] === 'string' ? r[1].trim() : '';
    const callsign = rawCs || icao24.toUpperCase();
    const country = typeof r[2] === 'string' ? r[2] : 'Unknown';
    const phase: FlightPhase = vertMs > 2 ? 'climb' : vertMs < -2 ? 'descent' : 'cruise';
    out.push({
      id: `adsb-${icao24}`,
      callsign,
      airline: country,
      aircraftType: 'ADS-B',
      from: 'LIVE',
      to: 'TRK',
      fromCity: country,
      toCity: 'Tracked',
      source: 'live',
      lat,
      lon,
      altM,
      speedKmh: Math.max(0, velMs * 3.6),
      headingDeg: ((trackDeg % 360) + 360) % 360,
      verticalRateMs: vertMs,
      phase,
      progress: 0.5,
      distanceKm: 0,
      remainingKm: 0,
      flatChordKm: 0,
      maxLatDeg: Math.abs(lat),
      isPolar: Math.abs(lat) >= POLAR_LAT_DEG,
      originCountry: country,
    });
  }
  return out;
}

export async function fetchLiveAdsb(
  opts: { bounds?: OpenSkyBounds; maxCount?: number; signal?: AbortSignal; timeoutMs?: number; fetchImpl?: typeof fetch } = {},
): Promise<LiveAdsbResult> {
  if (opts.signal?.aborted) throw new LiveAdsbError('aborted', 'Cancelled');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new LiveAdsbError('offline', 'Offline — showing simulated 24h schedule');
  }
  const ac = new AbortController();
  let timedOut = false;
  const onOuterAbort = (): void => ac.abort();
  opts.signal?.addEventListener('abort', onOuterAbort, { once: true });
  const timer = setTimeout(() => { timedOut = true; ac.abort(); }, opts.timeoutMs ?? 10000);
  try {
    const res = await (opts.fetchImpl ?? fetch)(openSkyUrl(opts.bounds), { signal: ac.signal });
    if (res.status === 429) throw new LiveAdsbError('rate_limit', 'OpenSky rate limit reached — retry in a minute');
    if (!res.ok) throw new LiveAdsbError('http', `OpenSky answered HTTP ${res.status}`);
    const json: unknown = await res.json();
    const updatedAt = typeof (json as { time?: unknown })?.time === 'number'
      ? (json as { time: number }).time * 1000
      : Date.now();
    return { aircraft: parseOpenSkyStates(json, opts.maxCount ?? 1400), updatedAt };
  } catch (e) {
    if (e instanceof LiveAdsbError) throw e;
    if (opts.signal?.aborted) throw new LiveAdsbError('aborted', 'Cancelled');
    if (timedOut) throw new LiveAdsbError('timeout', 'OpenSky request timed out');
    throw new LiveAdsbError('network', 'OpenSky live feed unreachable from this browser');
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onOuterAbort);
  }
}
