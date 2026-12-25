import type { HudProps } from '../types/earth';
import { MobileNavBar } from './MobileNavBar';
import { PANEL, cx } from './hudKit';
export function IosBottomDock(p: HudProps) {
  return <div data-testid="bottom-dock" className={cx(PANEL, 'fixed inset-x-2 bottom-[calc(6px+var(--sab))] z-30 !rounded-2xl p-0.5')}><MobileNavBar {...p} /></div>;
}
