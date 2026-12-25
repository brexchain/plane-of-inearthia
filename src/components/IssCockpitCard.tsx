import { recordsFor } from '../data/worldRecords';
import { ISS_ALTITUDE_KM, ISS_INCLINATION, ISS_NODE_RATE, ISS_PERIOD_MIN, ISS_SPEED_KMH, issPosition } from '../engine/issModel';
import { altAz } from '../engine/astronomy';
import type { CardProps } from '../types/earth';
import { Facts, LayerCard, Links, Stats, fmtLatLon } from './LayerCard';
export function IssCockpitCard({ engine, snap, onClose }: CardProps) {
  const p = issPosition(snap.timeMs), lit = altAz(p, snap.sky.sun).altitude > -20.2; // Earth's limb is ~20 degrees below horizontal at 420 km
  return (
    <LayerCard kind="iss" icon="🛰️" title="International Space Station" subtitle={fmtLatLon(p.lat, p.lon)} badge={{ text: 'Modelled orbit · not tracked', tone: 'sim' }} onClose={onClose}>
      <Stats rows={[['Altitude', `≈ ${Math.round(ISS_ALTITUDE_KM)} km`], ['Speed', `${Math.round(ISS_SPEED_KMH).toLocaleString('en')} km/h`], ['Inclination', `${ISS_INCLINATION}°`], ['Orbit', `${ISS_PERIOD_MIN} min`], ['Orbits per day', (1440 / ISS_PERIOD_MIN).toFixed(1)], ['Light', lit ? '☀️ Sunlit' : '🌑 In shadow']]} />
      <p className="text-[11px] text-slate-400">Shape, period and plane drift ({ISS_NODE_RATE.toFixed(1)}° per day) are realistic, but the starting position is a free choice. Use NASA’s service for real sightings.</p>
      <Facts items={['Yellow line: next orbit. Grey line: last orbit. Each orbit shifts about 23° west because the Earth turns underneath.', ...recordsFor('space').map((r) => `${r.title}: ${r.value}.`)]} />
      <button type="button" className="min-h-9 w-full rounded-lg bg-sky-500/20 text-sky-100 hover:bg-sky-500/35" onClick={() => engine.flyTo(p, { distance: 60 })}>Fly to this position</button>
      <Links items={[{ label: 'NASA Spot the Station', url: 'https://spotthestation.nasa.gov/', kind: 'live' }, { label: 'NASA ISS mission page', url: 'https://www.nasa.gov/international-space-station/', kind: 'info' }]} />
    </LayerCard>
  );
}
