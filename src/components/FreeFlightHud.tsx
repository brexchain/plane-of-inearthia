/** Thin HUD for GTAiroplane 6: telemetry, camera switcher, touch controls, gyro pill, quests and badges. */
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { Award, ChevronsUp, Map as MapIcon, Maximize, Minus, Navigation, Pause, Play, Plus, RotateCcw, Smartphone, Volume2, VolumeX, Wind, X } from 'lucide-react';
import { AIRCRAFT, BADGES, LANDMARKS, QUESTS } from '../data/flightCatalog';
import { jetWindAt } from '../engine/jetStreamData';
import { AIRCRAFT_IDS, FLIGHT_CAMERAS, type FlightCamera, type FlightStart, type HudProps, type IEarthEngine, type QuestCategory } from '../types/earth';
import { requestGyroPermission, useMobileFlightGyro } from '../hooks/useMobileFlightGyro';
import { CameraTiltCard, FlightMiniMapCard } from './FlightSidePanel';

const isTouch = (): boolean => matchMedia('(pointer: coarse)').matches;
const isNarrow = (): boolean => matchMedia('(max-width: 767px)').matches;
/** Call inside a click: permission and fullscreen both need the user gesture. */
export function launchFlight(engine: IEarthEngine, start: FlightStart): void {
  if (isTouch()) void requestGyroPermission().catch(() => undefined);
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) void document.documentElement.requestFullscreen().catch(() => undefined);
  engine.startFlight(start);
}
const CAMERA_LABEL: Record<FlightCamera, string> = { chase: 'Chase', cockpit: 'Cockpit', belly: 'Belly', overhead: 'Overhead' };
const panel = 'bg-slate-950/75 backdrop-blur border border-white/10 rounded-xl';
const btn = 'pointer-events-auto grid place-items-center h-9 min-w-9 px-1 text-slate-100 hover:bg-white/10 rounded-lg active:scale-95 transition';

const KEYS: Record<string, readonly ['steer' | 'pitch' | 'throttle', number]> = {
  KeyA: ['steer', -1], ArrowLeft: ['steer', -1], KeyD: ['steer', 1], ArrowRight: ['steer', 1], ArrowUp: ['pitch', -1], ArrowDown: ['pitch', 1],
  KeyW: ['throttle', 1], KeyS: ['throttle', -1], KeyE: ['pitch', 1], KeyQ: ['pitch', -1],
};
function useKeyboard(engine: IEarthEngine): void {
  useEffect(() => {
    const down = new Set<string>();
    const push = (): void => { const v = { steer: 0, pitch: 0, throttle: 0 }; for (const c of down) { const k = KEYS[c]; if (k) v[k[0]] += k[1]; } engine.setControls({ steer: Math.max(-1, Math.min(1, v.steer)), pitch: Math.max(-1, Math.min(1, v.pitch)), throttle: Math.max(-1, Math.min(1, v.throttle)), boost: down.has('Space') || down.has('ShiftLeft') || down.has('ShiftRight') }); };
    const onDown = (e: KeyboardEvent): void => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target instanceof HTMLElement && e.target.matches('input,select,textarea'))) return;
      if (KEYS[e.code] || e.code === 'Space' || e.code.startsWith('Shift')) { e.preventDefault(); if (!down.has(e.code)) { down.add(e.code); push(); } return; }
      if (e.repeat) return; const f = engine.getSnapshot().flight; if (!f) return;
      if (e.code === 'KeyC') engine.flight.cycleCamera(); else if (e.code === 'KeyP') engine.flight.setPaused(!f.paused); else if (e.code === 'KeyM') engine.flight.setMuted(!f.muted); else if (e.code === 'KeyR') engine.resetLook();
    };
    const onUp = (e: KeyboardEvent): void => { if (down.delete(e.code)) push(); };
    const clear = (): void => { if (down.size) { down.clear(); push(); } };
    window.addEventListener('keydown', onDown); window.addEventListener('keyup', onUp); window.addEventListener('blur', clear);
    return () => { window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); window.removeEventListener('blur', clear); };
  }, [engine]);
}

