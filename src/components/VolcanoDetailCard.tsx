/** Detail card for volcanoes and supervolcanoes with Ring of Fire badge, eruption history, and crater flyover. */
import { Flame, Plane } from 'lucide-react';
import { volcanoById } from '../data/volcanoes';
import type { CardProps } from '../types/earth';
import { FactList, GeoCardShell, GoButtons, LinkList, LiveWeather, StatGrid, fmtLL } from './GeoCardShell';

const STATUS_LABEL = {
  active: 'Active volcano',
  dormant: 'Dormant volcano',
  supervolcano: 'Supervolcano caldera',
} as const;

const TYPE_LABEL = {
  stratovolcano: 'Stratovolcano',
  shield: 'Shield volcano',
  caldera: 'Caldera',
  submarine: 'Submarine volcano',
} as const;

export function VolcanoDetailCard({ selection, engine, onClose }: CardProps) {
  const v = volcanoById(selection.id);
  if (!v) return null;

  const badge = v.ringOfFire
    ? 'Pacific Ring of Fire'
    : v.status === 'supervolcano'
      ? 'Supervolcano hotspot'
      : undefined;

  const flyOver = (): void => {
    engine.setSettings({
      drainWater: true,
      reliefDetail: 'ultra',
      showVolcanoes: true,
    });
    engine.startFlight({
      aircraft: 'helicopter',
      lat: v.lat - 0.14,
      lon: v.lon - 0.14,
      headingDeg: 45,
    });
  };

  return (
    <GeoCardShell
      kind="volcano"
      title={v.name}
      subtitle={`${STATUS_LABEL[v.status]}, ${v.country}`}
      cc={v.cc}
      icon="🌋"
      {...(badge ? { badge } : {})}
      onClose={onClose}
    >
      <StatGrid
        rows={[
          ['Summit elevation', v.elevationM >= 0 ? `${v.elevationM.toLocaleString('en')} m` : `${v.elevationM.toLocaleString('en')} m (subsea)`],
          ['Type', TYPE_LABEL[v.type]],
          ['Last eruption', v.lastEruption],
          ['Peak strength', v.veiMax],
          ['Position', fmtLL(v)],
          ['Tectonic zone', v.ringOfFire ? 'Ring of Fire' : 'Hotspot / Rift'],
        ]}
      />
      <FactList items={v.facts} />
      <LiveWeather at={v} elevationM={Math.max(0, v.elevationM)} title="Crater weather now" />
      <button
        type="button"
        data-testid="btn-volcano-fly"
        onClick={flyOver}
        className="flex min-h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-orange-400/50 bg-orange-500/20 px-3 font-semibold text-orange-100 hover:bg-orange-500/35"
      >
        <Plane size={14} /> Fly over crater
      </button>
      {v.ringOfFire && (
        <p className="flex items-center gap-1.5 rounded-lg border border-red-400/25 bg-red-950/40 px-2 py-1.5 text-[11px] text-orange-200/90">
          <Flame size={13} className="shrink-0 text-orange-400" />
          Part of the 40,000 km horseshoe belt hosting ~75% of Earth’s active volcanoes.
        </p>
      )}
      <GoButtons engine={engine} at={v} distance={24} />
      <LinkList items={v.links} />
    </GeoCardShell>
  );
}
