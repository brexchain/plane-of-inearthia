import { Pause, Play } from 'lucide-react';
import type { HudProps } from '../types/earth';
import { PANEL, cx, flag, fmtLat, fmtLon, fmtUtc } from './hudKit';
const DAY = 86400000;
/** Scrubs the UTC day; the marker is the sub-solar longitude. `bare` drops the frame for use inside a menu. */
export function SunTravelBar({ engine, snap, bare }: HudProps & { bare?: boolean }) {
  const day = Math.floor(snap.timeMs / DAY) * DAY, minutes = Math.round((snap.timeMs - day) / 60000), { sun, moon } = snap.sky;
  return (
    <div data-testid="sun-travel" className={cx('text-[12px]', !bare && `${PANEL} px-3 py-2`)}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="font-semibold tabular-nums text-amber-200">{fmtUtc(snap.timeMs)} UTC</span>
          <button
            type="button"
            data-testid="time-status-badge"
            aria-label={snap.playing ? 'Pause UTC clock' : 'Resume UTC clock'}
            onClick={() => engine.setPlaying(!snap.playing)}
            className={cx(
              'inline-flex shrink-0 cursor-pointer items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide transition-colors',
              snap.playing
                ? 'border border-emerald-400/40 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                : 'border border-amber-300/50 bg-amber-400/25 text-amber-100 hover:bg-amber-400/35',
            )}
          >
            {snap.playing ? <Play size={9} fill="currentColor" /> : <Pause size={9} fill="currentColor" />}
            {snap.playing ? 'Live' : 'Paused'}
          </button>
        </div>
        <span className="shrink-0 tabular-nums text-slate-400">{fmtLat(sun.lat)} {fmtLon(sun.lon)}</span>
      </div>
      <input type="range" min={0} max={1439} value={minutes} aria-label="Time of day in UTC" onChange={(e) => engine.setTime(day + Number(e.target.value) * 60000)} className="h-6 w-full accent-amber-400" />
      <div className={cx('gap-3 text-[11px] text-slate-300', bare ? 'space-y-1' : 'flex justify-between')}><div className="truncate">☀ {flag(sun.cc)} near {sun.placeName}</div><div className="truncate">☾ {flag(moon.cc)} near {moon.placeName}, {Math.round(snap.sky.moonIllumination * 100)}%</div></div>
    </div>
  );
}