function Stick({ engine }: { engine: IEarthEngine }) {
  const knob = useRef<HTMLDivElement>(null), id = useRef<number | null>(null);
  const move = (e: RPointerEvent<HTMLDivElement>): void => {
    if (id.current !== e.pointerId) return; const r = e.currentTarget.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * 0.75), y = (e.clientY - r.top - R) / (R * 0.75);
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } if (knob.current) knob.current.style.transform = `translate(${x * R * 0.6}px,${y * R * 0.6}px)`; engine.setControls({ steer: x, pitch: y });
  };
  const end = (e: RPointerEvent<HTMLDivElement>): void => { if (id.current !== e.pointerId) return; id.current = null; if (knob.current) knob.current.style.transform = ''; engine.setControls({ steer: 0, pitch: 0 }); };
  return (
    <div role="application" aria-label="Flight stick: drag to steer, pull down to climb" data-testid="flight-stick" className="pointer-events-auto touch-none relative size-32 rounded-full bg-slate-950/45 border border-white/20 grid place-items-center"
      onPointerDown={(e) => { if (id.current !== null) return; id.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); move(e); }} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      <span className="absolute top-1 text-[10px] text-slate-300">dive</span><span className="absolute bottom-1 text-[10px] text-slate-300">climb</span>
      <div ref={knob} className="size-14 rounded-full bg-sky-400/50 border border-sky-200/60" />
    </div>
  );
}
function Hold({ label, onChange, className = '', children }: { label: string; onChange: (on: boolean) => void; className?: string; children: ReactNode }) {
  return <button aria-label={label} className={`pointer-events-auto touch-none select-none size-12 grid place-items-center rounded-full border border-white/20 active:bg-sky-500/60 ${className || 'bg-slate-950/55'}`}
    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); onChange(true); }} onPointerUp={() => onChange(false)} onPointerCancel={() => onChange(false)} onContextMenu={(e) => e.preventDefault()}>{children}</button>;
}
const Stat = ({ k, v }: { k: string; v: string }) => <div className="text-center leading-tight min-w-[52px]"><div className="text-[10px] uppercase tracking-wide text-slate-400">{k}</div><div className="text-[13px] font-semibold tabular-nums whitespace-nowrap">{v}</div></div>;
function Horizon({ pitch, roll }: { pitch: number; roll: number }) {
  return (
    <div aria-label="Artificial horizon" className="relative size-24 rounded-full overflow-hidden border-2 border-slate-700 bg-slate-900">
      <div className="absolute -inset-12" style={{ transform: `rotate(${-roll}deg) translateY(${pitch * 0.9}px)` }}><div className="h-1/2 bg-sky-600" /><div className="h-1/2 bg-amber-900 border-t-2 border-white" /></div>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-0.5 bg-amber-300" />
    </div>
  );
}

