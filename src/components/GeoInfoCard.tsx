/** Detail card for places, peaks, rivers, wildlife spots, pyramids, cables, Kobayashi map lore and bare map points. */
import { Compass, Eye, Plane } from 'lucide-react';
import { useState } from 'react';
import { getAncientSiteDetail, type AncientSiteDetail } from '../data/ancientSiteDetails';
import { countryNotes } from '../data/geoCountryNotes';
import { KOBAYASHI_LANDS } from '../data/kobayashiLands';
import { nearestPlace } from '../data/places';
import { pyramidById, type Pyramid } from '../data/pyramids';
import { SUBSEA_CABLES } from '../data/subseaCables';
import { OCEAN_CURRENTS, TRENCHES } from '../engine/bathymetryFlow';
import { geoFeature } from '../data/worldGeography';
import { elevationM } from '../engine/elevation';
import { greatCircleKm } from '../engine/projection';
import type { CardProps, GeoFeature, IEarthEngine } from '../types/earth';
import { Block, Chips, FactList, GeoCardShell, GoButtons, LinkList, LiveWeather, StatGrid, fmtLL } from './GeoCardShell';
import { SiteInspectorModal } from './SiteInspectorModal';

const m = (v: number): string => `${Math.round(v).toLocaleString('en')} m`;
const localTime = (ms: number, tz: string): string | null => { try { return new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(ms); } catch { return null; } };
const KIND_LABEL = { place: 'City', peak: 'Mountain', river: 'River', wildlife: 'Wildlife spot' } as const;

function PyramidCard({ y, engine, onClose }: { y: Pyramid; engine: IEarthEngine; onClose: () => void }) {
  const detail = getAncientSiteDetail('pyramid', y.id);
  const [inspecting, setInspecting] = useState<AncientSiteDetail | null>(null);
  const flyThere = (): void => {
    engine.setSettings({ drainWater: true, reliefDetail: 'ultra', showPyramids: true });
    engine.startFlight({ aircraft: detail?.flyAircraft ?? 'helicopter', lat: y.lat - 0.12, lon: y.lon - 0.12, headingDeg: detail?.flyHeadingDeg ?? 215 });
  };
  const viewStratosphere = (): void => {
    engine.setNpc({ lat: y.lat, lon: y.lon });
    engine.setSettings({ viewMode: 'eye', eyeAltitudeM: 35000, showPyramids: true });
    engine.flyTo({ lat: y.lat, lon: y.lon }, { distance: 48, tiltDeg: 62, durationMs: 1200 });
  };
  const fallback: AncientSiteDetail = detail ?? {
    kind: 'pyramid', id: y.id, name: y.name, shortLabel: y.name, subtitle: `Pyramid, ${y.country}`,
    country: y.country, cc: y.cc, lat: y.lat, lon: y.lon, culture: y.country, period: y.built,
    dimensions: y.heightM === null ? 'Height varies / reconstructed' : `Height ${y.heightM} m`,
    materials: 'Cut stone / adobe / monumental earthwork', alignment: 'Local ceremonial / cardinal layout',
    scaleM: 200, blueprint: 'maya-pyramid', flyAircraft: 'helicopter', flyHeadingDeg: 215, inspectDistance: 14,
    summary: y.facts[0] ?? 'Historic stepped or smooth-sided pyramid monument.',
    deepFacts: y.facts, sectionsLabel: 'Elevation profile', alignmentNote: 'Monumental survey plan',
  };
  return (
    <>
      <GeoCardShell kind="pyramid" title={y.name} subtitle={`${detail?.culture ?? 'Pyramid'}, ${y.country}`} cc={y.cc} onClose={onClose}>
        <StatGrid rows={[['Built', y.built], ['Height', y.heightM === null ? 'Not given' : `${y.heightM} m`], ...(detail ? [['Alignment', detail.alignment] as [string, string]] : []), ['Position', fmtLL(y)]]} />
        <FactList items={detail ? detail.deepFacts.slice(0, 3) : y.facts} />
        {detail && <p className="rounded-lg bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-300"><strong className="text-amber-300">Materials:</strong> {detail.materials}</p>}
        <div className="grid grid-cols-3 gap-1">
          <button type="button" data-testid="btn-inspect-site" onClick={() => { setInspecting(fallback); engine.flyTo(y, { distance: fallback.inspectDistance, tiltDeg: 55, durationMs: 900 }); }} className="flex min-h-9 cursor-pointer items-center justify-center gap-1 rounded-lg border border-amber-300/50 bg-amber-500/20 px-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/35">
            <Compass size={13} /> Inspect
          </button>
          <button type="button" data-testid="btn-stratosphere-pyramid" onClick={viewStratosphere} className="flex min-h-9 cursor-pointer items-center justify-center gap-1 rounded-lg border border-purple-400/50 bg-purple-500/20 px-1 text-[11px] font-semibold text-purple-100 hover:bg-purple-500/35">
            <Eye size={13} /> Stratosphere
          </button>
          <button type="button" data-testid="btn-fly-site" onClick={flyThere} className="flex min-h-9 cursor-pointer items-center justify-center gap-1 rounded-lg border border-sky-400/50 bg-sky-500/20 px-1 text-[11px] font-semibold text-sky-100 hover:bg-sky-500/35">
            <Plane size={13} /> Fly there
          </button>
        </div>
        <LiveWeather at={y} /><GoButtons engine={engine} at={y} distance={22} /><LinkList items={y.links} />
      </GeoCardShell>
      {inspecting && <SiteInspectorModal site={inspecting} engine={engine} onSelectSite={setInspecting} onClose={() => setInspecting(null)} />}
    </>
  );
}

