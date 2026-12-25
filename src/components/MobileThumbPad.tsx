import type { HudProps } from '../types/earth';
import { Stick } from './hudStick';
/** Steers whatever settings.steerTarget says: the observer or the map camera. */
export function MobileThumbPad({ engine, snap }: HudProps) {
  const npc = snap.settings.steerTarget === 'npc';
  return (
    <div className="flex flex-col items-center gap-1.5">
      <button type="button" onClick={() => engine.setSettings({ steerTarget: npc ? 'camera' : 'npc' })} className="pointer-events-auto h-8 cursor-pointer rounded-full border border-white/15 bg-slate-950/80 px-3 text-[11px] text-slate-100" aria-label="Switch steering target">{npc ? 'Moving observer' : 'Moving map'}</button>
      <Stick testid="thumb-pad" label={npc ? 'Move the observer' : 'Move the map'} size={104} onMove={(x, y) => engine.steer(x, y)}><span className="absolute top-1.5 text-[10px] text-slate-300">N</span></Stick>
    </div>
  );
}
