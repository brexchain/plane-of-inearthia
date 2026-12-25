import { stationById } from '../data/antarcticaStations';
import { altAz, subSolar } from '../engine/astronomy';
import type { CardProps, LatLon } from '../types/earth';
import { Block, Chips, FactList, GeoCardShell, GoButtons, LinkList, LiveWeather, StatGrid, fmtLL } from './GeoCardShell';

/** Sun at a site for the simulated time: current position plus the day's highest and lowest altitude (no refraction). */
export function SunAtSite({ at, timeMs }: { at: LatLon; timeMs: number }) {
  const sun = subSolar(timeMs), now = altAz(at, sun), hi = 90 - Math.abs(at.lat - sun.lat), lo = Math.abs(at.lat + sun.lat) - 90;
  const state = lo > -0.833 ? 'The Sun does not set: midnight sun.' : hi < -0.833 ? 'The Sun does not rise: polar night.' : 'The Sun rises and sets today.';
  return <Block title="Sun at the simulated time"><StatGrid rows={[['Altitude now', `${now.altitude.toFixed(1)}°`], ['Azimuth now', `${now.azimuth.toFixed(0)}°`], ['Highest today', `${hi.toFixed(1)}°`], ['Lowest today', `${lo.toFixed(1)}°`]]} /><p data-testid="sun-state" className="mt-1">{state}{at.lat < -30 && now.altitude > -0.833 ? ' Seen from here it moves from right to left through the north.' : ''}</p></Block>;
}
export function AntarcticaStationCard({ selection: s, engine, snap, onClose }: CardProps) {
  const a = stationById(s.id); if (!a) return <GeoCardShell kind="antarctica" title={s.label} icon="❄️" onClose={onClose}><p>No record for this station.</p></GeoCardShell>;
  const hot = a.links.filter((l) => l.kind !== 'info'), info = a.links.filter((l) => l.kind === 'info');
  return (
    <GeoCardShell kind="antarctica" title={a.name} subtitle={a.operator} cc={a.cc} onClose={onClose}>
      <LinkList items={hot} />
      <StatGrid rows={[['Position', fmtLL(a)], ['Elevation', `${a.elevationM.toLocaleString('en')} m`], ...(a.hub ? [] : [['Opened', a.opened] as const, ['Crewed', a.season === 'year-round' ? 'All year' : 'Summer only'] as const])]} />
      <FactList items={a.facts} /><Block title="Climate"><p>{a.climate}</p></Block><Block title={a.hub ? 'Role' : 'Research'}><Chips items={a.research} /></Block>
      <SunAtSite at={a} timeMs={snap.timeMs} /><LiveWeather at={a} elevationM={a.elevationM} /><GoButtons engine={engine} at={a} /><LinkList items={info} />
    </GeoCardShell>
  );
}