function FeatureCard({ f, engine, snap, onClose }: CardProps & { f: GeoFeature }) {
  const notes = f.wildlife && f.food ? undefined : countryNotes(f.cc), typical = f.kind === 'place' ? notes : undefined, place = f.country.split(' / ')[0];
  const rows: [string, string][] = [[f.kind === 'river' ? 'Marked point' : 'Position', fmtLL(f)]];
  if (f.elevationM !== undefined) rows.push([f.kind === 'peak' ? 'Summit' : 'Elevation', m(f.elevationM)]);
  if (f.population) rows.push(['Population (city, approx.)', f.population.toLocaleString('en')]);
  const t = f.tz ? localTime(snap.timeMs, f.tz) : null; if (t) rows.push(['Local time', t]);
  const live = f.links.filter((l) => l.kind === 'webcam' || l.kind === 'live'), rest = f.links.filter((l) => !live.includes(l));
  const wildlife = f.wildlife ?? typical?.wildlife, food = f.food ?? typical?.food;
  const azoresPyramid = f.id === 'ponta-delgada' ? pyramidById('azores-madalena') : null;
  return (
    <GeoCardShell kind={f.kind} title={f.name} subtitle={`${KIND_LABEL[f.kind]}, ${f.country}`} cc={f.cc} onClose={onClose}>
      <LinkList items={live} /><StatGrid rows={rows} /><FactList items={f.facts} />
      {azoresPyramid && (
        <div data-testid="card-azores-pyramids" className="rounded-lg border border-amber-400/35 bg-amber-500/15 p-2 text-[11px] text-amber-100">
          <div className="font-semibold text-amber-200">Azores Pyramids &amp; Seamount Anomaly</div>
          <p className="mt-0.5 text-slate-300">
            Stepped volcanic basalt pyramids at Madalena and the 2013 sonar-detected underwater pyramid seamount formation lie offshore.
          </p>
          <button
            type="button"
            data-testid="btn-inspect-azores-pyramid"
            onClick={() => {
              engine.select({ kind: 'pyramid', id: azoresPyramid.id, label: azoresPyramid.name, lat: azoresPyramid.lat, lon: azoresPyramid.lon });
            }}
            className="mt-1.5 flex h-7 cursor-pointer items-center gap-1 rounded bg-amber-400/25 px-2 text-[10.5px] font-semibold text-amber-100 hover:bg-amber-400/40"
          >
            <Compass size={12} /> Inspect Azores Pyramids
          </button>
        </div>
      )}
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
    if (y) return <PyramidCard y={y} engine={engine} onClose={onClose} />;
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
