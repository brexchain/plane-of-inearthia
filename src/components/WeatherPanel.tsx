import { RefreshCw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { WeatherError, clearWeatherCache, fetchWeather, windName, type PointWeather } from '../engine/weatherData';
import type { HudProps } from '../types/earth';
import { Stats, fmtLatLon } from './LayerCard';
type State = { s: 'loading' } | { s: 'ok'; w: PointWeather } | { s: 'error'; msg: string };
/** Live weather at the observer. Shown while clouds are on or the terrain mode is 'weather'. */
export function WeatherPanel({ engine, snap }: HudProps) {
  const open = snap.mode === 'explore' && (snap.settings.showClouds || snap.settings.terrainMode === 'weather'), lat = Math.round(snap.npc.lat * 10) / 10, lon = Math.round(snap.npc.lon * 10) / 10;
  const [st, setSt] = useState<State>({ s: 'loading' }), [tick, setTick] = useState(0);
  useEffect(() => {
    if (!open) return; const ac = new AbortController(); setSt({ s: 'loading' });
    const t = setTimeout(() => { fetchWeather({ lat, lon }, { signal: ac.signal }).then((w) => setSt({ s: 'ok', w }), (e: unknown) => { if (!(e instanceof WeatherError && e.kind === 'aborted')) setSt({ s: 'error', msg: e instanceof Error ? e.message : 'Unknown error' }); }); }, 400); // debounce while the observer walks
    return () => { clearTimeout(t); ac.abort(); };
  }, [open, lat, lon, tick]);
  if (!open) return null;
  return (
    <section data-testid="weather-panel" aria-label="Weather" className="w-full rounded-xl border border-white/10 bg-slate-950/80 p-2 text-[12px] text-slate-200 backdrop-blur">
      <header className="flex items-center gap-1"><h2 className="min-w-0 flex-1 text-[12px] font-semibold text-white">Weather at the observer<span className="block text-[11px] font-normal text-slate-400">{fmtLatLon(snap.npc.lat, snap.npc.lon)}</span></h2>
        <button type="button" aria-label="Reload weather" onClick={() => { clearWeatherCache(); setTick((x) => x + 1); }} className="grid size-8 place-items-center rounded-lg bg-white/10"><RefreshCw size={13} /></button>
        <button type="button" aria-label="Close weather" onClick={() => engine.setSettings({ showClouds: false, ...(snap.settings.terrainMode === 'weather' ? { terrainMode: 'terrain' as const } : {}) })} className="grid size-8 place-items-center rounded-lg bg-red-600/80 text-white"><X size={14} /></button></header>
      {st.s === 'loading' && <p role="status" className="py-2 text-slate-400">Loading live weather…</p>}
      {st.s === 'error' && <p role="alert" className="py-2 text-amber-200">No live weather: {st.msg}.</p>}
      {st.s === 'ok' && <><p className="mt-1 text-[13px]">{st.w.icon} <b className="text-white">{st.w.temperatureC.toFixed(1)} °C</b> · {st.w.description}</p>
        <Stats rows={[['Feels like', `${st.w.apparentC.toFixed(1)} °C`], ['Wind', `${Math.round(st.w.windKmh)} km/h ${windName(st.w.windDirDeg)}`], ['Clouds', `${st.w.cloudCover} %`], ['Humidity', `${st.w.humidity} %`], ['Rain / snow', `${st.w.precipitationMm} mm`], ['Pressure', `${Math.round(st.w.pressureHpa)} hPa`]]} />
        <p className="text-[11px] text-slate-400">Now, {new Date(st.w.timeMs).toISOString().slice(11, 16)} UTC · <a className="pointer-events-auto underline" href="https://open-meteo.com/en/docs" target="_blank" rel="noopener noreferrer">Open-Meteo</a> (CC BY 4.0)</p></>}
      <p className="mt-1 border-t border-white/10 pt-1 text-[11px] text-slate-400"><span className="mr-1 inline-block h-2 w-4 rounded-sm bg-white/80 align-middle" />Cloud layer is illustrative, not a satellite image. City badges show live readings when online. Weather is always for now, not for the simulated time.</p>
    </section>
  );
}