export function FreeFlightHud({ engine, snap }: HudProps) {
  const f = snap.flight, gyro = useMobileFlightGyro(engine), [touch] = useState(isTouch), [narrow, setNarrow] = useState(isNarrow), [log, setLog] = useState(false);
  const [tiltOpen, setTiltOpen] = useState(() => !(isTouch() || isNarrow()));
  const [miniOpen, setMiniOpen] = useState(() => !(isTouch() || isNarrow()));
  useKeyboard(engine);
  const { enable } = gyro;
  useEffect(() => {
    const mq = matchMedia('(max-width: 767px)');
    const onChange = (): void => setNarrow(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  useEffect(() => { if (touch) void enable(); }, [touch, enable]);
  useEffect(() => { const h = (): void => { if (document.hidden) engine.flight.setPaused(true); }; document.addEventListener('visibilitychange', h); return () => document.removeEventListener('visibilitychange', h); }, [engine]);
  const { disable } = gyro;
  const exit = useCallback(() => {
    const p = engine.getSnapshot().flight; disable(); engine.stopFlight(); if (p) { engine.setNpc(p); engine.flyTo(p, { distance: 90 }); }
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }, [engine, disable]);
  if (!f) return null;
  const spec = AIRCRAFT[f.aircraft], looked = Math.abs(f.lookYaw) > 1 || Math.abs(f.lookPitch) > 1 || Math.abs(f.zoom - 1) > 0.02, km = (n: number): string => n.toLocaleString('en', { maximumFractionDigits: 0 });
  const inQuest = f.questCategory ? LANDMARKS.filter((l) => l.category === f.questCategory).length : 0;
  return (
    <div data-testid="flight-hud" className="fixed inset-0 z-40 pointer-events-none text-slate-100 text-[12px] select-none">
      <div className="absolute inset-x-2 top-[max(.5rem,env(safe-area-inset-top))] flex flex-col items-center gap-1.5">
        <div className={`${panel} pointer-events-auto flex items-center p-0.5 max-w-full`}>
          <select aria-label="Aircraft" value={f.aircraft} onChange={(e) => { engine.flight.setAircraft(AIRCRAFT_IDS.find((a) => a === e.target.value) ?? 'cessna'); e.target.blur(); }} className="h-9 bg-transparent px-1.5 font-semibold rounded-lg w-[104px] sm:w-auto">
            {AIRCRAFT_IDS.map((a) => <option key={a} value={a} className="bg-slate-900">{AIRCRAFT[a].name}</option>)}
          </select>
          <button className={btn} aria-label={f.paused ? 'Resume' : 'Pause'} onClick={() => engine.flight.setPaused(!f.paused)}>{f.paused ? <Play size={17} /> : <Pause size={17} />}</button>
          <button className={btn} aria-label={f.muted ? 'Unmute' : 'Mute'} onClick={() => engine.flight.setMuted(!f.muted)}>{f.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
          <button data-testid="flight-jets-toggle" className={`${btn} ${snap.settings.showJetStreams ? 'bg-amber-400/25 text-amber-200' : ''}`} aria-label="Toggle Jet Streams wind flow" title="Jet streams & wind flow" onClick={() => engine.setSettings({ showJetStreams: !snap.settings.showJetStreams })}><Wind size={16} /></button>
          <button className={btn} aria-label="Quests and badges" aria-expanded={log} onClick={() => setLog(!log)}><span className="flex items-center gap-1 px-1 tabular-nums"><Award size={17} className="text-amber-300" />{f.discovered}/{f.totalLandmarks}</span></button>
          {!document.fullscreenElement && document.documentElement.requestFullscreen !== undefined && <button className={btn} aria-label="Fullscreen" onClick={() => { void document.documentElement.requestFullscreen().catch(() => undefined); }}><Maximize size={16} /></button>}
          <button className={`${btn} bg-red-600/90 hover:bg-red-500`} aria-label="Exit flight" data-testid="flight-exit" onClick={exit}><X size={18} /></button>
        </div>
        <div role="group" aria-label="Camera view" className={`${panel} pointer-events-auto flex p-0.5`}>
          {FLIGHT_CAMERAS.map((c) => <button key={c} data-testid={`flight-camera-${c}`} aria-pressed={f.camera === c} onClick={() => engine.flight.setCamera(c)} className={`h-8 px-2.5 rounded-lg font-medium ${f.camera === c ? 'bg-sky-500 text-slate-950' : 'hover:bg-white/10'}`}>{CAMERA_LABEL[c]}</button>)}
          <button data-testid="flight-reset-look" aria-label="Reset look" disabled={!looked} onClick={() => engine.resetLook()} className="h-8 px-2 rounded-lg flex items-center gap-1 disabled:opacity-35 hover:bg-white/10"><RotateCcw size={14} /><span className="hidden sm:inline">Reset look</span></button>
        </div>
        {f.toast && <div key={f.toast.id} role="status" data-testid="flight-toast" className={`${panel} px-3 py-1.5 text-center max-w-[300px] ${f.toast.kind === 'badge' ? 'border-amber-300/60' : 'border-emerald-300/50'}`}><div className="font-semibold text-[13px]">{f.toast.title}</div><div className="text-slate-300 text-[11px] leading-snug">{f.toast.body}</div></div>}
        {f.paused && <div className={`${panel} px-4 py-2 font-semibold text-sm`}>Paused</div>}
      </div>

      {/* Right-side Camera Tilt + Flight Mini-Map directly below it */}
      <div className="fixed right-2 top-[max(5.5rem,calc(env(safe-area-inset-top)+5rem))] lg:top-[max(.5rem,env(safe-area-inset-top))] z-30 flex max-h-[calc(100dvh-11rem)] lg:max-h-[calc(100dvh-1rem)] flex-col items-end gap-1.5 overflow-y-auto no-scrollbar pointer-events-none">
        <CameraTiltCard
          tiltDeg={f.tiltDeg}
          onChangeTilt={(deg) => engine.flight.setTilt(deg)}
          open={tiltOpen}
          onToggleOpen={setTiltOpen}
          wide={miniOpen}
        />
        {miniOpen ? (
          <div className="flex flex-col items-end gap-1 pointer-events-none">
            <FlightMiniMapCard engine={engine} snap={snap} mode="freeFlight" />
            {(touch || narrow) && (
              <button
                type="button"
                data-testid="minimap-close"
                onClick={() => setMiniOpen(false)}
                className="pointer-events-auto rounded-full border border-white/15 bg-slate-950/85 px-2.5 py-0.5 text-[10px] text-slate-300 hover:bg-slate-800"
              >
                Hide Mini-Map
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            data-testid="minimap-open"
            onClick={() => setMiniOpen(true)}
            className="pointer-events-auto flex h-8 items-center gap-1 rounded-full border border-white/10 bg-slate-950/85 px-2.5 text-[11px] text-sky-200 backdrop-blur-md hover:bg-slate-800"
          >
            <MapIcon size={13} />Mini-Map
          </button>
        )}
      </div>

      {log && <div className={`${panel} pointer-events-auto absolute left-2 top-24 w-64 max-h-[55vh] overflow-y-auto no-scrollbar p-3 bg-slate-950/90`}>
        <div className="flex items-center justify-between mb-1"><b className="text-[13px]">Landmark quests</b><button className={btn} aria-label="Close quests" onClick={() => setLog(false)}><X size={15} className="text-red-400" /></button></div>
        <div className="flex flex-wrap gap-1 mb-3">{([null, ...Object.keys(QUESTS)] as (QuestCategory | null)[]).map((q) => <button key={q ?? 'all'} aria-pressed={f.questCategory === q} onClick={() => engine.flight.setQuestCategory(q)} className={`h-8 px-2.5 rounded-lg border ${f.questCategory === q ? 'bg-amber-400 text-slate-950 border-amber-300' : 'border-white/15 hover:bg-white/10'}`}>{q ? QUESTS[q].label : 'All'}</button>)}</div>
        <b className="text-[13px]">Badges {f.badges.length}/{BADGES.length}</b>
        <ul className="mt-1 space-y-1">{BADGES.map((b) => { const got = f.badges.includes(b.id); return <li key={b.id} className={`flex gap-2 items-center ${got ? '' : 'opacity-55'}`}><span className={`text-lg ${got ? '' : 'grayscale'}`}>{b.emoji}</span><span className="leading-tight"><span className="font-medium">{b.name}</span><br /><span className="text-[11px] text-slate-400">{got ? 'Earned' : b.hint}</span></span></li>; })}</ul>
      </div>}

      {f.camera === 'cockpit' && !log && <div className={`absolute left-1/2 -translate-x-1/2 ${touch ? 'bottom-60' : 'bottom-28'} flex items-center gap-3 rounded-2xl bg-slate-900/80 border border-slate-600/50 px-4 py-2`}><Horizon pitch={f.pitchDeg} roll={f.rollDeg} /></div>}

      <div className="absolute inset-x-2 bottom-[max(.5rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-2">
        {touch && <div className="w-full flex items-end justify-between px-1">
          <Stick engine={engine} />
          <div className="grid grid-cols-2 gap-2">
            <Hold label="Boost" className="bg-amber-500/70 col-span-2 !w-full !rounded-2xl" onChange={(on) => engine.setControls({ boost: on })}><span className="flex items-center gap-1 font-semibold"><ChevronsUp size={18} />Boost</span></Hold>
            <Hold label="Throttle down" onChange={(on) => engine.setControls({ throttle: on ? -1 : 0 })}><Minus size={20} /></Hold><Hold label="Throttle up" onChange={(on) => engine.setControls({ throttle: on ? 1 : 0 })}><Plus size={20} /></Hold>
          </div>
        </div>}
        {gyro.supported && touch && <div data-testid="gyro-pill" className={`${panel} pointer-events-auto flex items-center p-0.5`}>
          {gyro.active ? <><span className="px-2 flex items-center gap-1.5 font-semibold text-emerald-300"><span className="size-2 rounded-full bg-emerald-400 animate-pulse" />GYRO</span>
            <button data-testid="gyro-zero" className="h-8 px-2.5 rounded-lg hover:bg-white/10" onClick={gyro.calibrate}>Zero</button>
            <button data-testid="gyro-close" aria-label="Turn gyro off" className="size-8 grid place-items-center rounded-lg bg-red-600 hover:bg-red-500" onClick={gyro.disable}><X size={16} /></button></>
            : <button className="h-8 px-2.5 flex items-center gap-1.5" onClick={() => { void gyro.enable(); }}><Smartphone size={14} />{gyro.error ?? 'Gyro off'}</button>}
        </div>}
        <div className={`${panel} px-2 py-1.5 flex items-center gap-1 sm:gap-3 max-w-full`}>
          <Stat k="km/h" v={km(f.speedKmh)} /><Stat k="Altitude" v={f.altitudeM >= 20000 ? `${(f.altitudeM / 1000).toFixed(0)} km` : `${km(f.altitudeM)} m`} /><Stat k="Heading" v={`${Math.round(f.headingDeg) % 360}°`} />
          <Stat k="Throttle" v={`${Math.round(f.throttle * 100)}%${f.boost ? ' ⚡' : ''}`} /><div className="hidden sm:block"><Stat k="Position" v={`${Math.abs(f.lat).toFixed(1)}°${f.lat >= 0 ? 'N' : 'S'} ${Math.abs(f.lon).toFixed(1)}°${f.lon >= 0 ? 'E' : 'W'}`} /></div>
          <div title="Travel over the map is sped up so continents take minutes, not hours"><Stat k="Time ×" v={km(spec.timeCompression)} /></div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] bg-slate-950/60 rounded-lg px-2 py-0.5">
          {f.route && <span className="font-semibold text-rose-300">{f.route.fromIata} → {f.route.toIata}</span>}
          {f.nearest ? <><Navigation size={13} className="text-amber-300 shrink-0" style={{ transform: `rotate(${f.nearest.bearingDeg - f.headingDeg - 45}deg)` }} /><span>{f.nearest.name} · {km(f.nearest.distanceKm)} km{inQuest > 0 && f.questCategory ? ` · ${QUESTS[f.questCategory].label}` : ''}</span></> : <span>All landmarks found</span>}
          {(() => {
            const w = jetWindAt(f.lat, f.lon, f.headingDeg);
            return <span className="border-l border-white/15 pl-1.5 tabular-nums text-sky-200">{w.beltShort} {w.dirLabel} {w.windSpeedKmh} km/h</span>;
          })()}
          <span className="border-l border-white/15 pl-1.5 text-amber-200/90 tabular-nums" data-testid="flight-lod-badge">{snap.vehicleLod.label} · {snap.vehicleLod.maxCities}c/{snap.vehicleLod.maxPeaks}p</span>
        </div>
        {!touch && <div className="text-[11px] text-slate-300 bg-slate-950/50 rounded px-2">A/D steer · ↑/↓ or Q/E pitch · W/S throttle · Space boost · C camera · R reset look · P pause · M mute · drag/wheel to look and zoom</div>}
      </div>
    </div>
  );
}
