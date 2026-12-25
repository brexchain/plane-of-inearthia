import { horizonKm } from '../engine/localTerrainLoader';
import type { HudProps } from '../types/earth';
import { fmtKm } from './LayerCard';
const compass = (d: number): string => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(d / 45) % 8]!;
const alt = (m: number): string => (m >= 1e9 ? `${(m / 1.496e11).toFixed(2)} au` : m >= 1e4 ? fmtKm(m / 1000) : `${Math.round(m)} m`);
/** First-person readout. Renders only in eye view. */
export function LocalGroundHud({ snap }: HudProps) {
  if (snap.mode !== 'explore' || snap.settings.viewMode !== 'eye') return null;
  const s = snap.sky, h = snap.settings.eyeAltitudeM, space = h > 1e6, ground = Math.max(0, snap.npc.elevationM), d = horizonKm(h + 1.7);
  const visible: string[] = [];
  if (!space) {
    visible.push(s.sunAltitude > -0.833 ? 'Sun' : s.twilight === 'night' ? 'dark sky' : `${s.twilight} twilight`);
    if (s.moonAltitude > 0) visible.push(`Moon (${Math.round(s.moonIllumination * 100)} % lit)`);
    if (s.sunAltitude < -6) visible.push('bright stars and planets');
    if (h >= 30000) visible.push('black sky and visible curvature'); else if (h >= 10000) visible.push('cloud tops below');
  }
  return (
    <section data-testid="ground-hud" aria-label="Observer view" className="w-full rounded-xl border border-white/10 bg-slate-950/70 p-2 text-[11px] text-slate-200 backdrop-blur">
      <h2 className="text-[12px] font-semibold text-white">{space ? 'View from space' : 'Eye view'} · {alt(h)}</h2>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 tabular-nums">
        {!space && <><dt className="text-slate-400">Terrain</dt><dd>{Math.round(ground).toLocaleString('en')} m a.s.l.</dd><dt className="text-slate-400">Horizon</dt><dd>{d < 10 ? `${d.toFixed(1)} km` : fmtKm(d)}</dd></>}
        <dt className="text-amber-300">Sun</dt><dd>{s.sunAltitude.toFixed(1)}° · {s.sunAzimuth.toFixed(0)}° {compass(s.sunAzimuth)}</dd>
        <dt className="text-sky-200">Moon</dt><dd>{s.moonAltitude.toFixed(1)}° · {s.moonAzimuth.toFixed(0)}° {compass(s.moonAzimuth)}</dd>
      </dl>
      {visible.length > 0 && <p className="mt-1 text-slate-300">In view: {visible.join(', ')}.</p>}
      {!space && <p className="mt-1 text-slate-400">Horizon is geometric, over open sea, without refraction.</p>}
    </section>
  );
}
