import { useEffect, useState } from 'react';
import type { EngineSnapshot } from '../types/earth';
import { flag, fmtLat, fmtLon } from './hudKit';
const FACTS = [
  'The Sun is directly overhead at noon somewhere between 23.4°N and 23.4°S, never beyond.',
  'Vostok Station in Antarctica recorded −89.2 °C on 21 July 1983.',
  'The Challenger Deep in the Mariana Trench is almost 11 km below sea level.',
  'An azimuthal equidistant map keeps distances from its centre true, but stretches the far south.',
  'The International Space Station circles the Earth about every 93 minutes.',
  'Punta Arenas is a main departure point for flights to Antarctica.',
  'Most intercontinental internet traffic travels through cables on the seabed.',
  'The Moon’s path swings north and south about every 27 days, much like the Sun’s does in a year.',
] as const;
/** Never intercepts input: the map is usable behind it. Fades out once the textures are in. */
export function LoadingScreen({ snap }: { snap: EngineSnapshot | null }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * FACTS.length)), [gone, setGone] = useState(false), [fade, setFade] = useState(false), ready = snap?.ready ?? false;
  useEffect(() => { if (gone) return; const t = setInterval(() => setI((n) => (n + 1) % FACTS.length), 3200); return () => clearInterval(t); }, [gone]);
  useEffect(() => { if (!ready) return; const a = setTimeout(() => setFade(true), 1100), b = setTimeout(() => setGone(true), 1500); return () => { clearTimeout(a); clearTimeout(b); }; }, [ready]);
  if (gone) return null; const sky = snap?.sky;
  return (
    <div data-testid="loading" aria-live="polite" className={`pointer-events-none fixed inset-0 z-[60] grid place-items-center p-6 transition-opacity duration-300 ${fade ? 'opacity-0' : ''}`}>
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-slate-950/85 p-4 text-[13px] shadow-2xl">
        <h1 className="text-base font-semibold text-sky-200">Plane of Inertia</h1>
        <p className="mt-1 min-h-10 text-slate-300">{FACTS[i]}</p>
        {sky && <dl className="mt-3 space-y-2">
          <div><dt className="text-[11px] text-amber-300">Current Sun, overhead near</dt><dd>{flag(sky.sun.cc)} {sky.sun.placeName} <span className="text-slate-400">{fmtLat(sky.sun.lat)} {fmtLon(sky.sun.lon)}</span></dd></div>
          <div><dt className="text-[11px] text-slate-300">Current Moon, overhead near</dt><dd>{flag(sky.moon.cc)} {sky.moon.placeName} <span className="text-slate-400">{fmtLat(sky.moon.lat)} {fmtLon(sky.moon.lon)}</span><br /><span className="text-slate-300">{sky.moonPhaseName}, {Math.round(sky.moonIllumination * 100)}% lit</span></dd></div>
        </dl>}
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-sky-400 transition-[width]" style={{ width: `${Math.round((snap?.loadProgress ?? 0) * 100)}%` }} /></div>
      </div>
    </div>
  );
}
