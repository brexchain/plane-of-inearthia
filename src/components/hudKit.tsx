/** Shared HUD state and primitives (Agent 5). */
import { Check, X } from 'lucide-react';
import { motion } from 'motion/react';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useSwipeAway } from '../hooks/useSwipeAway';

export type DockState = 'open' | 'min' | 'closed';
export type PanelId = 'drawer' | 'flight' | 'race' | 'radar' | 'tour';
export interface HudPrefs { bar: DockState; strip: DockState; compass: boolean; gyro: boolean; steer: boolean }
export const DEFAULT_PREFS: HudPrefs = { bar: 'open', strip: 'open', compass: false, gyro: false, steer: false };
export interface HudUi {
  prefs: HudPrefs; setPrefs: (p: Partial<HudPrefs>) => void;
  panel: PanelId | null; setPanel: (p: PanelId | null) => void;
  menu: string | null; setMenu: (m: string | null) => void;
  notify: (msg: string) => void; mobile: boolean;
}
export const HudUiContext = createContext<HudUi | null>(null);
export function useHudUi(): HudUi { const c = useContext(HudUiContext); if (!c) throw new Error('HudUiContext missing'); return c; }

export const PANEL = 'bg-slate-950/80 backdrop-blur-md border border-white/10 rounded-xl shadow-xl shadow-black/40';
export const cx = (...c: (string | false | null | undefined)[]): string => c.filter(Boolean).join(' ');
export const flag = (cc: string): string => (/^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 127397 + c.charCodeAt(0))) : '🌊');
export const fmtLat = (v: number): string => `${Math.abs(v).toFixed(1)}°${v >= 0 ? 'N' : 'S'}`;
export const fmtLon = (v: number): string => `${Math.abs(v).toFixed(1)}°${v >= 0 ? 'E' : 'W'}`;
export const fmtKm = (v: number): string => `${Math.round(v).toLocaleString('en-US')} km`;
export const fmtMeters = (m: number): string => (Math.abs(m) >= 1e6 ? `${Math.round(m / 1000).toLocaleString('en-US')} km` : Math.abs(m) >= 10000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m).toLocaleString('en-US')} m`);
export const fmtUtc = (ms: number): string => { const d = new Date(ms); return Number.isNaN(d.getTime()) ? '—' : `${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })} ${d.toISOString().slice(11, 16)}`; };

export function Btn({ on, tone, wide, className, children, ...p }: { on?: boolean; tone?: 'amber' | 'red' | 'green' | 'crimson'; wide?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-pressed={on} {...p} className={cx('h-8 min-w-8 shrink-0 inline-flex items-center justify-center gap-1 rounded-lg px-2 text-[12px] font-medium whitespace-nowrap border transition-colors disabled:opacity-40 cursor-pointer',
      tone === 'red' ? 'border-red-400/40 bg-red-500/20 text-red-200 hover:bg-red-500/40'
        : tone === 'crimson' ? 'border-red-300/70 bg-red-500 text-white hover:bg-red-400 font-semibold'
          : tone === 'green' ? 'border-emerald-300/70 bg-emerald-500 text-slate-950 hover:bg-emerald-400 font-semibold'
            : tone === 'amber' ? 'border-amber-300/60 bg-amber-400 text-slate-950 hover:bg-amber-300'
              : on ? 'border-sky-400/60 bg-sky-500/30 text-sky-100' : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/15', wide && 'w-full', className)}>{children}</button>
  );
}
export function CloseBtn({ onClick, label, testid, small }: { onClick: () => void; label: string; testid?: string; small?: boolean }) {
  return <button type="button" aria-label={label} data-testid={testid} onClick={onClick} className={cx('shrink-0 grid place-items-center rounded-lg bg-red-600 text-white hover:bg-red-500 cursor-pointer', small ? 'size-7' : 'size-8')}><X size={15} /></button>;
}
export function Toggle({ on, onChange, children, hint, testid }: { on: boolean; onChange: (v: boolean) => void; children: ReactNode; hint?: string; testid?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} title={hint} data-testid={testid} onClick={() => onChange(!on)} className="flex w-full min-h-9 items-center justify-between gap-2 rounded-lg px-2 text-left text-[12px] text-slate-200 hover:bg-white/5 cursor-pointer">
      <span className="min-w-0">{children}</span>
      <span className={cx('relative h-5 w-9 shrink-0 rounded-full border transition-colors', on ? 'border-sky-300/60 bg-sky-500' : 'border-white/10 bg-white/15')}>
        <span className={cx('absolute top-0.5 grid size-3.5 place-items-center rounded-full bg-white text-sky-700 transition-all', on ? 'left-[18px]' : 'left-0.5')}>
          {on && <Check size={10} strokeWidth={3} />}
        </span>
      </span>
    </button>
  );
}
export function Choices<T extends string | null>({ value, options, onChange, cols = 2 }: { value: T; options: readonly { id: T; label: string }[]; onChange: (v: T) => void; cols?: 1 | 2 | 3 }) {
  return <div className={cx('grid gap-1', cols === 1 ? 'grid-cols-1' : cols === 2 ? 'grid-cols-2' : 'grid-cols-3')}>{options.map((o) => <Btn key={String(o.id)} on={o.id === value} onClick={() => onChange(o.id)} className="!whitespace-normal leading-tight">{o.label}</Btn>)}</div>;
}
export const SectionTitle = ({ children }: { children: ReactNode }) => <h3 className="px-1 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-sky-300/90">{children}</h3>;

/** Button in a scrolling row whose panel is `fixed` below the header, so the row's overflow never clips it. */
export function Dropdown({ name, label, ariaLabel, testid, width = 220, children, on }: { name: string; label: ReactNode; ariaLabel: string; testid: string; width?: number; children: ReactNode; on?: boolean }) {
  const { menu, setMenu } = useHudUi(), open = menu === name, box = useRef<HTMLDivElement>(null), [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const place = (): void => {
      const b = box.current?.getBoundingClientRect(), h = document.querySelector('[data-testid="top-bar"]')?.getBoundingClientRect(); if (!b) return;
      setPos({ left: Math.max(8, Math.min(b.left, innerWidth - Math.min(width, innerWidth - 16) - 8)), top: (h?.bottom ?? b.bottom) + 4 });
    };
    place(); addEventListener('resize', place); return () => removeEventListener('resize', place);
  }, [open, width]);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent): void => { if (!box.current?.contains(e.target as Node)) setMenu(null); }, esc = (e: KeyboardEvent): void => { if (e.key === 'Escape') setMenu(null); };
    addEventListener('pointerdown', out, true); addEventListener('keydown', esc); return () => { removeEventListener('pointerdown', out, true); removeEventListener('keydown', esc); };
  }, [open, setMenu]);
  return (
    <div ref={box} className="shrink-0">
      <Btn on={open || on} data-testid={testid} aria-label={ariaLabel} aria-expanded={open} aria-pressed={undefined} onClick={() => setMenu(open ? null : name)}>{label}<span className="text-[9px] opacity-60">▾</span></Btn>
      {open && pos && (
        <div data-testid={`menu-${name}`} className="fixed z-50 overflow-y-auto overscroll-contain rounded-xl border border-white/15 bg-slate-950/95 p-2 text-[12px] shadow-2xl shadow-black/60"
          style={{ left: pos.left, top: pos.top, width: `min(${width}px, calc(100vw - 16px))`, maxHeight: `calc(100dvh - ${pos.top}px - 12px)` }}>{children}</div>
      )}
    </div>
  );
}
/** Bottom sheet on mobile, left column on desktop. */
export function Sheet({ title, testid, onClose, children }: { title: string; testid: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), swipe = useSwipeAway(ref, onClose), { mobile } = useHudUi();
  useEffect(() => { const esc = (e: KeyboardEvent): void => { if (e.key === 'Escape') onClose(); }; addEventListener('keydown', esc); return () => removeEventListener('keydown', esc); }, [onClose]);
  return (
    <motion.div ref={ref} data-testid={testid} role="dialog" aria-label={title} initial={mobile ? { y: 60, opacity: 0 } : { x: -30, opacity: 0 }} animate={{ x: 0, y: 0, opacity: 1 }} transition={{ duration: 0.18 }} className="hud-sheet flex flex-col rounded-2xl border border-white/10 bg-slate-950/90 backdrop-blur-md shadow-2xl shadow-black/60">
      <div {...(mobile ? swipe : {})} className="relative flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
        {mobile && <span className="absolute left-1/2 top-1 h-1 w-9 -translate-x-1/2 rounded-full bg-white/25" />}
        <h2 className="text-[13px] font-semibold text-slate-100">{title}</h2><CloseBtn onClick={onClose} label={`Close ${title}`} testid={`${testid}-close`} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">{children}</div>
    </motion.div>
  );
}
