import type { HudProps } from '../types/earth';
import { Stick } from './hudStick';
/** Control ball: roll it to orbit and tilt the view. */
export function Steuerungskugel({ engine }: HudProps) {
  return <Stick testid="control-ball" label="Control ball: drag to turn the view" size={104} className="!bg-[radial-gradient(circle_at_35%_30%,#7dd3fc55,#0c4a6e88_55%,#020617cc)]" onMove={(_x, _y, dx, dy) => { if (dx || dy) engine.orbit(-dx * 0.9, -dy * 0.7); }}><span className="absolute bottom-1.5 text-[10px] text-slate-300">View</span></Stick>;
}
