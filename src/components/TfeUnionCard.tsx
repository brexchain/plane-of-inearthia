/** Union Glacier and The Final Experiment (December 2024). */
import { stationById } from '../data/antarcticaStations';
import type { CardProps } from '../types/earth';
import { SunAtSite } from './AntarcticaStationCard';
import { Block, FactList, GeoCardShell, GoButtons, LinkList, LiveWeather, StatGrid, fmtLL } from './GeoCardShell';
const WHEN = Date.UTC(2024, 11, 15, 0, 0);
export function TfeUnionCard({ selection: s, engine, snap, onClose }: CardProps) {
  const a = stationById('union-glacier'), at = a ?? s;
  return (
    <GeoCardShell kind="antarctica" title="Union Glacier Camp" subtitle="The Final Experiment, December 2024" cc="AQ" onClose={onClose}>
      <Block title="What was tested"><p>In December 2024 an American pastor, Will Duffy, took flat-Earth and globe content creators to Union Glacier to check one prediction: does the Sun stay up for 24 hours in the Antarctic summer?</p></Block>
      <Block title="What they saw"><p>The Sun circled the whole sky without setting, and the group live-streamed and filmed it. Flat-Earth participants on site confirmed the 24-hour Sun.</p></Block>
      <Block title="Why it matters for this map"><p>The globe model gives this result directly. On the flat disk this camp lies near the outer rim, so a Sun circling above the disk would be far away for half the day. That is why the disk here is a map projection, while Sun positions are computed for the globe.</p></Block>
      <SunAtSite at={at} timeMs={snap.timeMs} />
      <button type="button" className="min-h-9 w-full rounded-lg bg-amber-400 px-2 font-semibold text-slate-950 hover:bg-amber-300" onClick={() => { engine.setTime(WHEN); engine.setNpc(at); engine.setSettings({ dome: 'unionGlacier' }); }}>Show the sky of 15 December 2024</button>
      {a && <><StatGrid rows={[['Position', fmtLL(a)], ['Elevation', `about ${a.elevationM} m`], ['Season', 'Summer only'], ['Operator', 'ALE (private)']]} /><FactList items={a.facts.slice(0, 2)} /><Block title="Climate"><p>{a.climate}</p></Block><LiveWeather at={a} elevationM={a.elevationM} /></>}
      <GoButtons engine={engine} at={at} /><LinkList items={a?.links ?? []} />
    </GeoCardShell>
  );
}
