/** Frame and blocks shared by the geography cards. App's .hud-card slot positions it (side card / bottom sheet). */
import { Camera, ExternalLink as LinkIcon, Radio, RefreshCw, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { WeatherError, fetchWeather, windName, type PointWeather } from '../engine/weatherData';
import type { ExternalLink, IEarthEngine, LatLon } from '../types/earth';

export const fmtLL = (p: LatLon): string => `${Math.abs(p.lat).toFixed(2)}° ${p.lat >= 0 ? 'N' : 'S'}, ${Math.abs(p.lon).toFixed(2)}° ${p.lon >= 0 ? 'E' : 'W'}`;
export function Flag({ cc }: { cc: string }) {
  const [bad, setBad] = useState(false); if (!cc || bad) return null;
  return <img src={`/flags/${cc.toLowerCase()}.webp`} alt={`Flag: ${cc}`} width={32} height={24} onError={() => setBad(true)} className="mt-0.5 shrink-0 rounded-sm border border-white/20" />;
}
export function GeoCardShell({ kind, title, subtitle, cc = '', icon, badge, onClose, children }: { kind: string; title: string; subtitle?: string; cc?: string; icon?: string; badge?: string; onClose: () => void; children: ReactNode }) {
  return (
    <section data-testid={`card-${kind}`} role="dialog" aria-label={title} className="w-[min(92vw,340px)] rounded-xl border border-white/10 bg-slate-950/90 text-[12px] leading-relaxed text-slate-200 shadow-2xl backdrop-blur">
      <header className="sticky top-0 z-10 flex items-start gap-2 rounded-t-xl border-b border-white/10 bg-slate-950/95 p-3">
        {cc ? <Flag cc={cc} /> : icon && <span className="text-xl leading-none" aria-hidden>{icon}</span>}
        <div className="min-w-0 flex-1"><h2 className="text-[14px] font-semibold leading-tight text-white">{title}</h2>{subtitle && <p className="text-[11px] text-slate-400">{subtitle}</p>}{badge && <span className="mt-1 inline-block rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[11px] leading-tight text-amber-200">{badge}</span>}</div>
        <button type="button" onClick={onClose} aria-label="Close card" className="grid size-9 shrink-0 place-items-center rounded-lg bg-red-600/85 text-white hover:bg-red-500"><X size={16} /></button>
      </header>
      <div className="space-y-3 p-3">{children}</div>
    </section>
  );
}
export const Block = ({ title, children }: { title: string; children: ReactNode }) => <div><h3 className="mb-1 text-[11px] font-semibold text-sky-300">{title}</h3>{children}</div>;
export const FactList = ({ items }: { items: readonly string[] }) => <ul className="list-disc space-y-1 pl-4 marker:text-sky-400">{items.map((f) => <li key={f}>{f}</li>)}</ul>;
export const Chips = ({ items }: { items: readonly string[] }) => <div className="flex flex-wrap gap-1">{items.map((x) => <span key={x} className="rounded-md bg-white/8 px-1.5 py-0.5 text-slate-100">{x}</span>)}</div>;
export const StatGrid = ({ rows }: { rows: readonly (readonly [string, string])[] }) => <dl className="grid grid-cols-2 gap-1.5">{rows.map(([k, v]) => <div key={k} className="rounded-md bg-white/5 px-2 py-1"><dt className="text-[11px] text-slate-400">{k}</dt><dd className="font-medium tabular-nums text-slate-100">{v}</dd></div>)}</dl>;
const LIVE = new Set<ExternalLink['kind']>(['webcam', 'live']);
export function LinkList({ items }: { items: readonly ExternalLink[] }) {
  if (!items.length) return null;
  return <div className="flex flex-col gap-1.5">{items.map((l) => { const hot = LIVE.has(l.kind), Icon = l.kind === 'webcam' ? Camera : l.kind === 'live' ? Radio : LinkIcon;
    return <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" data-link-kind={l.kind} className={`flex min-h-9 items-center gap-2 rounded-lg border px-2.5 py-1 ${hot ? 'border-amber-400/40 bg-amber-500/15 text-amber-100 hover:bg-amber-500/30' : 'border-sky-400/25 bg-sky-500/10 text-sky-200 hover:bg-sky-500/25'}`}><Icon size={14} className="shrink-0" />{l.label}</a>; })}</div>;
}
export function GoButtons({ engine, at, distance = 40 }: { engine: IEarthEngine; at: LatLon; distance?: number }) {
  const c = 'min-h-8 flex-1 rounded-lg border border-white/15 bg-white/5 px-2 text-[11px] font-medium text-slate-100 hover:bg-white/15 cursor-pointer';
  const cPurple = 'min-h-8 flex-1 rounded-lg border border-purple-400/40 bg-purple-500/15 px-2 text-[11px] font-medium text-purple-200 hover:bg-purple-500/30 cursor-pointer';
  const cSky = 'min-h-8 flex-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2 text-[11px] font-medium text-sky-200 hover:bg-sky-500/30 cursor-pointer';
  return (
    <div className="space-y-1 pt-1">
      <div className="flex gap-1">
        <button type="button" className={c} onClick={() => engine.flyTo(at, { distance })}>Zoom here</button>
        <button type="button" className={c} onClick={() => engine.setNpc(at)}>Observer</button>
      </div>
      <div className="flex gap-1">
        <button
          type="button"
          data-testid="btn-stratosphere-view"
          className={cPurple}
          onClick={() => {
            engine.setNpc(at);
            engine.setSettings({ viewMode: 'eye', eyeAltitudeM: 35000 });
            engine.flyTo(at, { distance: 50, tiltDeg: 62, durationMs: 1200 });
          }}
        >
          Stratosphere (35 km)
        </button>
        <button
          type="button"
          data-testid="btn-fly-over"
          className={cSky}
          onClick={() => {
            engine.startFlight({
              aircraft: 'airliner',
              lat: at.lat - 0.15,
              lon: at.lon - 0.15,
              headingDeg: 45,
              altitudeM: 10800,
            });
          }}
        >
          Fly over
        </button>
      </div>
    </div>
  );
}
type WxState = { s: 'loading' } | { s: 'ok'; w: PointWeather } | { s: 'error'; msg: string };
/** Live Open-Meteo conditions; pass elevationM for summits and high stations. */
export function LiveWeather({ at, elevationM, title = 'Weather now' }: { at: LatLon; elevationM?: number; title?: string }) {
  const [st, setSt] = useState<WxState>({ s: 'loading' }), [n, setN] = useState(0), { lat, lon } = at;
  useEffect(() => {
    const ac = new AbortController(); setSt({ s: 'loading' });
    fetchWeather({ lat, lon, ...(elevationM === undefined ? {} : { elevationM }) }, { signal: ac.signal }).then((w) => { if (!ac.signal.aborted) setSt({ s: 'ok', w }); },
      (e: unknown) => { if (!ac.signal.aborted) setSt({ s: 'error', msg: e instanceof WeatherError && e.kind === 'offline' ? 'You are offline, so live weather is unavailable.' : 'Live weather could not be loaded.' }); });
    return () => ac.abort();
  }, [lat, lon, elevationM, n]);
  return (
    <Block title={title}><div data-testid="card-weather" data-state={st.s} aria-live="polite" className="rounded-lg bg-white/5 p-2">
      {st.s === 'loading' && <div className="h-9 animate-pulse rounded bg-white/10" role="status" aria-label="Loading weather" />}
      {st.s === 'error' && <div className="flex items-center gap-2 text-slate-300"><span className="flex-1">{st.msg}</span><button type="button" onClick={() => setN(n + 1)} className="flex min-h-8 items-center gap-1 rounded-md bg-white/10 px-2 hover:bg-white/20"><RefreshCw size={12} />Retry</button></div>}
      {st.s === 'ok' && <><div className="flex items-center gap-2"><span className="text-2xl leading-none" aria-hidden>{st.w.icon}</span><span className="text-[18px] font-semibold tabular-nums text-white">{st.w.temperatureC.toFixed(1)} °C</span><span className="flex-1 text-right">{st.w.description}<br />feels like {st.w.apparentC.toFixed(0)} °C</span></div>
        <p className="mt-1 tabular-nums text-slate-300">Wind {st.w.windKmh.toFixed(0)} km/h {windName(st.w.windDirDeg)}, cloud {st.w.cloudCover.toFixed(0)} %, {st.w.pressureHpa.toFixed(0)} hPa</p>
        <p className="text-[11px] text-slate-400">Open-Meteo model value{elevationM !== undefined ? ` for ${Math.round(elevationM).toLocaleString('en')} m` : ''}, {new Date(st.w.timeMs).toISOString().slice(11, 16)} UTC</p></>}
    </div></Block>
  );
}
