import { Plane, Square, X } from 'lucide-react';
import { blockTime } from './layerFormat';
import { flatChordKm, greatCircleKm } from '../engine/projection';
import type { HudProps } from '../types/earth';
import { fmtKm } from './LayerCard';
/** Active multi-stop route: legs with both distances, fly/stop and clear. Renders nothing without a route. */
export function CityPairFlightHud({ engine, snap }: HudProps) {
  const r = snap.route; if (!r || snap.mode !== 'explore') return null;
  return (
    <section data-testid="route-hud" aria-label="Route" className="w-full rounded-xl border border-white/10 bg-slate-950/80 p-2.5 text-[12px] text-slate-200 backdrop-blur">
      <div className="flex items-center gap-1.5">
        <h2 className="min-w-0 flex-1 truncate text-[13px] font-semibold text-white">{r.points[0]!.name} → {r.points[r.points.length - 1]!.name}</h2>
        <button type="button" onClick={() => engine.flyRoute(!r.flying)} className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-sky-500/25 px-2.5 text-sky-100 hover:bg-sky-500/40">{r.flying ? <><Square size={13} />Stop</> : <><Plane size={13} />Fly</>}</button>
        <button type="button" onClick={() => engine.setRoute(null)} aria-label="Clear route" className="grid size-9 place-items-center rounded-lg bg-red-600/80 text-white hover:bg-red-500"><X size={16} /></button>
      </div>
      <div className="my-2 h-1 overflow-hidden rounded bg-white/10"><div className="h-full bg-amber-400" style={{ width: `${r.progress * 100}%` }} /></div>
      <div className="max-h-32 overflow-y-auto"><table className="w-full tabular-nums"><thead><tr className="text-left text-[11px] text-slate-400"><th className="font-normal">Leg</th><th className="whitespace-nowrap pl-2 text-right font-normal">Great circle</th><th className="whitespace-nowrap pl-2 text-right font-normal">Flat chord</th></tr></thead><tbody>
        {r.points.slice(1).map((p, i) => { const a = r.points[i]!; return <tr key={i}><td className="max-w-0 w-full truncate pr-1">{a.name} → {p.name}</td><td className="whitespace-nowrap pl-1 text-right text-sky-200">{fmtKm(greatCircleKm(a, p))}</td><td className="whitespace-nowrap pl-2 text-right text-amber-200">{fmtKm(flatChordKm(a, p))}</td></tr>; })}
      </tbody></table></div>
      <p className="mt-1 border-t border-white/10 pt-1 tabular-nums">Total <b className="text-sky-200">{fmtKm(r.greatCircleKm)}</b> vs <b className="text-amber-200">{fmtKm(r.flatChordKm)}</b> · about {blockTime(r.greatCircleKm)} by jet</p>
      <p className="text-[11px] text-slate-400">Real flight times match the great circle; the chord is the straight line on the disk projection.</p>
    </section>
  );
}
