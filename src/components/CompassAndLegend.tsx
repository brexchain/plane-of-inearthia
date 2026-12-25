import { Compass, Orbit } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { HudProps, TerrainMode } from '../types/earth';
import { Btn, CloseBtn, cx, useHudUi } from './hudKit';
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
const LEGEND: Record<TerrainMode, [string, string, string]> = {
  terrain: ['linear-gradient(90deg,#123a6b,#3b7a3a,#c9a86a,#fff)', 'sea', 'ice'], seasons: ['linear-gradient(90deg,#fff,#4f9a45,#c98b3c)', 'winter', 'summer'], lidarXray: ['linear-gradient(90deg,#0c4a45,#1cc,#fff)', 'low', 'high'],
  bathymetry: ['linear-gradient(90deg,#73d9d9,#0d59a6,#0f0533)', '0 m', '−11 km'], reliefSlope: ['linear-gradient(90deg,#338040,#bf9e4d,#fff)', '0 m', '8.8 km'], infrared: ['linear-gradient(90deg,#0d004d,#cc1a4d,#fff266)', 'cold', 'warm'],
  sight: ['linear-gradient(90deg,#0b1324,#8fc5ff)', 'hidden', 'visible'], magneticOnly: ['linear-gradient(90deg,#38bdf8,#f43f5e)', 'N', 'S'], weather: ['linear-gradient(90deg,#1d4ed8,#fff)', 'clear', 'cloud'], twilight: ['linear-gradient(90deg,#070b18,#3b3f8f,#f59e0b,#fef3c7)', 'night', 'day'],
};
const FRAME = 'w-28 md:w-36 rounded-xl border border-white/10 bg-slate-950/80 backdrop-blur-md p-1.5 text-[11px] shadow-lg shadow-black/40';
const PILL = 'flex h-8 items-center gap-1 rounded-full border border-white/10 bg-slate-950/80 px-2.5 text-[11px] text-slate-200 backdrop-blur-md hover:bg-slate-800 cursor-pointer';

export function CompassAndLegend({ engine, snap }: HudProps) {
  const { prefs, setPrefs, notify, panel, mobile } = useHudUi(), h = snap.cameraHeadingDeg, dir = DIRS[Math.round(h / 45) % 8], legend = LEGEND[snap.settings.terrainMode];
  const [phone, setPhone] = useState(false), base = useRef<{ b: number; g: number } | null>(null);
  useEffect(() => {
    if (!phone) return; base.current = null;
    const on = (e: DeviceOrientationEvent): void => { if (e.beta === null || e.gamma === null) return; const p = base.current; base.current = { b: e.beta, g: e.gamma }; if (!p) return; const dg = e.gamma - p.g, db = e.beta - p.b; if (Math.abs(dg) < 20 && Math.abs(db) < 20) engine.orbit(dg, -db); };
    addEventListener('deviceorientation', on); return () => removeEventListener('deviceorientation', on);
  }, [phone, engine]);
  const togglePhone = async (): Promise<void> => {
    if (phone) { setPhone(false); return; }
    const D = window.DeviceOrientationEvent as (typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> }) | undefined;
    if (!D) { notify('This device has no motion sensor.'); return; }
    // Chromium 155+ may answer 'prompt'; only 'denied' blocks
    try { if ((await D.requestPermission?.()) === 'denied') { notify('Motion sensor access was denied.'); return; } } catch { notify('Motion sensor access was denied.'); return; }
    setPhone(true);
  };
  // A mobile sheet needs the whole width
  if (mobile && panel) return null;
  return (
    <div className="fixed right-2 top-[var(--hud-top)] z-20 flex flex-col items-end gap-1.5">
      {!prefs.compass ? <button type="button" data-testid="compass-open" aria-label="Open compass" className={PILL} onClick={() => setPrefs({ compass: true })}><Compass size={14} className="text-amber-300" />{dir}</button> : (
        <section data-testid="compass-panel" aria-label="Compass" className={FRAME}>
          <div className="flex items-center justify-between"><span className="pl-1 font-semibold tabular-nums">{dir} {Math.round(h)}°</span><CloseBtn small label="Close compass" testid="compass-close" onClick={() => setPrefs({ compass: false })} /></div>
          <button type="button" aria-label="Reset view to north" title="Reset view" onClick={() => engine.resetView()} className="mx-auto mt-1 block cursor-pointer">
            <svg viewBox="-50 -50 100 100" className="size-16 md:size-24"><circle r="47" fill="#0b1324" stroke="#ffffff33" />
              <g transform={`rotate(${-h})`}>{DIRS.map((d, i) => <text key={d} transform={`rotate(${i * 45}) translate(0,-36)`} textAnchor="middle" dominantBaseline="middle" fontSize={i % 2 ? 7 : 11} fill={i ? '#cbd5e1' : '#f87171'} fontWeight="700">{d}</text>)}
                <path d="M0-26 6 0H-6Z" fill="#ef4444" /><path d="M0 26 6 0H-6Z" fill="#e2e8f0" />
                {snap.sky.sunAltitude > -0.8 && <circle r="4" fill="#fbbf24" transform={`rotate(${snap.sky.sunAzimuth}) translate(0,-46)`} />}{snap.sky.moonAltitude > -0.3 && <circle r="3.4" fill="#cbd5e1" transform={`rotate(${snap.sky.moonAzimuth}) translate(0,-46)`} />}</g>
            </svg>
          </button>
          <div className="mt-1 h-1.5 rounded-full" style={{ background: legend[0] }} /><div className="flex justify-between text-[10px] text-slate-400"><span>{legend[1]}</span><span>{legend[2]}</span></div>
        </section>
      )}
      {!prefs.gyro ? <button type="button" data-testid="gyro-open" aria-label="Open gyroscope" className={PILL} onClick={() => setPrefs({ gyro: true })}><Orbit size={14} className="text-sky-300" />Gyro</button> : (
        <section data-testid="gyro-panel" aria-label="Gyroscope" className={FRAME}>
          <div className="flex items-center justify-between"><span className="pl-1 font-semibold">Gyroscope</span><CloseBtn small label="Close gyroscope" testid="gyro-close-panel" onClick={() => { setPrefs({ gyro: false }); setPhone(false); }} /></div>
          <svg viewBox="-50 -50 100 100" className="mx-auto mt-1 block size-16 md:size-24" aria-hidden>
            <circle r="46" fill="none" stroke="#64748b" strokeWidth="3" /><g transform={`rotate(${h})`}><ellipse rx="38" ry={Math.max(5, 38 * Math.cos((snap.settings.tiltDeg * Math.PI) / 180))} fill="#0ea5e922" stroke="#38bdf8" strokeWidth="2.5" /><circle cy={-Math.max(5, 38 * Math.cos((snap.settings.tiltDeg * Math.PI) / 180))} r="3" fill="#f87171" /></g>
            <path d="M0-30V30" stroke="#fbbf24" strokeWidth="2" /><circle r="7" fill="#fbbf24" />
          </svg>
          <p className="text-center text-[10px] tabular-nums text-slate-400">tilt {Math.round(snap.settings.tiltDeg)}°, yaw {Math.round(h)}°</p>
          <Btn wide on={phone} className={cx('mt-1 !px-1 !text-[11px]')} onClick={() => void togglePhone()}>{phone ? 'Tilt to look: on' : 'Tilt to look'}</Btn>
        </section>
      )}
    </div>
  );
}
