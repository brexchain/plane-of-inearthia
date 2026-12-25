/** Detail card for places, peaks, rivers, wildlife spots, pyramids, cables, Kobayashi map lore and bare map points. */
import { countryNotes } from '../data/geoCountryNotes';
import { KOBAYASHI_LANDS } from '../data/kobayashiLands';
import { nearestPlace } from '../data/places';
import { pyramidById } from '../data/pyramids';
import { SUBSEA_CABLES } from '../data/subseaCables';
import { OCEAN_CURRENTS, TRENCHES } from '../engine/bathymetryFlow';
import { geoFeature } from '../data/worldGeography';
import { elevationM } from '../engine/elevation';
import { greatCircleKm } from '../engine/projection';
import type { CardProps, GeoFeature } from '../types/earth';
import { Block, Chips, FactList, GeoCardShell, GoButtons, LinkList, LiveWeather, StatGrid, fmtLL } from './GeoCardShell';

const m = (v: number): string => `${Math.round(v).toLocaleString('en')} m`;
const localTime = (ms: number, tz: string): string | null => { try { return new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(ms); } catch { return null; } };
const KIND_LABEL = { place: 'City', peak: 'Mountain', river: 'River', wildlife: 'Wildlife spot' } as const;

function FeatureCard({ f, engine, snap, onClose }: CardProps & { f: GeoFeature }) {
  const notes = f.wildlife && f.food ? undefined : countryNotes(f.cc), typical = f.kind === 'place' ? notes : undefined, place = f.country.split(' / ')[0];
  const rows: [string, string][] = [[f.kind === 'river' ? 'Marked point' : 'Position', fmtLL(f)]];
  if (f.elevationM !== undefined) rows.push([f.kind === 'peak' ? 'Summit' : 'Elevation', m(f.elevationM)]);
  if (f.population) rows.push(['Population (city, approx.)', f.population.toLocaleString('en')]);
  const t = f.tz ? localTime(snap.timeMs, f.tz) : null; if (t) rows.push(['Local time', t]);
  const live = f.links.filter((l) => l.kind === 'webcam' || l.kind === 'live'), rest = f.links.filter((l) => !live.includes(l));
  const wildlife = f.wildlife ?? typical?.wildlife, food = f.food ?? typical?.food;
  return (
    <GeoCardShell kind={f.kind} title={f.name} subtitle={`${KIND_LABEL[f.kind]}, ${f.country}`} cc={f.cc} onClose={onClose}>
      <LinkList items={live} /><StatGrid rows={rows} /><FactList items={f.facts} />
      <LiveWeather at={f} {...(f.elevationM === undefined ? {} : { elevationM: f.elevationM })} title={f.kind === 'peak' ? 'Summit weather now' : f.kind === 'river' ? 'Weather at the marked point' : 'Weather now'} />
      {wildlife && <Block title={f.wildlife ? 'Wildlife' : `Wildlife of ${place}`}><Chips items={wildlife} /></Block>}
      {food && <Block title={f.food ? 'Food' : `Food of ${place}`}><Chips items={food} /></Block>}
      <GoButtons engine={engine} at={f} distance={f.kind === 'river' ? 60 : 35} /><LinkList items={rest} />
    </GeoCardShell>
  );
}

export function GeoInfoCard(p: CardProps) {
  const { selection: s, onClose, engine } = p;
  if (s.kind === 'place' || s.kind === 'peak' || s.kind === 'river' || s.kind === 'wildlife') { const f = geoFeature(s.kind, s.id); if (f) return <FeatureCard {...p} f={f} />; }
  if (s.kind === 'pyramid') {
    const y = pyramidById(s.id);
    if (y) return <GeoCardShell kind="pyramid" title={y.name} subtitle={`Pyramid, ${y.country}`} cc={y.cc} onClose={onClose}><StatGrid rows={[['Built', y.built], ['Height', y.heightM === null ? 'Not given' : `${y.heightM} m`], ['Position', fmtLL(y)]]} /><FactList items={y.facts} /><LiveWeather at={y} /><GoButtons engine={engine} at={y} distance={30} /><LinkList items={y.links} /></GeoCardShell>;
  }
  if (s.kind === 'cable') {
    const c = SUBSEA_CABLES.find((x) => x.id === s.id);
    if (c) return <GeoCardShell kind="cable" title={c.name} subtitle="Subsea telecom cable" icon="🔌" onClose={onClose}><StatGrid rows={[['Length', `${c.lengthKm.toLocaleString('en')} km`], ['In service', c.retired ? `${c.readyForService}–${c.retired}` : `Since ${c.readyForService}`]]} /><FactList items={c.facts} /><Block title="Landing points"><Chips items={c.landings} /></Block><p className="text-[11px] text-slate-400">The drawn route is simplified between the main landing points.</p><LinkList items={c.links} /></GeoCardShell>;
  }
  if (s.kind === 'kobayashi') {
    const k = KOBAYASHI_LANDS.find((x) => x.id === s.id);
    return <GeoCardShell kind="kobayashi" title={k?.name ?? s.label} subtitle="Outer land beyond the ice" icon="🗺️" badge="Fictional placeholder" onClose={onClose}><p>{k?.story ?? 'A fictional land beyond the ice.'}</p><p className="text-slate-400">Inspired by a popular map attributed to Kobayashi, 1907. This name, position and story were made up for this app and are not copied from that map. No expedition, survey or satellite has found land there.</p></GeoCardShell>;
  }
  const trench = TRENCHES.find((t) => `trench:${t.id}` === s.id), current = OCEAN_CURRENTS.find((c) => `current:${c.id}` === s.id);
  if (trench) return <GeoCardShell kind="point" title={trench.name} subtitle="Deep-ocean trench" icon="🌊" onClose={onClose}><StatGrid rows={[['Deepest point', `about ${trench.depthM.toLocaleString('en')} m`], ['Position', fmtLL(trench)]]} /><p>The map relief averages roughly 20 km cells, so it looks shallower here than the measured maximum.</p><GoButtons engine={engine} at={trench} /></GeoCardShell>;
  if (current) return <GeoCardShell kind="point" title={current.name} subtitle={current.warm ? 'Warm surface current' : 'Cold surface current'} icon="🌊" badge="Schematic path" onClose={onClose}><p>The animated ribbon shows the usual direction of flow, not live measurements. Real currents meander and change with the seasons.</p><GoButtons engine={engine} at={s} /></GeoCardShell>;
  const near = nearestPlace(s.lat, s.lon), e = elevationM(s.lat, s.lon), land = e > 0;
  return (
    <GeoCardShell kind={s.kind} title={s.label || 'Map point'} subtitle={fmtLL(s)} icon="📍" onClose={onClose}>
      <StatGrid rows={[[land ? 'Elevation (approx.)' : 'Sea depth (approx.)', m(Math.abs(e))], ['Nearest listed city', `${near.name}, ${Math.round(greatCircleKm(s, near)).toLocaleString('en')} km`]]} />
      <LiveWeather at={s} /><GoButtons engine={engine} at={s} />
    </GeoCardShell>
  );
}
