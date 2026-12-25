import { formatYear, historicalNameById } from '../data/historicalNames';
import type { CardProps } from '../types/earth';
import { Block, GeoCardShell, GoButtons, LinkList } from './GeoCardShell';
export function HistoryNameCard({ selection: s, engine, onClose }: CardProps) {
  const h = historicalNameById(s.id); if (!h) return <GeoCardShell kind="history" title={s.label} icon="📜" onClose={onClose}><p>No record for this name.</p></GeoCardShell>;
  return (
    <GeoCardShell kind="history" title={h.antique} subtitle={`Today ${h.modern}`} cc={h.cc} onClose={onClose}>
      <Block title="Where the name comes from"><p>{h.etymology}</p></Block>
      <Block title="Names through time">
        <ol className="ml-1 border-l border-amber-300/40">{h.timeline.map((t) => (
          <li key={`${t.year}${t.name}`} className="relative pb-2 pl-4 last:pb-0"><span aria-hidden className="absolute -left-[4.5px] top-1.5 size-2 rounded-full bg-amber-300" />
            <span className="tabular-nums text-amber-200/90">{formatYear(t.year)}</span> <b className="font-serif text-[13px] text-white">{t.name}</b>{t.note && <span className="block text-slate-300">{t.note}</span>}</li>))}</ol>
      </Block>
      <p className="text-[11px] text-slate-400">Early years are approximate or traditional dates.</p>
      <GoButtons engine={engine} at={h} distance={h.type === 'country' ? 60 : 35} /><LinkList items={[{ label: 'Wikipedia', url: `https://en.wikipedia.org/wiki/${encodeURIComponent(h.wiki.replace(/ /g, '_'))}`, kind: 'info' }]} />
    </GeoCardShell>
  );
}
