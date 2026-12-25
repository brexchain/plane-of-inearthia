import { Eraser } from 'lucide-react';
import type { HudProps } from '../types/earth';
import { Btn, CloseBtn, PANEL, cx, fmtKm } from './hudKit';
export function RulerHud({ engine, snap }: HudProps) {
  if (!snap.settings.rulerActive) return null; const r = snap.ruler, n = r.points.length;
  return (
    <section data-testid="ruler" aria-label="Distance ruler" className={cx(PANEL, 'p-2 text-[12px]')}>
      <div className="flex items-center justify-between gap-1"><h2 className="font-semibold">Ruler <span className="font-normal text-slate-400">{n} {n === 1 ? 'point' : 'points'}</span></h2>
        <span className="flex gap-1"><Btn aria-label="Clear ruler points" disabled={!n} onClick={() => engine.clearRuler()}><Eraser size={14} /></Btn><CloseBtn label="Close ruler" onClick={() => { engine.clearRuler(); engine.setSettings({ rulerActive: false }); }} /></span></div>
      {n < 2 ? <p className="pt-1 text-slate-300">Tap the map to add {n ? 'the next point' : 'the first point'}.</p> : <dl className="grid grid-cols-[1fr_auto] gap-x-2 pt-1 tabular-nums"><dt className="text-slate-400">Great circle</dt><dd className="text-sky-200">{fmtKm(r.greatCircleKm)}</dd><dt className="text-slate-400">Flat chord (map)</dt><dd className="text-amber-200">{fmtKm(r.flatChordKm)}</dd></dl>}
    </section>
  );
}
