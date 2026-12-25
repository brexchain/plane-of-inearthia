/** Race HUD: slim top strip, right-edge cameras, bottom controls. Keyboard and touch input live here; the simulator owns everything else. */
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { ArrowDownToLine, Camera, ChevronLeft, ChevronRight, Compass, Glasses, Moon, Mountain, Pause, Play, RotateCcw, ScanEye, SkipForward, Smartphone, Trophy, X, Zap, type LucideIcon } from 'lucide-react';
import { RACE_TRACKS, getSubRoute, getTrack } from '../data/raceTracks';
import { useMobileFlightGyro } from '../hooks/useMobileFlightGyro';
import { RACE_CAMERAS, type EclipsePhase, type HudProps, type RaceCamera, type RaceSnapshot } from '../types/earth';

const PANEL = 'bg-slate-950/80 backdrop-blur border border-white/10 rounded-xl';
const BTN = `${PANEL} pointer-events-auto grid place-items-center select-none touch-none active:bg-sky-500/40`;
const CAMS: Record<RaceCamera, { label: string; short: string; Icon: LucideIcon }> = {
  high10km: { label: 'High view, 10 km', short: 'High', Icon: Mountain }, chase15m: { label: 'Chase view, 15 m', short: 'Chase', Icon: Camera }, spotter: { label: 'Trackside spotter', short: 'Spot', Icon: ScanEye },
  moon: { label: 'View from far above', short: 'Moon', Icon: Moon }, cockpit: { label: 'Cockpit', short: 'Cockpit', Icon: Glasses }, overhead: { label: 'Overhead', short: 'Top', Icon: ArrowDownToLine },
};
const PHASES: EclipsePhase[] = ['C1', 'BEADS', 'C2', 'MAX', 'C3', 'C4'];
const PHASE_TEXT: Record<EclipsePhase, string> = { C1: 'Partial phase begins', BEADS: 'Baily’s beads', C2: 'Totality begins', MAX: 'Maximum eclipse', C3: 'Totality ends', C4: 'Partial phase ends' };
const nf = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
const fmt = (ms: number): string => `${Math.floor(ms / 60000)}:${((ms / 1000) % 60).toFixed(1).padStart(4, '0')}`;
const ordinal = (n: number): string => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

/** Real vehicle time for the route vs. race time */
function warp(r: RaceSnapshot, cruise: number): string { const f = (r.totalKm / cruise) * 3600 / 85; return f >= 1 ? `time ×${nf.format(f)}` : `slow motion ÷${nf.format(1 / f)}`; }

/** The sky follows the race: real event time for eclipses, otherwise local noon so the track is lit. Restores the user's clock afterwards. */
function useRaceSky({ engine }: HudProps, r: RaceSnapshot): void {
  const base = useRef({ day: 0, lon: 0, last: NaN, prev: 0 }); const key = `${r.trackId}/${r.subRouteId}`;
  useEffect(() => { const s = engine.getSnapshot(), wall = Date.now(); engine.setPlaying(false); return () => { engine.setTime(s.playing ? s.timeMs + (Date.now() - wall) * s.speed : s.timeMs); engine.setPlaying(s.playing); }; }, [engine]);
  useEffect(() => { base.current = { day: r.lat < -40 ? Date.UTC(2026, 11, 21, 12) : r.lat > 40 ? Date.UTC(2026, 5, 21, 12) : Date.UTC(2026, 2, 20, 12), lon: r.lon, last: NaN, prev: r.lon };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when another course is loaded
  }, [key]);
  useEffect(() => {
    const ev = getSubRoute(getTrack(r.trackId), r.subRouteId).event, b = base.current;
    let d = r.lon - b.prev; if (d > 180) d -= 360; if (d < -180) d += 360; b.lon += d; b.prev = r.lon;
    const t = ev ? ev.startMs + (ev.endMs - ev.startMs) * r.progress : b.day - (b.lon - 20) * 240000;
    if (Number.isNaN(b.last) || Math.abs(t - b.last) > (ev ? 20000 : 360000)) { b.last = t; engine.setTime(t); }
  }, [engine, r.trackId, r.subRouteId, r.lon, r.progress]);
}

export function RaceHudOverlay({ engine, snap }: HudProps) {
  return snap.race ? <RaceHud engine={engine} snap={snap} r={snap.race} /> : null;
}

