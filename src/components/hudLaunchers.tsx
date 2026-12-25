import { Play, Wind } from 'lucide-react';
import { useState } from 'react';
import { AIRCRAFT } from '../data/flightCatalog';
import { getTrack, RACE_TRACKS } from '../data/raceTracks';
import { HUB_BY_IATA } from '../engine/flightRadarData';
import { getBestMs } from '../engine/raceRecords';
import { bearingDeg } from '../engine/projection';
import { AIRCRAFT_IDS, type AircraftId, type FlightRouteInfo, type HudProps, type LatLon, type RaceDifficulty, type TrackId } from '../types/earth';
import { launchFlight } from './FreeFlightHud';
import { PlacePicker } from './hudJump';
import { Btn, Choices, SectionTitle, Sheet, cx, fmtLat, fmtLon, useHudUi } from './hudKit';
const LAUNCH = 'sticky bottom-0 mt-3 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-400 text-[14px] font-semibold text-slate-950 hover:bg-amber-300';
export const fmtRace = (ms: number): string => `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(2).padStart(5, '0')}`;

const JET_QUICK_ROUTES: readonly { from: string; to: string; label: string }[] = [
  { from: 'AKL', to: 'SCL', label: 'AKL → SCL (Polar Jet)' },
  { from: 'SYD', to: 'SCL', label: 'SYD → SCL (Roaring 50s)' },
  { from: 'SCL', to: 'AKL', label: 'SCL → AKL (North Arc)' },
  { from: 'JFK', to: 'LHR', label: 'JFK → LHR (Atlantic)' },
];

export function FlightLauncher({ engine, snap }: HudProps) {
  const { setPanel } = useHudUi(), [aircraft, setAircraft] = useState<AircraftId>('cessna'), [from, setFrom] = useState<(LatLon & { name: string }) | null>(null), [picking, setPicking] = useState(false);
  const [route, setRoute] = useState<FlightRouteInfo | null>(null);
  const start = from ?? { ...snap.npc, name: 'the observer' };
  const pickJetRoute = (fCode: string, tCode: string): void => {
    const a = HUB_BY_IATA[fCode];
    const b = HUB_BY_IATA[tCode];
    if (!a || !b) return;
    setAircraft('airliner');
    setFrom({ lat: a.lat, lon: a.lon, name: `${a.city} (${a.iata})` });
    setRoute({ fromIata: a.iata, toIata: b.iata, fromCity: a.city, toCity: b.city, from: a, to: b });
  };
  return (
    <Sheet title="GTAiroplane 6: free flight" testid="flight-launcher" onClose={() => setPanel(null)}>
      <SectionTitle>Aircraft</SectionTitle>
      <div className="grid gap-1">{AIRCRAFT_IDS.map((id) => { const a = AIRCRAFT[id]; return <button key={id} type="button" data-testid={`aircraft-${id}`} aria-pressed={id === aircraft} onClick={() => setAircraft(id)} className={cx('flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 text-left text-[13px]', id === aircraft ? 'border-sky-400/60 bg-sky-500/25' : 'border-white/10 bg-white/5 hover:bg-white/10')}><span className="font-medium">{a.name}<span className="block text-[11px] font-normal text-slate-400">{a.role}</span></span><span className="text-[11px] tabular-nums text-slate-300">{a.maxKmh.toLocaleString('en-US')} km/h</span></button>; })}</div>
      <SectionTitle>Jet Stream Route (Optional)</SectionTitle>
      <div className="grid grid-cols-2 gap-1">
        {JET_QUICK_ROUTES.map((q) => (
          <Btn
            key={`${q.from}-${q.to}`}
            data-testid={`launcher-route-${q.from}-${q.to}`}
            on={route?.fromIata === q.from && route?.toIata === q.to}
            className="!h-8 !px-2 text-[11px]"
            onClick={() => pickJetRoute(q.from, q.to)}
          >
            <Wind size={12} className="text-rose-300" />{q.label}
          </Btn>
        ))}
      </div>
      <SectionTitle>Start above</SectionTitle>
      {picking ? <PlacePicker autoFocus placeholder="Search a start" limit={5} onPick={(p) => { setFrom({ lat: p.lat, lon: p.lon, name: p.name }); setRoute(null); setPicking(false); }} />
        : <div className="flex items-center gap-2 text-[13px]"><span className="min-w-0 flex-1 truncate pl-1">{start.name} <span className="text-[11px] text-slate-400">{fmtLat(start.lat)} {fmtLon(start.lon)}</span></span><Btn onClick={() => setPicking(true)}>Change</Btn>{from && <Btn onClick={() => { setFrom(null); setRoute(null); }}>Observer</Btn>}</div>}
      <button type="button" data-testid="launch-flight" className={LAUNCH} onClick={() => {
        setPanel(null);
        if (route) engine.setSettings({ showJetStreams: true });
        launchFlight(engine, {
          aircraft,
          lat: start.lat,
          lon: start.lon,
          headingDeg: route ? bearingDeg(route.from, route.to) : undefined,
          altitudeM: route ? 10800 : undefined,
          route: route ?? undefined,
        });
      }}><Play size={16} fill="currentColor" />Take off</button>
    </Sheet>
  );
}
const DIFF: readonly { id: RaceDifficulty; label: string }[] = [{ id: 'chill', label: 'Chill' }, { id: 'standard', label: 'Standard' }, { id: 'turbo', label: 'Turbo' }];
export function RaceLauncher({ engine }: HudProps) {
  const { setPanel } = useHudUi(), [track, setTrack] = useState<TrackId>('tropics-bus'), [sub, setSub] = useState(''), [diff, setDiff] = useState<RaceDifficulty>('standard');
  const t = getTrack(track), route = t.subRoutes.find((r) => r.id === sub) ?? t.subRoutes[0]!, best = getBestMs(track, route.id, diff);
  return (
    <Sheet title="Race: 13 tracks" testid="race-launcher" onClose={() => setPanel(null)}>
      <label className="block px-1 text-[11px] text-slate-400">Track<select data-testid="race-track" value={track} onChange={(e) => { setTrack(e.target.value as TrackId); setSub(''); }} className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-slate-900 px-2 text-[16px] text-slate-100 md:text-[13px]">{RACE_TRACKS.map((x, i) => <option key={x.id} value={x.id}>{i + 1}. {x.name}</option>)}</select></label>
      <div className="mt-2 rounded-lg border-l-4 bg-white/5 p-2 text-[12px]" style={{ borderColor: t.color }}><p className="text-slate-200">{t.blurb}</p><p className="pt-1 text-[11px] text-slate-400">{t.vehicleName}, {t.cruiseKmh.toLocaleString('en-US')} km/h</p></div>
      <SectionTitle>Route</SectionTitle><Choices cols={1} value={route.id} options={t.subRoutes.map((r) => ({ id: r.id, label: r.name }))} onChange={setSub} />{route.note && <p className="px-1 pt-1 text-[11px] text-slate-400">{route.note}</p>}
      <SectionTitle>Difficulty</SectionTitle><Choices cols={3} value={diff} options={DIFF} onChange={setDiff} />
      <p data-testid="race-best" className="px-1 pt-3 text-[12px] tabular-nums text-slate-300">{best === null ? 'No best time yet on this route.' : <>Your best: <strong className="text-amber-300">{fmtRace(best)}</strong></>}</p>
      <button type="button" data-testid="launch-race" className={LAUNCH} onClick={() => { setPanel(null); engine.startRace({ trackId: track, subRouteId: route.id, difficulty: diff }); }}><Play size={16} fill="currentColor" />Start race</button>
    </Sheet>
  );
}
