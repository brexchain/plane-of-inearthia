import { Compass, Crosshair, Globe2, Map as MapIcon, Maximize2, Pause, Plane, Play, RefreshCw, Search, Wind, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { HudProps, RadarAircraft } from '../types/earth';
import {
  FEATURED_HUBS, FLIGHT_EXAG_MAX, FLIGHT_EXAG_MIN, FLIGHT_EXAG_PRESETS,
  HUB_BY_IATA, SECONDS_PER_DAY, WAVE_SPEED_PRESETS, findDayFlightPair,
  flightHeightUnits, formatWaveClock, getJetFlightDetails, sampleDayFlight,
  terrainSyncExag,
} from '../engine/flightRadarData';
import { KM_PER_UNIT } from '../engine/projection';
import { Btn, Choices, SectionTitle, Sheet, Toggle, cx, fmtKm, fmtLat, fmtLon, useHudUi } from './hudKit';

const fmtFt = (m: number): string => `FL${Math.round((m * 3.28084) / 100)}`;
const fmtAlt = (m: number): string => `${Math.round(m).toLocaleString('en-US')} m (${fmtFt(m)})`;
const fmtMins = (m: number): string => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;

const ICONIC_JET_CORRIDORS: readonly { from: string; to: string; label: string; tag: string }[] = [
  { from: 'AKL', to: 'SCL', label: 'AKL → SCL', tag: 'Ride Polar Jet' },
  { from: 'SCL', to: 'AKL', label: 'SCL → AKL', tag: 'Dodge Headwind' },
  { from: 'SYD', to: 'SCL', label: 'SYD → SCL', tag: 'Roaring 50s' },
  { from: 'SCL', to: 'SYD', label: 'SCL → SYD', tag: 'North Arc' },
  { from: 'JFK', to: 'LHR', label: 'JFK → LHR', tag: 'Atlantic Jet' },
];

export function FlightRadarPanel({ engine, snap }: HudProps) {
  const { setPanel, setPrefs } = useHudUi();
  const s = snap.settings;
  const r = snap.radar;
  const [query, setQuery] = useState('');
  const [polarOnly, setPolarOnly] = useState(false);

  const sampleCruiseUnits = flightHeightUnits(11278, s.flightExag); // FL370 reference
  const sampleCruiseKm = sampleCruiseUnits * KM_PER_UNIT;
  const reliefEx = terrainSyncExag(s.flightExag);

  const results = useMemo(() => {
    return engine.radar.search(query, { hub: r.activeHub, polarOnly, limit: 60 });
    // Re-query cleanly whenever the wave clock steps ~2s, live snapshot updates, or filters change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, query, polarOnly, r.activeHub, r.mode, r.liveUpdatedAt, Math.floor(r.waveTimeSec / 2), r.airborneCount]);

  const jumpHub = (iata: string | null): void => {
    engine.radar.setActiveHub(iata);
    if (!iata) {
      engine.resetView();
      return;
    }
    const h = HUB_BY_IATA[iata];
    if (h) engine.flyTo({ lat: h.lat, lon: h.lon }, { distance: 46, durationMs: 1100 });
  };

  const inspectNorthPole = (): void => {
    engine.setSettings({ showFlights: true, flightShowArcs: true });
    setPolarOnly(true);
    engine.radar.setActiveHub(null);
    engine.flyTo({ lat: 84, lon: 0 }, { distance: s.projection === 'globe' ? 58 : 96, durationMs: 1200 });
  };

  const inspectJetCorridor = (fromIata: string, toIata: string): void => {
    const def = findDayFlightPair(fromIata, toIata);
    if (!def) return;
    setPolarOnly(false);
    engine.radar.setActiveHub(null);
    engine.setSettings({ showFlights: true, flightMode: 'day24h', flightShowArcs: true, showJetStreams: true });
    const tmp = {
      id: '', callsign: '', airline: '', aircraftType: '', from: '', to: '', fromCity: '', toCity: '',
      source: 'day24h' as const, lat: 0, lon: 0, altM: 0, speedKmh: 0, headingDeg: 0, verticalRateMs: 0,
      phase: 'ground' as const, progress: 0, distanceKm: 0, remainingKm: 0, flatChordKm: 0, maxLatDeg: 0, isPolar: false,
    };
    sampleDayFlight(def, r.waveTimeSec, tmp);
    if (tmp.phase === 'ground' || tmp.progress < 0.08 || tmp.progress > 0.9) {
      engine.radar.setWaveTimeSec(def.departSec + def.durationSec * 0.45);
    }
    engine.radar.focusFlight(def.id);
    engine.radar.setFollowing(def.id);
    setPrefs({ gyro: true });
  };

  const focusAircraft = (f: RadarAircraft): void => {
    engine.setSettings({ showFlights: true });
    engine.radar.focusFlight(f.id);
  };

  const toggleFollow = (f: RadarAircraft): void => {
    const next = r.followingId === f.id ? null : f.id;
    engine.radar.setFollowing(next);
    if (next) {
      engine.radar.focusFlight(f.id);
      setPrefs({ gyro: true });
    }
  };

  const launchCockpit = (f: RadarAircraft): void => {
    const details = getJetFlightDetails(f);
    setPanel(null);
    engine.setSettings({ showFlights: true, showJetStreams: true });
    engine.startFlight({
      aircraft: 'airliner',
      lat: f.lat,
      lon: f.lon,
      headingDeg: f.headingDeg,
      altitudeM: Math.max(1500, f.altM),
      route: details.fromHub && details.toHub
        ? {
            fromIata: f.from,
            toIata: f.to,
            fromCity: f.fromCity,
            toCity: f.toCity,
            from: details.fromHub,
            to: details.toHub,
            callsign: f.callsign,
          }
        : undefined,
    });
  };

  const sel = r.selectedFlight;
  const selJet = useMemo(() => (sel ? getJetFlightDetails(sel) : null), [sel]);

  return (
    <Sheet title="Flight Radar & Jet Routes" testid="radar-panel" onClose={() => setPanel(null)}>
      {/* Yellow planes layer switch & honest source status */}
      <div className="mb-2 rounded-xl border border-amber-400/20 bg-amber-400/5 p-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-amber-200">
              <span className="inline-block size-2 rounded-full bg-amber-400" />
              <span>{r.mode === 'live' && r.liveStatus === 'live' ? 'OpenSky Live ADS-B' : '24h Global Schedule'}</span>
            </div>
            <p className="mt-0.5 text-[11px] tabular-nums text-slate-300">
              {r.airborneCount.toLocaleString('en-US')} airborne · {r.polarCount} Arctic ({'>'}66.5°N)
            </p>
          </div>
          <Btn
            data-testid="radar-planes-toggle"
            on={s.showFlights}
            tone={s.showFlights ? 'amber' : undefined}
            onClick={() => engine.setSettings({ showFlights: !s.showFlights })}
          >
            <Plane size={13} />
            {s.showFlights ? 'On' : 'Off'}
          </Btn>
        </div>
        {r.mode === 'live' && r.liveMessage && (
          <p data-testid="radar-live-status" className={cx('mt-1.5 text-[11px] leading-snug', r.liveStatus === 'live' ? 'text-emerald-300' : 'text-amber-300')}>
            {r.liveMessage}
          </p>
        )}
      </div>

      {/* Jet Streams Wind Flow Layer & Flow Legend */}
      <div data-testid="radar-jetstreams-card" className="mb-2 rounded-xl border border-rose-400/25 bg-rose-500/5 p-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-rose-200">
              <Wind size={13} className="text-rose-400" />
              <span>Jet Streams (Wind Flow)</span>
            </div>
            <p className="mt-0.5 text-[10px] leading-snug text-slate-300">
              Animated ribbons &amp; arrows show high-altitude wind speeds and directions airlines surf or detour.
            </p>
          </div>
          <Btn
            data-testid="radar-jetstreams-toggle"
            on={s.showJetStreams}
            tone={s.showJetStreams ? 'amber' : undefined}
            onClick={() => engine.setSettings({ showJetStreams: !s.showJetStreams })}
          >
            <Wind size={13} />
            {s.showJetStreams ? 'On' : 'Off'}
          </Btn>
        </div>
        <div className="mt-1.5 grid grid-cols-3 gap-1 border-t border-white/10 pt-1.5 text-[10px] tabular-nums">
          <div className="rounded bg-slate-900/70 px-1.5 py-0.5"><span className="font-semibold text-rose-300">Polar Jets</span><br /><span className="text-slate-400">W→E · 235+ km/h</span></div>
          <div className="rounded bg-slate-900/70 px-1.5 py-0.5"><span className="font-semibold text-amber-300">Subtropical</span><br /><span className="text-slate-400">W→E · 170 km/h</span></div>
          <div className="rounded bg-slate-900/70 px-1.5 py-0.5"><span className="font-semibold text-sky-300">Trades</span><br /><span className="text-slate-400">E→W · 72 km/h</span></div>
        </div>
      </div>

      {/* Iconic Jet Stream Corridors (Santiago ↔ NZ / Australia & Atlantic) */}
      <SectionTitle>Iconic Jet Stream Corridors</SectionTitle>
      <div className="mb-2 grid grid-cols-2 gap-1">
        {ICONIC_JET_CORRIDORS.map((c) => (
          <Btn
            key={`${c.from}-${c.to}`}
            data-testid={`radar-corridor-${c.from}-${c.to}`}
            className="!h-auto !justify-between !px-2 !py-1 text-left"
            onClick={() => inspectJetCorridor(c.from, c.to)}
          >
            <span className="font-semibold text-slate-100">{c.label}</span>
            <span className="text-[10px] text-rose-300">{c.tag}</span>
          </Btn>
        ))}
      </div>

      {/* Mode switch: Live ADS-B vs 24h Day (1,400) */}
      <Choices
        value={s.flightMode}
        options={[
          { id: 'day24h', label: '24h Day (1,400)' },
          { id: 'live', label: 'Live ADS-B' },
        ]}
        onChange={(v) => {
          engine.setSettings({ flightMode: v, showFlights: true });
          if (v === 'live') engine.radar.refreshLive();
        }}
      />

      {s.flightMode === 'live' && (
        <div className="mt-1.5 flex gap-1">
          <Btn
            wide
            data-testid="radar-refresh-live"
            disabled={r.liveStatus === 'loading'}
            onClick={() => engine.radar.refreshLive()}
          >
            <RefreshCw size={13} className={r.liveStatus === 'loading' ? 'animate-spin' : ''} />
            {r.liveStatus === 'loading' ? 'Scanning OpenSky…' : r.activeHub ? `Refresh near ${r.activeHub}` : 'Refresh global ADS-B'}
          </Btn>
        </div>
      )}

      {/* 24-Hour Wave Clock */}
      {s.flightMode === 'day24h' && (
        <div className="mt-2 rounded-xl border border-white/10 bg-slate-900/60 p-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">24h Wave Clock (UTC)</div>
              <div data-testid="radar-wave-clock" className="text-[14px] font-semibold tabular-nums text-sky-200">
                {formatWaveClock(r.waveTimeSec)}
              </div>
            </div>
            <Btn
              data-testid="radar-wave-play"
              aria-label={r.wavePaused ? 'Play wave clock' : 'Pause wave clock'}
              tone={r.wavePaused ? undefined : 'amber'}
              onClick={() => engine.radar.setWavePaused(!r.wavePaused)}
            >
              {r.wavePaused ? <Play size={13} fill="currentColor" /> : <Pause size={13} fill="currentColor" />}
              {r.wavePaused ? 'Play' : 'Pause'}
            </Btn>
          </div>
          <input
            aria-label="24-hour wave clock"
            type="range"
            min={0}
            max={SECONDS_PER_DAY - 1}
            value={Math.floor(r.waveTimeSec)}
            onChange={(e) => engine.radar.setWaveTimeSec(Number(e.target.value))}
            className="mt-1.5 h-6 w-full accent-amber-400"
          />
          <div className="mt-1 grid grid-cols-6 gap-1">
            {WAVE_SPEED_PRESETS.map((p) => (
              <Btn
                key={p.id}
                on={s.flightWaveSpeed === p.id}
                className="!h-7 !px-0.5 text-[11px]"
                onClick={() => engine.setSettings({ flightWaveSpeed: p.id })}
              >
                {p.label}
              </Btn>
            ))}
          </div>
        </div>
      )}

      {/* Selected Aircraft Inspector with Jet Propulsion & Route Comparison */}
      {sel && selJet && (
        <div data-testid="radar-selected" className="mt-2 rounded-xl border border-sky-400/40 bg-sky-500/10 p-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[13px] font-bold text-white">{sel.callsign}</span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-200">{sel.aircraftType}</span>
                {sel.isPolar && <span className="rounded bg-sky-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200">POLAR {sel.maxLatDeg.toFixed(1)}°N</span>}
              </div>
              <p className="mt-0.5 truncate text-[11px] text-slate-300">
                {sel.source === 'live' ? `${sel.originCountry ?? 'Unknown'} · Live ADS-B` : `${sel.from} ${sel.fromCity} → ${sel.to} ${sel.toCity}`}
              </p>
            </div>
            <button
              type="button"
              aria-label="Clear selected aircraft"
              onClick={() => { engine.radar.setFollowing(null); engine.select(null); }}
              className="grid size-6 shrink-0 cursor-pointer place-items-center rounded bg-white/10 text-slate-200 hover:bg-white/20"
            >
              <X size={13} />
            </button>
          </div>
          <dl className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
            <dt className="text-slate-400">True altitude</dt><dd className="text-right text-amber-200">{fmtAlt(sel.altM)}</dd>
            <dt className="text-slate-400">Rendered height ({s.flightExag}×)</dt><dd className="text-right text-slate-200">{Math.round(flightHeightUnits(sel.altM, s.flightExag) * KM_PER_UNIT).toLocaleString('en-US')} km visual</dd>
            <dt className="text-slate-400">True airspeed (TAS)</dt><dd className="text-right text-slate-200">{selJet.tasKmh} km/h</dd>
            <dt className="text-slate-400">Jet wind ({selJet.wind.dirLabel})</dt>
            <dd className={cx('text-right font-semibold', selJet.wind.tailwindKmh >= 0 ? 'text-emerald-300' : 'text-rose-300')}>
              {selJet.wind.tailwindKmh >= 0 ? `+${selJet.wind.tailwindKmh} tail` : `${selJet.wind.tailwindKmh} head`} ({selJet.wind.beltShort})
            </dd>
            <dt className="text-slate-400">Ground speed / Hdg</dt><dd className="text-right font-semibold text-white">{Math.round(sel.speedKmh)} km/h · {Math.round(sel.headingDeg)}°</dd>
            <dt className="text-slate-400">Position</dt><dd className="text-right text-slate-200">{fmtLat(sel.lat)} {fmtLon(sel.lon)}</dd>
          </dl>

          {/* Direct Great Circle vs Longer Wind-Optimized Jet Stream Route */}
          {selJet.comparison && (
            <div data-testid="radar-jet-comparison" className="mt-2 rounded-lg border border-rose-400/30 bg-slate-950/75 p-2 text-[10px] leading-snug">
              <div className="font-semibold text-rose-200">{selJet.comparison.strategyLabel}</div>
              <div className="mt-1 grid grid-cols-2 gap-1 tabular-nums">
                <div className="rounded bg-sky-500/10 px-1.5 py-1">
                  <div className="text-sky-300 font-semibold">Direct Great Circle</div>
                  <div className="text-slate-200">{fmtKm(selJet.comparison.directKm)} · {fmtMins(selJet.comparison.directTimeMin)}</div>
                  <div className="text-slate-400">Avg GS {selJet.comparison.directGroundSpeedKmh} km/h</div>
                </div>
                <div className="rounded bg-rose-500/15 px-1.5 py-1">
                  <div className="text-rose-300 font-semibold">Jet Wind Route</div>
                  <div className="text-slate-100">{fmtKm(selJet.comparison.jetRouteKm)} ({selJet.comparison.extraDistanceKm >= 0 ? `+${selJet.comparison.extraDistanceKm}` : selJet.comparison.extraDistanceKm} km)</div>
                  <div className="text-emerald-300 font-semibold">{fmtMins(selJet.comparison.jetTimeMin)} · {selJet.comparison.jetGroundSpeedKmh} km/h</div>
                </div>
              </div>
              <div className="mt-1 flex items-center justify-between text-slate-400 tabular-nums">
                <span>Flat-disk chord: <strong className="text-slate-200">{fmtKm(selJet.comparison.flatChordKm)}</strong></span>
                {selJet.comparison.timeSavedMin > 0 && (
                  <span className="font-semibold text-emerald-300">Saves {selJet.comparison.timeSavedMin}m · {selJet.comparison.fuelSavedPct}% fuel</span>
                )}
              </div>
              <p className="mt-1 text-slate-300">{selJet.comparison.explanation}</p>
            </div>
          )}

          <div className="mt-2 grid grid-cols-4 gap-1">
            <Btn onClick={() => focusAircraft(sel)}><Crosshair size={12} />Focus</Btn>
            <Btn
              data-testid="radar-follow-btn"
              on={r.followingId === sel.id}
              onClick={() => toggleFollow(sel)}
            >
              <Compass size={12} />{r.followingId === sel.id ? 'Following' : 'Follow'}
            </Btn>
            <Btn
              data-testid="radar-zoom-max-btn"
              onClick={() => engine.zoomToDistance(s.projection === 'plane' ? 238 : 118)}
            >
              <Maximize2 size={12} />Max
            </Btn>
            <Btn data-testid="radar-fly-btn" tone="amber" onClick={() => launchCockpit(sel)}><Plane size={12} />Fly</Btn>
          </div>
        </div>
      )}

      {/* Altitude Exaggeration & True Scale */}
      <SectionTitle>Altitude Exaggeration</SectionTitle>
      <div className="rounded-xl border border-white/10 bg-slate-900/50 p-2">
        <div className="flex items-center justify-between text-[11px] tabular-nums">
          <span className="text-slate-300">Height scale: <strong className="text-amber-300">{s.flightExag}×</strong>{s.flightExag === 1 ? ' (True globe 1:1)' : ''}</span>
          <span className="text-slate-400">Relief {reliefEx}×</span>
        </div>
        <input
          data-testid="radar-exag-slider"
          aria-label="Flight altitude exaggeration"
          type="range"
          min={FLIGHT_EXAG_MIN}
          max={FLIGHT_EXAG_MAX}
          value={s.flightExag}
          onChange={(e) => engine.setSettings({ flightExag: Number(e.target.value) })}
          className="mt-1 h-6 w-full accent-amber-400"
        />
        <div className="mt-1 grid grid-cols-3 gap-1">
          {FLIGHT_EXAG_PRESETS.map((p) => (
            <Btn
              key={p.id}
              data-testid={`radar-exag-${p.id}`}
              on={s.flightExag === p.id}
              className="!h-7 text-[11px]"
              onClick={() => engine.setSettings({ flightExag: p.id })}
            >
              {p.label}
            </Btn>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-slate-400">
          True FL370 (11.3 km) draws at <span className="tabular-nums text-slate-200">{sampleCruiseUnits.toFixed(2)} u</span> ({Math.round(sampleCruiseKm).toLocaleString('en-US')} km visual). Stems show height above surface.
        </p>
      </div>

      {/* North Pole Great-Circle Check */}
      <SectionTitle>Polar Paths (Globe → Flat Plane)</SectionTitle>
      <div className="grid grid-cols-2 gap-1">
        <Btn data-testid="radar-north-pole" onClick={inspectNorthPole}>
          <Compass size={13} />North Pole
        </Btn>
        <Btn onClick={() => engine.setSettings({ projection: s.projection === 'globe' ? 'plane' : 'globe' })}>
          {s.projection === 'globe' ? <><MapIcon size={13} />Check Plane</> : <><Globe2 size={13} />Check Globe</>}
        </Btn>
      </div>
      <div className="mt-1">
        <Toggle on={s.flightShowArcs} onChange={(v) => engine.setSettings({ flightShowArcs: v })}>
          Polar &amp; trunk route arcs (SLERP)
        </Toggle>
      </div>

      {/* Major Airport Hub Scanner */}
      <SectionTitle>Airport Hub Scanner</SectionTitle>
      <div className="flex flex-wrap gap-1">
        <Btn
          on={!r.activeHub}
          className="!h-7 !px-2 text-[11px]"
          onClick={() => jumpHub(null)}
        >
          ALL
        </Btn>
        {FEATURED_HUBS.map((h) => (
          <Btn
            key={h.iata}
            data-testid={`radar-hub-${h.iata}`}
            on={r.activeHub === h.iata}
            className="!h-7 !px-2 text-[11px]"
            onClick={() => jumpHub(h.iata)}
          >
            {h.iata}
          </Btn>
        ))}
      </div>

      {/* Airborne Flight Search */}
      <SectionTitle>Airborne Flights</SectionTitle>
      <div className="flex gap-1">
        <label className="relative flex-1">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            data-testid="radar-search"
            aria-label="Search airborne flights by callsign or airport"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Callsign, SCL, AKL, SYD…"
            className="h-8 w-full rounded-lg border border-white/15 bg-slate-900/90 pl-8 pr-2 text-[12px] text-slate-100 placeholder:text-slate-500"
          />
        </label>
        <Btn
          data-testid="radar-polar-filter"
          on={polarOnly}
          className="!px-2 text-[11px]"
          onClick={() => setPolarOnly(!polarOnly)}
        >
          Polar
        </Btn>
      </div>

      <div data-testid="radar-flight-list" className="mt-1.5 max-h-56 space-y-1 overflow-y-auto overscroll-contain pr-0.5">
        {results.length === 0 ? (
          <p className="rounded-lg border border-white/10 bg-slate-900/40 px-2.5 py-3 text-center text-[11px] text-slate-400">
            No matching airborne flights at this time.
          </p>
        ) : (
          results.map((f) => {
            const active = sel?.id === f.id;
            return (
              <button
                key={f.id}
                type="button"
                data-testid={`radar-item-${f.id}`}
                onClick={() => focusAircraft(f)}
                className={cx(
                  'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors',
                  active
                    ? 'border-sky-400/60 bg-sky-500/20 text-white'
                    : 'border-white/5 bg-slate-900/50 text-slate-200 hover:border-amber-400/40 hover:bg-white/10',
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={cx('inline-block size-2 shrink-0 rounded-full', f.isPolar ? 'bg-sky-400' : 'bg-amber-400')} />
                    <span className="text-[12px] font-semibold tabular-nums">{f.callsign}</span>
                    <span className="truncate text-[11px] text-slate-400">
                      {f.source === 'live' ? f.originCountry : `${f.from}→${f.to}`}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate pl-3.5 text-[10px] text-slate-400">
                    {f.source === 'live' ? 'Live ADS-B' : `${f.fromCity} → ${f.toCity} · ${f.aircraftType}`}
                  </div>
                </div>
                <div className="shrink-0 text-right text-[10px] tabular-nums">
                  <div className="font-medium text-amber-200">{fmtFt(f.altM)}</div>
                  <div className="text-slate-400">{Math.round(f.speedKmh)} km/h</div>
                </div>
              </button>
            );
          })
        )}
      </div>
      <p className="mt-2 px-1 text-[10px] leading-relaxed text-slate-400">
        24h Day flights use unit-sphere SLERP paths and compare direct routes against curved Polar/Subtropical Jet wind corridors; Live ADS-B queries OpenSky Network when reachable.
      </p>
    </Sheet>
  );
}