function RaceHud({ engine, snap, r }: HudProps & { r: RaceSnapshot }) {
  const track = getTrack(r.trackId), sub = getSubRoute(track, r.subRouteId), gyro = useMobileFlightGyro(engine), [board, setBoard] = useState(true); useRaceSky({ engine, snap }, r);
  const held = useRef(new Set<string>()), phase = useRef(r.phase); phase.current = r.phase;
  const push = useCallback(() => {
    const h = held.current, on = (...k: string[]): number => (k.some((x) => h.has(x)) ? 1 : 0);
    engine.setControls({ steer: on('ArrowRight', 'KeyD', 'tR') - on('ArrowLeft', 'KeyA', 'tL'), throttle: on('ArrowUp', 'KeyW') - on('ArrowDown', 'KeyS', 'tB'), boost: !!on('Space', 'ShiftLeft', 'ShiftRight', 'tX') });
  }, [engine]);
  const togglePause = useCallback(() => { if (phase.current !== 'finished') engine.race.setPaused(phase.current !== 'paused'); }, [engine]);
  const exit = useCallback(() => { gyro.disable(); engine.setControls({ steer: 0, throttle: 0, boost: false }); engine.stopRace(); }, [engine, gyro]);
  useEffect(() => {
    const h = held.current, keys = /^(Arrow(Left|Right|Up|Down)|Key[WASD]|Space|Shift(Left|Right))$/;
    const down = (e: KeyboardEvent): void => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
      if (keys.test(e.code)) { if (e.code === 'Space' && phase.current === 'finished') return; e.preventDefault(); if (!e.repeat) { h.add(e.code); push(); } return; }
      if (e.repeat) return;
      if (e.code === 'KeyC') engine.race.cycleCamera(); else if (e.code === 'KeyP' || e.code === 'Escape') togglePause(); else if (e.code === 'KeyR') engine.race.restart(); else if (e.code === 'KeyV') engine.resetLook();
    };
    const up = (e: KeyboardEvent): void => { if (h.delete(e.code)) push(); };
    const lost = (): void => { h.clear(); push(); }; const hidden = (): void => { if (document.hidden && phase.current === 'racing') engine.race.setPaused(true); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', lost); document.addEventListener('visibilitychange', hidden);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', lost); document.removeEventListener('visibilitychange', hidden); h.clear(); };
  }, [engine, push, togglePause]);
  const hold = (id: string) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => { e.currentTarget.setPointerCapture(e.pointerId); held.current.add(id); push(); },
    onPointerUp: () => { held.current.delete(id); push(); }, onPointerCancel: () => { held.current.delete(id); push(); }, onLostPointerCapture: () => { if (held.current.delete(id)) push(); }, onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
  });
  const next = (): void => { const i = RACE_TRACKS.findIndex((t) => t.id === r.trackId), t = RACE_TRACKS[(i + 1) % RACE_TRACKS.length]!; engine.startRace({ trackId: t.id, subRouteId: t.subRoutes[0]!.id, difficulty: r.difficulty }); };
  const looked = Math.abs(r.lookYaw) > 1 || Math.abs(r.lookPitch) > 1 || Math.abs(r.zoom - 1) > 0.03, live = r.phase !== 'finished';

  return (
    <div data-testid="race-hud" className="pointer-events-none fixed inset-0 z-40 text-[12px] text-slate-100">
      {/* top strip */}
      <div className="absolute inset-x-2 top-[max(0.5rem,env(safe-area-inset-top))] flex flex-col gap-1">
        <div className={`${PANEL} pointer-events-auto flex h-11 items-center gap-2 px-1.5 md:mx-auto md:w-[720px]`}>
          <button data-testid="race-exit" aria-label="Exit race" onClick={exit} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-red-600/90 hover:bg-red-500"><X size={16} /></button>
          <div className="shrink-0 leading-none"><b className="text-base" style={{ color: track.color }}>{ordinal(r.position)}</b><span className="text-slate-400">/{r.racers.length}</span></div>
          <div className="shrink-0 font-mono leading-tight tabular-nums"><div className="text-[13px]" data-testid="race-time">{fmt(r.timeMs)}</div><div className="text-[10px] text-slate-400">{r.bestMs === null ? 'no record' : `best ${fmt(r.bestMs)}`}</div></div>
          <div className="min-w-0 flex-1 leading-tight"><div className="truncate">{live ? `▸ ${r.nextCheckpoint}` : 'Finished'}</div><div className="truncate text-[10px] text-slate-400">{track.icon} {sub.name} · {r.checkpointIndex}/{r.checkpointCount}</div></div>
          <button aria-label={r.phase === 'paused' ? 'Resume' : 'Pause'} data-testid="race-pause" onClick={togglePause} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/10 hover:bg-white/20">{r.phase === 'paused' ? <Play size={16} /> : <Pause size={16} />}</button>
        </div>
        <div className="relative h-2.5 w-full rounded-full border border-white/10 bg-slate-950/70 md:mx-auto md:w-[720px]" role="progressbar" aria-label="Race progress" aria-valuenow={Math.round(r.progress * 100)}>
          <div className="absolute inset-y-0 left-0 rounded-full opacity-40" style={{ width: `${r.progress * 100}%`, background: track.color }} />
          {r.racers.map((x) => <i key={x.id} className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${x.isPlayer ? 'z-10 h-3.5 w-3.5 border-2 border-white' : 'h-2 w-2'}`} style={{ left: `${1.5 + x.progress * 97}%`, background: x.color }} />)}
        </div>
        {r.eclipsePhase && <div data-testid="race-eclipse" className="flex items-center gap-1 self-start md:self-center" title="The contact phases are compressed into one run">
          {PHASES.map((p) => <span key={p} className={`rounded px-1 py-0.5 text-[10px] font-semibold ${p === r.eclipsePhase ? 'bg-amber-400 text-slate-950' : 'bg-slate-950/70 text-slate-400'}`}>{p}</span>)}<span className="hidden text-[11px] text-amber-200 sm:inline">{PHASE_TEXT[r.eclipsePhase]}</span></div>}
        {r.fact && live && r.phase !== 'paused' && <div data-testid="race-fact" className={`${PANEL} w-[calc(100%-3.25rem)] px-2.5 py-1.5 text-[11px] leading-snug text-slate-200 md:mt-1 md:w-80`}><span className="mr-1 text-amber-300">◆</span>{r.fact}</div>}
      </div>

      {board && live && <div className={`${PANEL} pointer-events-auto absolute left-2 top-48 hidden w-40 p-2 lg:block`}>
        <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">Standings<button aria-label="Hide standings" onClick={() => setBoard(false)} className="text-red-400"><X size={14} /></button></div>
        {r.racers.map((x, i) => <div key={x.id} className={`flex items-center gap-1.5 py-0.5 ${x.isPlayer ? 'font-bold' : ''}`}><span className="w-3 text-slate-400">{i + 1}</span><i className="h-2 w-2 rounded-full" style={{ background: x.color }} />{x.name}<span className="ml-auto text-[10px] tabular-nums text-slate-400">{Math.round(x.progress * 100)}%</span></div>)}
      </div>}

      {/* cameras */}
      <div className="absolute right-2 top-28 flex flex-col gap-1 md:top-1/2 md:-translate-y-1/2">
        {RACE_CAMERAS.map((c) => { const { Icon, label, short } = CAMS[c]; return <button key={c} data-testid={`race-camera-${c}`} aria-label={label} title={label} aria-pressed={r.camera === c} onClick={() => engine.race.setCamera(c)} className={`${PANEL} pointer-events-auto grid h-10 w-10 place-items-center md:flex md:h-9 md:w-24 md:justify-start md:gap-2 md:px-2 ${r.camera === c ? '!border-sky-400 !bg-sky-600/70' : 'hover:bg-white/10'}`}><Icon size={16} /><span className="hidden md:inline">{short}</span></button>; })}
        {looked && <button data-testid="race-reset-look" aria-label="Reset look" onClick={() => engine.resetLook()} className={`${BTN} h-10 w-10 text-amber-300 md:w-24`}><RotateCcw size={16} /></button>}
      </div>

      {/* bottom */}
      {live && <div className="absolute inset-x-2 bottom-[max(0.75rem,env(safe-area-inset-bottom))] flex items-end justify-between gap-2">
        <div className="flex gap-2 max-md:visible md:invisible md:pointer-coarse:visible">
          <button aria-label="Steer left" data-testid="race-left" {...hold('tL')} className={`${BTN} h-16 w-14`}><ChevronLeft size={28} /></button><button aria-label="Steer right" data-testid="race-right" {...hold('tR')} className={`${BTN} h-16 w-14`}><ChevronRight size={28} /></button>
        </div>
        <div className="flex min-w-0 flex-col items-center gap-1.5">
          <GyroPill gyro={gyro} active={r.gyroActive} />
          <div className={`${PANEL} w-28 px-2 py-1 text-center md:w-80`}>
            <div className="font-mono text-[13px] font-bold tabular-nums">{r.speedKmh > 1e6 ? `${nf.format(r.speedKmh / 3600)} km/s` : `${nf.format(r.speedKmh)} km/h`}</div>
            <div className="truncate text-[10px] text-slate-400">{nf.format(r.distanceKm)}<span className="hidden md:inline"> / {nf.format(r.totalKm)} {track.metric}</span><span className="md:hidden"> km</span></div>
            <div className="hidden truncate text-[10px] text-slate-400 md:block">{track.vehicleName} · {warp(r, track.cruiseKmh)} · <span className="text-amber-200/90" data-testid="race-lod-badge">{snap.vehicleLod.label}</span></div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10" title="Boost"><div className={`h-full ${r.boosting ? 'bg-amber-300' : 'bg-sky-400'}`} style={{ width: `${r.boostCharge * 100}%` }} /></div>
          </div>
        </div>
        <div className="flex gap-2 max-md:visible md:invisible md:pointer-coarse:visible">
          <button aria-label="Brake" data-testid="race-brake" {...hold('tB')} className={`${BTN} h-16 w-11 text-[11px]`}>Brake</button><button aria-label="Boost" data-testid="race-boost" {...hold('tX')} className={`${BTN} h-16 w-16 !bg-amber-500/60 active:!bg-amber-400`}><Zap size={26} /></button>
        </div>
      </div>}

      {r.phase === 'countdown' && <div className="absolute inset-0 grid place-items-center"><div className="text-center"><div data-testid="race-countdown" className="text-8xl font-black drop-shadow-[0_4px_20px_rgba(0,0,0,.9)]" style={{ color: track.color }}>{r.countdown || 'GO'}</div>
        <div className={`${PANEL} mt-2 px-3 py-1.5`}><b>{track.name}</b> · {sub.name}{sub.note && <div className="max-w-64 text-[11px] text-slate-300">{sub.note}</div>}<div className="text-[11px] text-slate-400">{track.id === 'eclipse-chase' ? 'The sky runs at the real event time' : 'The Sun follows you, so the track stays lit'}</div><div className="hidden text-[11px] text-slate-400 md:block">←→ steer · ↑↓ speed · Space boost · C camera · P pause · drag to look</div></div></div></div>}
      {r.phase === 'paused' && <Dialog title="Paused" testid="race-paused"><Action onClick={togglePause} primary Icon={Play}>Resume</Action><Action onClick={() => engine.race.restart()} Icon={RotateCcw}>Restart</Action><Action onClick={exit} Icon={X}>Exit</Action></Dialog>}
      {!live && <Dialog title={r.isNewRecord ? 'New record!' : `${ordinal(r.position)} place`} testid="race-finish" top={<>
        <Trophy className="mx-auto" size={34} style={{ color: r.position === 1 ? '#fbbf24' : r.position === 2 ? '#cbd5e1' : r.position === 3 ? '#d97706' : '#475569' }} />
        <div className="font-mono text-3xl font-bold tabular-nums">{fmt(r.timeMs)}</div>
        <div className="text-slate-400">{r.isNewRecord ? `${ordinal(r.position)} place` : r.bestMs !== null ? `Best ${fmt(r.bestMs)}` : ''} · {track.name}, {sub.name} · {r.difficulty} · {nf.format(r.totalKm)} {track.metric}</div>
      </>}><Action testid="race-retry" onClick={() => engine.race.restart()} primary Icon={RotateCcw}>Retry</Action><Action testid="race-next" onClick={next} Icon={SkipForward}>Next track</Action><Action onClick={exit} Icon={X}>Exit</Action></Dialog>}
    </div>
  );
}

function GyroPill({ gyro, active }: { gyro: ReturnType<typeof useMobileFlightGyro>; active: boolean }) {
  if (!gyro.supported) return null;
  return <div data-testid="gyro-pill" className={`${PANEL} pointer-events-auto max-md:flex hidden items-center overflow-hidden pointer-coarse:flex`}>
    <button onClick={() => { if (!gyro.active) void gyro.enable(); }} aria-pressed={gyro.active} aria-label="Gyroscope steering" className={`flex h-9 items-center gap-1 px-2 text-[11px] font-semibold ${gyro.active && active ? 'text-emerald-300' : ''}`}><Smartphone size={14} />GYRO</button>
    {gyro.active && <><button data-testid="gyro-zero" onClick={gyro.calibrate} className="flex h-9 items-center gap-1 border-l border-white/10 px-2 text-[11px]"><Compass size={13} />Zero</button><button data-testid="gyro-close" aria-label="Turn gyroscope off" onClick={gyro.disable} className="grid h-9 w-9 place-items-center bg-red-600/90"><X size={15} /></button></>}
    {gyro.error && !gyro.active && <span className="max-w-24 border-l border-white/10 px-1.5 text-[10px] leading-tight text-amber-300">{gyro.error}</span>}
  </div>;
}
function Dialog({ title, testid, top, children }: { title: string; testid: string; top?: ReactNode; children: ReactNode }) {
  return <div className="absolute inset-0 grid place-items-center bg-slate-950/40"><div data-testid={testid} role="dialog" aria-label={title} className={`${PANEL} pointer-events-auto w-[min(92vw,360px)] space-y-2 p-4 text-center`}>{top}<h2 className="text-lg font-bold">{title}</h2><div className="flex justify-center gap-2">{children}</div></div></div>;
}
function Action({ onClick, Icon, children, primary, testid }: { onClick: () => void; Icon: LucideIcon; children: ReactNode; primary?: boolean; testid?: string }) {
  return <button data-testid={testid} onClick={onClick} className={`flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 font-semibold ${primary ? 'bg-sky-500 text-slate-950 hover:bg-sky-400' : 'bg-white/10 hover:bg-white/20'}`}><Icon size={15} />{children}</button>;
}
