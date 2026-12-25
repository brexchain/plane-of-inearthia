import { ExternalLink, Magnet, X } from 'lucide-react';
import type { CardProps, MagneticPreset } from '../types/earth';
const NAMES: Record<MagneticPreset, string> = { twoRing: 'Two-ring field', equatorRing: 'Equator ring', fourPoleDielectric: 'Four-pole dielectric', planeOfInertia: 'Plane of inertia', birkelandHelix: 'Birkeland helix', doubleTorusCell: 'Double torus cell', kobayashiOuterRing: 'Outer ring (map lore)' };
const ROWS: readonly (readonly [string, string, string])[] = [
  ['Field strength', '25–65 µT at the surface', '8.33 T in the main dipoles (design)'], ['Shape', 'Mostly dipole, tilted about 10°', '1232 dipoles bend, 392 main quadrupoles focus'],
  ['Size', '≈ 40 000 km around', '26.7 km ring, 50–175 m underground'], ['Current', 'Convection in the liquid outer core', '≈ 11 850 A in superconducting coils at 1.9 K'], ['Direction', 'Steady; reverses over geological time', 'Steady (DC) during a run; ramped between runs'],
];
export function CernLhcCard({ engine, snap, onClose }: CardProps) {
  const { magneticPreset: p, magneticCurrent: cur } = snap.settings;
  return (
    <section data-testid="cern-card" aria-label="CERN Large Hadron Collider" className="pointer-events-auto relative w-[min(23rem,calc(100vw-16px))] max-h-[60vh] overflow-y-auto no-scrollbar rounded-xl border border-white/10 bg-slate-950/85 p-3 text-[12px] leading-snug text-slate-200 backdrop-blur">
      <button type="button" aria-label="Close CERN card" onClick={onClose} className="absolute right-1 top-1 grid size-9 place-items-center rounded-lg text-red-400 hover:bg-white/10"><X size={18} /></button>
      <h2 className="flex items-center gap-2 pr-9 text-[13px] font-semibold text-amber-200"><Magnet size={15} />CERN LHC vs. Earth’s field</h2>
      <p className="mt-1 text-slate-400">Geneva, 46.23° N 6.05° E. Both guide charged particles with magnets, at very different strength and scale.</p>
      <table className="mt-2 w-full border-collapse text-left"><thead><tr className="text-[11px] text-slate-400"><th className="pb-1 font-medium"><span className="sr-only">Property</span></th><th className="pb-1 pr-2 font-medium">Earth</th><th className="pb-1 font-medium">LHC</th></tr></thead>
        <tbody>{ROWS.map(([k, a, b]) => <tr key={k} className="border-t border-white/10 align-top"><th className="py-1 pr-2 font-medium text-sky-200">{k}</th><td className="py-1 pr-2">{a}</td><td className="py-1">{b}</td></tr>)}</tbody></table>
      <div className="mt-2 flex items-center gap-2">
        <span className="text-slate-400">Flow lines</span>
        {(['DC', 'AC'] as const).map((c) => <button key={c} type="button" aria-pressed={cur === c} onClick={() => engine.setSettings({ magneticCurrent: c })} className={`h-8 rounded-lg px-3 font-semibold ${cur === c ? 'bg-sky-500 text-slate-950' : 'bg-white/10'}`}>{c}</button>)}
      </div>
      <p className="mt-2 text-slate-400">{p ? `“${NAMES[p]}” is an illustrative preset` : 'The presets are illustrative'}: it is not a model of the measured geomagnetic field.</p>
      <a href="https://home.cern/science/accelerators/large-hadron-collider" target="_blank" rel="noreferrer" className="mt-2 inline-flex h-8 items-center gap-1.5 text-sky-300 underline-offset-2 hover:underline"><ExternalLink size={13} />The Large Hadron Collider at CERN</a>
    </section>
  );
}
