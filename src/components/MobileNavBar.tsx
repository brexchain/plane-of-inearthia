import type { HudProps } from '../types/earth';
import { cx } from './hudKit';
import { useDockItems } from './hudDockItems';
/** The buttons of the mobile bottom bar; IosBottomDock is the frame. */
export function MobileNavBar(p: HudProps) {
  return <nav aria-label="Main tools" className="grid grid-cols-6">{useDockItems(p).map((i) => <button key={i.id} type="button" data-testid={i.testid} aria-pressed={i.on} onClick={i.run} className={cx('flex h-13 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px]', i.on ? (i.id === 'radar' ? 'bg-amber-400/20 text-amber-300' : 'bg-sky-500/25 text-sky-200') : 'text-slate-300')}>{i.icon}{i.label}</button>)}</nav>;
}
