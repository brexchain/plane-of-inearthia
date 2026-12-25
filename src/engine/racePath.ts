/** Race course geometry: evenly sampled centre line, re-projected for the current morph. Pure maths, no scene objects. */
import { Vector3 } from 'three';
import type { RaceSubRoute } from '../data/raceTracks';
import { DEG, KM_PER_UNIT, RAD, RELIEF_EXAGGERATION, clamp, greatCircleKm, normalAt, projectTo, wrapLon } from './projection.ts';

/** Nominal race duration at cruise throttle on 'standard', seconds */
export const NOMINAL_S = 85;
/** Seabed displacement factor of the Earth mesh (earthSurface.ts) */
export const SEABED_FACTOR = 0.55;
export type ElevationFn = (lat: number, lon: number) => number;
const relief = (m: number): number => (m / 1000 / KM_PER_UNIT) * RELIEF_EXAGGERATION;
/** Rendered surface height in units: top side never below sea level, underside follows the seabed */
export function surfaceAlt(elev: number, underside: boolean): number {
  return underside ? relief(elev > 0 ? elev : elev * SEABED_FACTOR) : relief(Math.max(0, elev));
}

export class RacePath {
  readonly n: number; readonly lat: Float64Array; readonly lon: Float64Array; readonly km: Float64Array; readonly totalKm: number;
  /** cumulative world length for the current morph */
  readonly cum: Float64Array; length = 1; laps: number; closed: boolean; readonly underside: boolean;
  /** sample index of each waypoint */
  readonly wpIndex: number[] = [];
  /** centre line altitude above the undisplaced surface, units */
  readonly alt: Float64Array; readonly pos: Float32Array; readonly up: Float32Array; readonly tan: Float32Array; readonly right: Float32Array;
  /** signed curvature × scale, + = turning right */
  readonly curve: Float32Array;
  /** world units travelled per second at nominal speed: the scale of every visual on the track */
  scale = 1;
  private readonly a = new Vector3(); private readonly b = new Vector3(); private readonly c = new Vector3(); private readonly t = new Vector3();

