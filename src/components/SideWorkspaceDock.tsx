import type { HudProps } from '../types/earth';
import { PANEL, cx } from './hudKit';
import { useDockItems } from './hudDockItems';
export function SideWorkspaceDock(p: HudProps) {
  return <nav data-testid="side-dock" aria-label="Main tools" className={cx(PANEL, 'fixed left-2 top-[var(--hud-top)] z-30 flex w-12 flex-col gap-0.5 p-0.5')}>{useDockItems(p).map((i) => <button key={i.id} type="button" data-testid={i.testid} aria-pressed={i.on} onClick={i.run} className={cx('flex h-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg text-[11px]', i.on ? (i.id === 'radar' ? 'bg-amber-400/20 text-amber-300' : 'bg-sky-500/25 text-sky-200') : 'text-slate-300 hover:bg-white/10')}>{i.icon}{i.label}</button>)}</nav>;
}
