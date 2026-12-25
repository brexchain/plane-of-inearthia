/** Jump list and From→To planner (menus of the top bar). */
import { ArrowUpDown, Plus, Search, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { KOBAYASHI_LANDS } from '../data/kobayashiLands';
import { searchPlaces, STARTER_PLACES } from '../data/places';
import { flatChordKm, greatCircleKm } from '../engine/projection';
import type { GeoFeature, HudProps, LatLon } from '../types/earth';
import { Btn, flag, fmtKm, fmtLat, fmtLon, useHudUi } from './hudKit';
const INPUT = 'h-9 w-full min-w-0 rounded-lg border border-white/15 bg-white/5 px-2 text-[16px] md:text-[13px] text-slate-100 placeholder:text-slate-500';
const ROW = 'flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-left hover:bg-white/10 focus-visible:bg-white/10';

export function PlacePicker({ onPick, placeholder, autoFocus, limit = 8 }: { onPick: (p: GeoFeature) => void; placeholder: string; autoFocus?: boolean; limit?: number }) {
  const [q, setQ] = useState(''), list = useMemo(() => (q.trim() ? searchPlaces(q, limit) : STARTER_PLACES), [q, limit]);
  return (
    <div>
      <div className="relative"><Search size={14} className="absolute left-2 top-2.5 text-slate-400" /><input autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label={placeholder} className={`${INPUT} !pl-7`} onKeyDown={(e) => { if (e.key === 'Enter' && list[0]) onPick(list[0]); }} /></div>
      <ul className="mt-1">{list.map((p) => <li key={p.id}><button type="button" data-testid={`pick-${p.id}`} className={ROW} onClick={() => onPick(p)}><span className="text-base">{flag(p.cc)}</span><span className="min-w-0 flex-1 truncate">{p.name}<span className="text-slate-400">{p.country && p.country !== p.name ? `, ${p.country}` : ''}</span></span></button></li>)}</ul>
      {q.trim() && !list.length && <p className="px-2 py-2 text-slate-400">No place matches “{q.trim()}”.</p>}
    </div>
  );
}
const parseCoords = (q: string): LatLon | null => { const m = /^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(q); if (!m) return null; const lat = Number(m[1]), lon = Number(m[2]); return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null; };

export function JumpMenu({ engine }: HudProps) {
  const { setMenu } = useHudUi(), [q, setQ] = useState(''), n = q.trim().toLowerCase();
  const list = useMemo(() => (n ? searchPlaces(q, 14) : STARTER_PLACES), [n, q]), coords = parseCoords(q), lands = useMemo(() => (n.length > 1 ? KOBAYASHI_LANDS.filter((l) => l.name.toLowerCase().includes(n)).slice(0, 6) : []), [n]);
  const go = (p: GeoFeature): void => { setMenu(null); engine.setNpc(p); engine.flyTo(p); engine.select({ kind: p.kind, id: p.id, label: p.name, lat: p.lat, lon: p.lon }); };
  const goCoords = (c: LatLon): void => { setMenu(null); engine.setNpc(c); engine.flyTo(c); };
  return (
    <div>
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="City, country or 48.2, 16.4" aria-label="Search places" data-testid="jump-input" className={INPUT} onKeyDown={(e) => { if (e.key === 'Enter') { if (coords) goCoords(coords); else if (list[0]) go(list[0]); } }} />
      {coords && <button type="button" className={ROW} onClick={() => goCoords(coords)}>Go to {fmtLat(coords.lat)} {fmtLon(coords.lon)}</button>}
      <ul className="mt-1">{list.map((p) => <li key={p.id}><button type="button" data-testid={`jump-${p.id}`} className={ROW} onClick={() => go(p)}><span className="text-base">{flag(p.cc)}</span><span className="min-w-0 flex-1 truncate">{p.name}<span className="text-slate-400">{p.country && p.country !== p.name ? `, ${p.country}` : ''}</span></span></button></li>)}</ul>
      {lands.length > 0 && <><p className="px-2 pt-2 text-[11px] text-amber-300">Outer lands (fictional names, inspired by a 1907-attributed map)</p><ul>{lands.map((l) => <li key={l.id}><button type="button" className={ROW} onClick={() => { setMenu(null); engine.select({ kind: 'kobayashi', id: l.id, label: l.name, lat: l.lat, lon: l.lon }); }}>{l.name}</button></li>)}</ul></>}
      {n && !coords && !list.length && !lands.length && <p className="px-2 py-2 text-slate-400">No place matches “{q.trim()}”.</p>}
    </div>
  );
}

type Stop = LatLon & { name: string; key: number };
export function RoutePlanner({ engine, snap, stops, setStops }: HudProps & { stops: Stop[]; setStops: (s: Stop[]) => void }) {
  const { setMenu, notify } = useHudUi(), key = useRef(stops.reduce((m, s) => Math.max(m, s.key), 0) + 1), [adding, setAdding] = useState(stops.length < 2);
  const add = (p: LatLon & { name: string }): void => { const next = [...stops, { lat: p.lat, lon: p.lon, name: p.name, key: key.current++ }]; setStops(next); setAdding(next.length < 2); };
  const total = (f: (a: LatLon, b: LatLon) => number): number => stops.reduce((s, p, i) => (i ? s + f(stops[i - 1]!, p) : 0), 0), ready = stops.length > 1;
  const draw = (fly: boolean): void => { engine.setRoute(stops.map(({ lat, lon, name }) => ({ lat, lon, name }))); if (fly) engine.flyRoute(true); setMenu(null); const m = stops[Math.floor(stops.length / 2)]!; engine.flyTo({ lat: Math.min(80, m.lat + 20), lon: m.lon }, { distance: 190 }); notify(fly ? 'Flying the route.' : 'Route drawn on the map.'); };
  return (
    <div>
      <ol className="space-y-1">{stops.map((s, i) => <li key={s.key} className="flex h-9 items-center gap-2 rounded-lg bg-white/5 pl-2"><span className="w-9 text-[11px] text-slate-400">{i === 0 ? 'From' : i === stops.length - 1 ? 'To' : 'Via'}</span><span className="min-w-0 flex-1 truncate">{s.name}</span><button type="button" aria-label={`Remove ${s.name}`} className="grid size-9 cursor-pointer place-items-center text-slate-400 hover:text-red-300" onClick={() => { setStops(stops.filter((x) => x.key !== s.key)); if (stops.length <= 2) setAdding(true); }}><X size={14} /></button></li>)}</ol>
      {adding ? <div className="mt-2"><PlacePicker key={stops.length} autoFocus placeholder={stops.length === 0 ? 'From' : stops.length === 1 ? 'To' : 'Next stop'} limit={6} onPick={add} />{stops.length === 0 && <Btn wide className="mt-1" onClick={() => add({ ...snap.npc, name: 'Observer' })}>Start at the observer</Btn>}</div>
        : <div className="mt-1 grid grid-cols-2 gap-1"><Btn onClick={() => setAdding(true)}><Plus size={13} />Add stop</Btn><Btn onClick={() => setStops([...stops].reverse())}><ArrowUpDown size={13} />Reverse</Btn></div>}
      {ready && <dl data-testid="route-distances" className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 rounded-lg bg-white/5 p-2 tabular-nums"><dt className="text-slate-400">Great circle</dt><dd className="text-sky-200">{fmtKm(total(greatCircleKm))}</dd><dt className="text-slate-400">Flat chord (disk map)</dt><dd className="text-amber-200">{fmtKm(total(flatChordKm))}</dd></dl>}
      <div className="mt-2 grid grid-cols-2 gap-1"><Btn data-testid="route-draw" disabled={!ready} onClick={() => draw(false)}>Draw on map</Btn><Btn data-testid="route-fly" tone="amber" disabled={!ready} onClick={() => draw(true)}>Fly route</Btn></div>
      {(snap.route || stops.length > 0) && <Btn wide className="mt-1" onClick={() => { engine.setRoute(null); setStops([]); setAdding(true); }}>Clear route</Btn>}
    </div>
  );
}
export type { Stop };
