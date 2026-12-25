import { Compass, Crosshair, Plane } from 'lucide-react';
import { FLIGHT_ROUTES, airport } from '../data/flights';
import { flightHeightUnits } from '../engine/flightRadarData';
import { CRUISE_KMH, blockHours, routeKm, simulateFlight } from '../engine/flightSchedule';
import { KM_PER_UNIT, flatChordKm } from '../engine/projection';
import type { CardProps } from '../types/earth';
import { Facts, LayerCard, Stats, fmtKm } from './LayerCard';
const hm = (h: number): string => `${Math.floor(h)} h ${String(Math.floor((h % 1) * 60)).padStart(2, '0')} min`;
export function FlightCockpitCard({ engine, snap, selection, onClose }: CardProps) {
  const radarFlight = engine.radar.getFlight(selection.id);
  if (radarFlight) {
    const f = radarFlight;
    const exag = snap.settings.flightExag;
    const fl = Math.round((f.altM * 3.28084) / 100);
    const visKm = Math.round(flightHeightUnits(f.altM, exag) * KM_PER_UNIT);
    const following = snap.radar.followingId === f.id;
    return (
      <LayerCard
        kind="flight"
        icon="✈️"
        title={f.callsign}
        subtitle={f.source === 'live' ? `${f.originCountry ?? 'Unknown'} · Live ADS-B` : `${f.airline} · ${f.from} ${f.fromCity} → ${f.to} ${f.toCity}`}
        badge={f.source === 'live' ? { text: 'Live ADS-B track', tone: 'live' } : { text: f.isPolar ? `Polar route (${f.maxLatDeg.toFixed(1)}°N)` : '24h wave · simulated', tone: 'sim' }}
        onClose={onClose}
      >
        {f.source === 'day24h' && (
          <div className="flex items-center gap-2 text-[11px]">
            <span>{f.from}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded bg-white/10">
              <div className={f.isPolar ? 'h-full bg-sky-400' : 'h-full bg-amber-400'} style={{ width: `${Math.round(f.progress * 100)}%` }} />
            </div>
            <span>{f.to}</span>
          </div>
        )}
        <Stats
          rows={[
            ['True altitude', `${Math.round(f.altM).toLocaleString('en-US')} m (FL${fl})`],
            [`Rendered (${exag}×)`, `${visKm.toLocaleString('en-US')} km visual`],
            ['Ground speed', `${Math.round(f.speedKmh)} km/h`],
            ['Heading / Phase', `${Math.round(f.headingDeg)}° · ${f.phase}`],
            ...(f.distanceKm > 0 ? [['Great circle', fmtKm(f.distanceKm)] as [string, string], ['Flat-disk chord', fmtKm(f.flatChordKm)] as [string, string], ['Max latitude', `${f.maxLatDeg.toFixed(1)}°${f.isPolar ? ' (Arctic polar)' : ''}`] as [string, string]] : []),
          ]}
        />
        <div className="grid grid-cols-3 gap-1">
          <button type="button" className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1 rounded-lg bg-white/10 text-[12px] text-slate-100 hover:bg-white/20" onClick={() => engine.radar.focusFlight(f.id)}>
            <Crosshair size={13} />Focus
          </button>
          <button type="button" className={`inline-flex min-h-9 cursor-pointer items-center justify-center gap-1 rounded-lg text-[12px] ${following ? 'bg-sky-500/35 text-sky-100' : 'bg-white/10 text-slate-100 hover:bg-white/20'}`} onClick={() => engine.radar.setFollowing(following ? null : f.id)}>
            <Compass size={13} />{following ? 'Unfollow' : 'Follow'}
          </button>
          <button type="button" className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1 rounded-lg bg-amber-400 text-[12px] font-semibold text-slate-950 hover:bg-amber-300" onClick={() => { engine.setSettings({ showFlights: true }); engine.startFlight({ aircraft: 'airliner', lat: f.lat, lon: f.lon, headingDeg: f.headingDeg }); }}>
            <Plane size={13} />Fly
          </button>
        </div>
        <p className="text-[11px] text-slate-400">Path computed by exact 3D unit-sphere SLERP on the globe, then projected to the flat azimuthal-equidistant disk.</p>
      </LayerCard>
    );
  }
  const i = FLIGHT_ROUTES.findIndex((r) => r.id === selection.id), r = FLIGHT_ROUTES[i]; if (!r) return null;
  const a = airport(r.from), b = airport(r.to), s = simulateFlight(i, snap.timeMs, { progress: 0, outbound: true, onGround: false, remainingH: 0 }), [from, to] = s.outbound ? [a, b] : [b, a];
  const pct = Math.round((s.outbound ? s.progress : 1 - s.progress) * 100), km = routeKm(r), chord = flatChordKm(a, b);
  return (
    <LayerCard kind="flight" icon="✈️" title={`${from.city} → ${to.city}`} subtitle={`${from.iata} ${from.name} → ${to.iata} ${to.name}`} badge={{ text: 'Real route · simulated aircraft', tone: 'sim' }} onClose={onClose}>
      <div className="flex items-center gap-2"><span>{from.iata}</span><div className="h-1.5 flex-1 overflow-hidden rounded bg-white/10"><div className="h-full bg-sky-400" style={{ width: `${pct}%` }} /></div><span>{to.iata}</span></div>
      <Stats rows={[['Status', s.onGround ? 'At the gate' : `En route, ${pct} %`], ['Remaining', s.onGround ? '—' : hm(s.remainingH)], ['Great circle', fmtKm(km)], ['Typical time', `≈ ${hm(blockHours(r))}`], ['Flat-disk chord', fmtKm(chord)], ['Speed the chord would need', `${Math.round(chord / (blockHours(r) - 0.5)).toLocaleString('en')} km/h`]]} />
      <p className="text-[11px] text-slate-400">Time assumes {CRUISE_KMH} km/h on the great circle plus 30 minutes.</p>
      <Facts items={[r.note]} />
      <button type="button" className="min-h-9 w-full rounded-lg bg-sky-500/20 text-sky-100 hover:bg-sky-500/35" onClick={() => engine.setRoute([{ lat: a.lat, lon: a.lon, name: a.city }, { lat: b.lat, lon: b.lon, name: b.city }])}>Compare distances on the map</button>
    </LayerCard>
  );
}
