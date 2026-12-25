import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Droplets,
  Globe2,
  Layers,
  Link2,
  Map as MapIcon,
  Pause,
  Plane,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  TOUR_CATEGORY_LABELS,
  TOUR_PLAYLISTS,
  TOUR_STOPS,
  clampTourIndex,
  filterTourStops,
  type TourPlaylist,
  type TourStop,
} from '../data/tourStops';
import { shadingStyleMeta } from '../engine/reliefShading';
import { useShareView } from '../hooks/useShareView';
import type { HudProps } from '../types/earth';
import { Btn, Sheet, cx, useHudUi } from './hudKit';

const AUTO_STEP_MS = 7500;

export function TourPanel({ engine, snap }: HudProps) {
  const { setPanel, notify } = useHudUi();
  const shareView = useShareView();
  const [playlist, setPlaylist] = useState<TourPlaylist>('all');
  const [idx, setIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [inDetail, setInDetail] = useState(false);

  const stops = filterTourStops(playlist);
  const safeIdx = clampTourIndex(idx, stops.length);
  const stop = stops[safeIdx] ?? TOUR_STOPS[0]!;
  const styleMeta = shadingStyleMeta(stop.shadingStyle);
  const s = snap.settings;

  const applyStop = useCallback((st: TourStop, notifyLabel = false) => {
    setInDetail(false);
    engine.setSettings({
      projection: st.projection,
      viewMode: 'map',
      drainWater: st.drainWater,
      reliefDetail: st.reliefDetail,
      terrainMode: st.terrainMode,
      shadingStyle: st.shadingStyle,
      reliefContours: st.reliefContours,
      reliefHachures: st.reliefHachures,
      analemma: st.analemma ?? 'off',
      historicalMap: st.historicalMap ?? null,
      historicalMapOpacity: st.historicalMapOpacity ?? 0.65,
      flightExag: st.exag,
      showFlights: st.showFlights,
      showPeaks: st.showPeaks,
      showCities: st.showCities,
    });
    engine.flyTo(st.target, {
      distance: st.distance,
      tiltDeg: st.tiltDeg,
      azDeg: st.azDeg,
      durationMs: 1400,
    });
    if (notifyLabel) notify(`Tour: ${st.title}`);
  }, [engine, notify]);

  // Apply the opening stop immediately when the user clicks "Take a Tour"
  useEffect(() => {
    applyStop(TOUR_STOPS[0]!, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!autoPlay) return;
    const t = window.setInterval(() => {
      setIdx((cur) => {
        const next = clampTourIndex(cur + 1, stops.length);
        applyStop(stops[next]!, false);
        return next;
      });
    }, AUTO_STEP_MS);
    return () => window.clearInterval(t);
  }, [autoPlay, applyStop, stops]);

  const selectPlaylist = (next: TourPlaylist): void => {
    setAutoPlay(false);
    setPlaylist(next);
    const list = filterTourStops(next);
    setIdx(0);
    if (list[0]) applyStop(list[0], false);
  };

  const go = (nextIdx: number): void => {
    const n = clampTourIndex(nextIdx, stops.length);
    setIdx(n);
    applyStop(stops[n]!, false);
  };

  const exploreDetails = (): void => {
    setAutoPlay(false);
    setInDetail(true);
    engine.setSettings({
      viewMode: 'map',
      projection: 'plane',
      drainWater: true,
      reliefDetail: 'ultra',
      terrainMode: 'terrain',
      shadingStyle: stop.shadingStyle,
      reliefContours: stop.reliefContours,
      reliefHachures: stop.reliefHachures,
      analemma: 'off',
      historicalMap: stop.historicalMap ?? null,
      flightExag: stop.detailView.exag,
      showPeaks: true,
      showCities: true,
      showFlights: stop.showFlights,
    });
    engine.flyTo(stop.detailView.target, {
      distance: stop.detailView.distance,
      tiltDeg: stop.detailView.tiltDeg,
      azDeg: stop.detailView.azDeg,
      durationMs: 1100,
    });
    notify(`Ultra detail · ${stop.shortLabel} (${styleMeta.shortLabel}) at ${stop.detailView.exag}×`);
  };

  const flyAround = (): void => {
    setAutoPlay(false);
    setPanel(null);
    engine.setSettings({
      drainWater: true,
      reliefDetail: 'ultra',
      shadingStyle: stop.shadingStyle,
      flightExag: stop.exag,
      showFlights: stop.showFlights || s.showFlights,
    });
    engine.startFlight({
      aircraft: stop.flyAround.aircraft,
      lat: stop.flyAround.lat,
      lon: stop.flyAround.lon,
      headingDeg: stop.flyAround.headingDeg,
    });
  };

  const resetOverview = (): void => {
    setAutoPlay(false);
    setInDetail(false);
    setPlaylist('all');
    setIdx(0);
    engine.now();
    engine.setNpc({ lat: 21.4, lon: -36.6 });
    engine.setSettings({
      projection: 'globe',
      viewMode: 'map',
      drainWater: true,
      reliefDetail: 'auto',
      terrainMode: 'terrain',
      shadingStyle: 'eduardWarm',
      reliefContours: true,
      reliefHachures: true,
      analemma: 'sunGlobe',
      historicalMap: null,
      flightExag: 100,
      showFlights: false,
      showPeaks: false,
      showCities: true,
    });
    engine.resetView();
  };

  return (
    <Sheet title="Guided Tour" testid="panel-tour" onClose={() => setPanel(null)}>
      <div className="space-y-2.5 text-[12px]">
        {/* Themed playlists */}
        <div role="tablist" aria-label="Tour playlists" className="grid grid-cols-5 gap-1">
          {TOUR_PLAYLISTS.map((pl) => (
            <button
              key={pl.id}
              type="button"
              role="tab"
              aria-selected={playlist === pl.id}
              data-testid={`tour-playlist-${pl.id}`}
              onClick={() => selectPlaylist(pl.id)}
              title={pl.label}
              className={cx(
                'cursor-pointer rounded-lg border px-1 py-1 text-center text-[11px] font-medium transition-colors',
                playlist === pl.id
                  ? 'border-sky-300/60 bg-sky-400/25 font-semibold text-sky-100'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/12',
              )}
            >
              {pl.shortLabel}
            </button>
          ))}
        </div>

        {/* Active stop header */}
        <div className="rounded-xl border border-amber-300/25 bg-gradient-to-br from-amber-500/12 via-slate-900/75 to-sky-500/10 p-3">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 font-semibold text-amber-200">
              <Compass size={11} />
              {TOUR_CATEGORY_LABELS[stop.category]}
            </span>
            <span data-testid="tour-progress" className="tabular-nums text-slate-300">
              {safeIdx + 1} / {stops.length}
            </span>
          </div>
          <h3 data-testid="tour-stop-title" className="mt-1.5 text-[15px] font-bold leading-snug text-white">
            {stop.title}
          </h3>
          <p className="mt-1 leading-relaxed text-slate-300">{stop.summary}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
            <span className="inline-flex items-center gap-1 rounded-md bg-sky-400/15 px-1.5 py-0.5 font-medium text-sky-200">
              <Layers size={10} />{styleMeta.label}
            </span>
            <span className="rounded-md bg-amber-400/15 px-1.5 py-0.5 font-medium text-amber-200">
              {Math.round(s.flightExag)}× relief
            </span>
            <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-medium text-slate-200">{stop.highlight}</span>
            {inDetail && <span className="rounded-md bg-emerald-400/20 px-1.5 py-0.5 font-semibold text-emerald-200">Ultra 1M</span>}
          </div>
        </div>

        {/* Primary actions: Explore details & Fly around */}
        <div className="grid grid-cols-2 gap-1.5">
          <Btn
            data-testid="tour-explore-details"
            tone="amber"
            className="!h-9 font-semibold"
            onClick={exploreDetails}
          >
            <Sparkles size={14} />Explore details
          </Btn>
          <Btn
            data-testid="tour-fly-around"
            className="!h-9 border-sky-400/50 bg-sky-500/25 font-semibold text-sky-100 hover:bg-sky-500/40"
            onClick={flyAround}
          >
            <Plane size={14} />Fly around
          </Btn>
        </div>

        {/* Instant compare & share row */}
        <div className="grid grid-cols-3 gap-1">
          <Btn
            data-testid="tour-compare-water"
            on={s.drainWater}
            tone="amber"
            aria-label={s.drainWater ? 'Flood oceans and lakes to compare' : 'Drain oceans and lakes to compare'}
            onClick={() => engine.setSettings({ drainWater: !s.drainWater })}
            className="text-[11px]"
          >
            <Droplets size={12} />{s.drainWater ? 'Dry Earth' : 'Water On'}
          </Btn>
          <Btn
            data-testid="tour-compare-proj"
            aria-label={s.projection === 'globe' ? 'Morph this stop to flat plane' : 'Morph this stop to globe'}
            onClick={() => engine.setSettings({ projection: s.projection === 'globe' ? 'plane' : 'globe' })}
            className="text-[11px]"
          >
            {s.projection === 'globe' ? <><MapIcon size={12} />Plane</> : <><Globe2 size={12} />Globe</>}
          </Btn>
          <Btn
            data-testid="tour-share-link"
            aria-label="Copy shareable link for this tour view"
            onClick={() => shareView(snap, undefined, stop.shortLabel)}
            className="text-[11px]"
          >
            <Link2 size={12} />Share
          </Btn>
        </div>

        {/* Stepper & auto-tour */}
        <div className="grid grid-cols-[1fr_auto_1fr] gap-1">
          <Btn data-testid="tour-prev" onClick={() => { setAutoPlay(false); go(safeIdx - 1); }}>
            <ChevronLeft size={14} />Previous
          </Btn>
          <Btn
            data-testid="tour-autoplay"
            on={autoPlay}
            aria-label={autoPlay ? 'Pause auto tour' : 'Play auto tour'}
            onClick={() => setAutoPlay((v) => !v)}
            className="px-2.5"
          >
            {autoPlay ? <Pause size={13} /> : <Play size={13} />}
            Auto
          </Btn>
          <Btn data-testid="tour-next" onClick={() => { setAutoPlay(false); go(safeIdx + 1); }}>
            Next<ChevronRight size={14} />
          </Btn>
        </div>

        {/* Quick preset jump list */}
        <div>
          <div className="mb-1 flex items-center justify-between px-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-sky-300/90">
              {TOUR_PLAYLISTS.find((p) => p.id === playlist)?.label}
            </span>
            <button
              type="button"
              onClick={resetOverview}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200"
            >
              <RotateCcw size={11} />Reset
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1">
            {stops.map((item, i) => (
              <button
                key={item.id}
                type="button"
                data-testid={`tour-stop-${item.id}`}
                onClick={() => { setAutoPlay(false); go(i); }}
                className={cx(
                  'flex cursor-pointer items-center justify-between gap-1 rounded-lg border px-2 py-1.5 text-left text-[11.5px] transition-colors',
                  i === safeIdx
                    ? 'border-amber-300/60 bg-amber-400/20 font-semibold text-amber-100'
                    : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/12',
                )}
              >
                <span className="truncate">{item.shortLabel}</span>
                <span className="shrink-0 text-[10px] tabular-nums opacity-70">{item.exag}×</span>
              </button>
            ))}
          </div>
        </div>

        <p className="px-0.5 text-[11px] leading-relaxed text-slate-400">
          Use the <strong className="text-amber-300">Exag</strong> slider in the top-right bar anytime (1×–500×) to exaggerate peaks, trenches, and radar flight heights together.
        </p>
      </div>
    </Sheet>
  );
}
