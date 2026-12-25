import { findDisaster } from '../data/disasters';
import type { CardProps } from '../types/earth';
import { Facts, LayerCard, Links, Stats, fmtLatLon } from './LayerCard';
const ICON = { earthquake: '〰️', volcano: '🌋', storm: '🌀', impact: '☄️' } as const;
export function DisasterDetailCard({ selection, onClose }: CardProps) {
  const d = findDisaster(selection.id); if (!d) return null;
  const when = d.timeMs === undefined ? d.date : `${new Date(d.timeMs).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  return (
    <LayerCard kind="disaster" icon={ICON[d.type]} title={d.name} subtitle={fmtLatLon(d.lat, d.lon)} badge={d.live ? { text: 'Live USGS feed, last 7 days', tone: 'live' } : { text: 'Historic event', tone: 'past' }} onClose={onClose}>
      <Stats rows={[['Date', when], ['Strength', d.magnitude], ...(d.depthKm === undefined ? [] : [['Depth', `${d.depthKm.toFixed(0)} km`] as [string, string]])]} />
      <p className="text-slate-300">{d.impact}</p>
      <Facts items={d.facts} /><Links items={d.links} />
    </LayerCard>
  );
}