  constructor(sub: RaceSubRoute, underside: boolean, n = 1400) {
    this.n = n; this.closed = !!sub.closed; this.laps = sub.laps ?? 1; this.underside = underside;
    const wps = this.closed ? [...sub.waypoints, sub.waypoints[0]!] : sub.waypoints;
    // 1 dense polyline
    const pts: Vector3[] = [], marks: number[] = []; const D = 60;
    const vec = (lat: number, lon: number): Vector3 => { const c = Math.cos(lat * RAD); return new Vector3(c * Math.sin(lon * RAD), Math.sin(lat * RAD), c * Math.cos(lon * RAD)); };
    for (let i = 0; i < wps.length - 1; i++) {
      const p = wps[i]!, q = wps[i + 1]!, dl = wrapLon(q.lon - p.lon), u = vec(p.lat, p.lon), v = vec(q.lat, q.lon), om = Math.acos(clamp(u.dot(v), -1, 1));
      marks.push(pts.length);
      for (let k = 0; k < D; k++) {
        const f = k / D;
        if (sub.interp === 'll' || om < 1e-6) pts.push(vec(p.lat + (q.lat - p.lat) * f, p.lon + dl * f));
        else pts.push(u.clone().multiplyScalar(Math.sin((1 - f) * om) / Math.sin(om)).addScaledVector(v, Math.sin(f * om) / Math.sin(om)));
      }
    }
    const lw = wps[wps.length - 1]!; pts.push(vec(lw.lat, lw.lon)); marks.push(pts.length - 1);
    // 2 uniform resample by arc length, 3 smooth corners
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + pts[i]!.angleTo(pts[i - 1]!));
    const total = cum[cum.length - 1]!; let P: Vector3[] = [];
    for (let i = 0, j = 0; i < n; i++) { const s = (i / (n - 1)) * total; while (j < pts.length - 2 && cum[j + 1]! < s) j++; P.push(pts[j]!.clone().lerp(pts[j + 1]!, clamp((s - cum[j]!) / Math.max(1e-12, cum[j + 1]! - cum[j]!), 0, 1)).normalize()); }
    const win = Math.round(n * 0.011);
    for (let pass = 0; pass < 3; pass++) {
      const Q: Vector3[] = [];
      for (let i = 0; i < n; i++) {
        const w = this.closed ? win : Math.min(win, i, n - 1 - i); const s = new Vector3();
        for (let k = -w; k <= w; k++) s.add(P[this.closed ? (((i + k) % (n - 1)) + (n - 1)) % (n - 1) : i + k]!);
        Q.push(s.normalize());
      }
      P = Q;
    }
    this.lat = new Float64Array(n); this.lon = new Float64Array(n); this.km = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const p = P[i]!; this.lat[i] = Math.asin(clamp(p.y, -1, 1)) * DEG; this.lon[i] = Math.atan2(p.x, p.z) * DEG;
      if (i) this.km[i] = this.km[i - 1]! + greatCircleKm({ lat: this.lat[i - 1]!, lon: this.lon[i - 1]! }, { lat: this.lat[i]!, lon: this.lon[i]! });
    }
    this.totalKm = this.km[n - 1]! * this.laps;
    for (const m of marks) this.wpIndex.push(Math.round((cum[m]! / total) * (n - 1)));
    this.cum = new Float64Array(n); this.alt = new Float64Array(n);
    this.pos = new Float32Array(n * 3); this.up = new Float32Array(n * 3); this.tan = new Float32Array(n * 3); this.right = new Float32Array(n * 3); this.curve = new Float32Array(n);
  }

  /** Follow the relief with clearance; call once the elevation data is there. extra = flight height in units as a fraction of scale */
  drape(elev: ElevationFn, clearance: number, extra: number, fixedAlt: number | null): void {
    const n = this.n, raw = new Float64Array(n), sgn = this.underside ? -1 : 1, off = 0.35;
    for (let i = 0; i < n; i++) {
      let m = -Infinity;
      for (let k = 0; k < 5; k++) {
        const dl = k === 1 ? off : k === 2 ? -off : 0, dn = (k === 3 ? off : k === 4 ? -off : 0) / Math.max(0.2, Math.cos(this.lat[i]! * RAD));
        m = Math.max(m, sgn * surfaceAlt(elev(clamp(this.lat[i]! + dl, -89.9, 89.9), wrapLon(this.lon[i]! + dn)), this.underside));
      }
      raw[i] = m;
    }
    const W = Math.round(n * 0.014), env = new Float64Array(n);
    const at = (i: number): number => (this.closed ? (((i % (n - 1)) + (n - 1)) % (n - 1)) : clamp(i, 0, n - 1));
    for (let i = 0; i < n; i++) { let m = -Infinity; for (let k = -W; k <= W; k++) m = Math.max(m, raw[at(i + k)]!); env[i] = m; }
    for (let i = 0; i < n; i++) { let s = 0; for (let k = -W; k <= W; k++) s += env[at(i + k)]!; const v = s / (2 * W + 1) + clearance + extra; this.alt[i] = sgn * (fixedAlt === null ? v : Math.max(v, fixedAlt)); }
  }

  /** Recompute world-space frames. Must follow every morph change. No allocation. */
  reproject(morph: number): void {
    const n = this.n, { a, b, c, t, pos, up, tan, right } = this, sg = this.underside ? -1 : 1;
    for (let i = 0; i < n; i++) {
      projectTo(this.lat[i]!, this.lon[i]!, this.alt[i]!, morph, a); a.toArray(pos, i * 3); normalAt(this.lat[i]!, this.lon[i]!, morph, a).multiplyScalar(sg).toArray(up, i * 3);
      if (i) { b.fromArray(pos, i * 3 - 3); c.fromArray(pos, i * 3); this.cum[i] = this.cum[i - 1]! + b.distanceTo(c); } else this.cum[0] = 0;
    }
    this.length = Math.max(1e-6, this.cum[n - 1]!); this.scale = (this.length * this.laps) / NOMINAL_S;
    const wrap = (i: number): number => (this.closed ? (((i % (n - 1)) + (n - 1)) % (n - 1)) : clamp(i, 0, n - 1));
    for (let i = 0; i < n; i++) {
      t.fromArray(pos, wrap(i + 2) * 3).sub(b.fromArray(pos, wrap(i - 2) * 3)).normalize(); c.fromArray(up, i * 3);
      a.crossVectors(t, c).normalize(); a.toArray(right, i * 3); t.toArray(tan, i * 3); c.crossVectors(a, t).normalize().toArray(up, i * 3);
    }
    const k = Math.max(3, Math.round(n * 0.008));
    for (let i = 0; i < n; i++) {
      const i0 = wrap(i - k), i1 = wrap(i + k); a.fromArray(tan, i0 * 3); b.fromArray(tan, i1 * 3); c.fromArray(right, i * 3);
      this.curve[i] = (b.dot(c) - a.dot(c)) / Math.max(1e-6, ((2 * k) / n) * this.length) * this.scale;
    }
  }
  /** Fractional sample index for lap fraction f (0..1) */
  indexAt(f: number): number {
    const target = clamp(f, 0, 1) * this.length; let lo = 0, hi = this.n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.cum[m]! <= target) lo = m; else hi = m; }
    return lo + clamp((target - this.cum[lo]!) / Math.max(1e-9, this.cum[hi]! - this.cum[lo]!), 0, 1);
  }
  fracAt(idx: number): number { const i = clamp(Math.floor(idx), 0, this.n - 2); return (this.cum[i]! + (this.cum[i + 1]! - this.cum[i]!) * (idx - i)) / this.length; }
  /** progress p (0..1 of the whole race) → sample index in the current lap */
  indexOfProgress(p: number): number { const l = clamp(p, 0, 1) * this.laps; return this.indexAt(p >= 1 ? 1 : l - Math.floor(l)); }
  vec(arr: Float32Array, idx: number, out: Vector3): Vector3 {
    const i = clamp(Math.floor(idx), 0, this.n - 2), f = idx - i, j = i * 3;
    return out.set(arr[j]! + (arr[j + 3]! - arr[j]!) * f, arr[j + 1]! + (arr[j + 4]! - arr[j + 1]!) * f, arr[j + 2]! + (arr[j + 5]! - arr[j + 2]!) * f);
  }
  kmAt(p: number): number { const l = clamp(p, 0, 1) * this.laps, lap = p >= 1 ? this.laps - 1 : Math.floor(l), idx = this.indexOfProgress(p), i = Math.min(this.n - 2, Math.floor(idx)); return lap * this.km[this.n - 1]! + this.km[i]! + (this.km[i + 1]! - this.km[i]!) * (idx - i); }
  latAt(idx: number): number { const i = clamp(Math.floor(idx), 0, this.n - 2); return this.lat[i]! + (this.lat[i + 1]! - this.lat[i]!) * (idx - i); }
  lonAt(idx: number): number { const i = clamp(Math.floor(idx), 0, this.n - 2); return wrapLon(this.lon[i]! + wrapLon(this.lon[i + 1]! - this.lon[i]!) * (idx - i)); }
}
