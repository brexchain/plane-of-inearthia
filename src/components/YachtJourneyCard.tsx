import { useMemo } from 'react';
import { recordsFor } from '../data/worldRecords';
import { YACHT_VOYAGES } from '../data/yachts';
import { pathLengthKm, smoothPath } from '../engine/layerKit';
import type { CardProps } from '../types/earth';
import { Facts, LayerCard, Links, Stats, fmtKm } from './LayerCard';
export function YachtJourneyCard({ selection, onClose }: CardProps) {
  const y = YACHT_VOYAGES.find((v) => v.id === selection.id), km = useMemo(() => (y ? pathLengthKm(smoothPath(y.track, 8)) : 0), [y]); if (!y) return null;
  return (
    <LayerCard kind="yacht" icon="⛵" title={y.title} subtitle={`${y.boat} · ${y.skipper}`} badge={{ text: `Finished ${y.finished} · approximate track`, tone: 'past' }} onClose={onClose}>
      <p className="text-slate-300">{y.route}</p>
      <Stats rows={[['Time', y.time], ['Crew', y.crew], ['Drawn course', `≈ ${fmtKm(km)}`], ['Average on it', `≈ ${(km / 1.852 / (y.days * 24)).toFixed(1)} kn`]]} />
      <Facts items={y.facts} />
      <details className="rounded-md bg-white/5 px-2 py-1"><summary className="min-h-8 cursor-pointer py-1.5 text-slate-300">Other sailing records</summary><Facts items={recordsFor('sailing').map((r) => `${r.title}: ${r.value}`)} /></details>
      <p className="mt-2 text-[11px] text-slate-400">The boat on the map sails in compressed time along a schematic line, not a GPS log.</p>
      <Links items={y.links} />
    </LayerCard>
  );
}
