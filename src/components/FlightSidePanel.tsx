import { Globe2, Map as MapIcon, Maximize2, Mountain, RotateCcw, SlidersHorizontal, Wind } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { EngineSnapshot, FlightRouteInfo, IEarthEngine, LatLon } from '../types/earth';
import { FLIGHT_EXAG_MAX, FLIGHT_EXAG_MIN, buildGreatCircleTrack, getJetFlightDetails } from '../engine/flightRadarData';
import { JET_BELTS, buildJetOptimizedTrack, compareJetRoute, jetBeltLatAt, jetWindAt } from '../engine/jetStreamData';
import { getCachedLandPolygons, loadLandPolygons, miniHeadingAngleRad, projectMiniPoint, type LandRing } from '../engine/landOutline';
import { clamp } from '../engine/projection';
import { Btn, CloseBtn, cx } from './hudKit';

const FRAME = 'w-[216px] sm:w-56 md:w-64 rounded-xl border border-white/10 bg-slate-950/85 backdrop-blur-md p-2 text-[11px] shadow-xl shadow-black/50 text-slate-100';
const COMPACT_TILT_FRAME = 'w-36 md:w-44 rounded-xl border border-white/10 bg-slate-950/85 backdrop-blur-md p-1.5 text-[11px] shadow-lg shadow-black/40 text-slate-100';
const PILL = 'flex h-8 items-center gap-1 rounded-full border border-white/10 bg-slate-950/80 px-2.5 text-[11px] text-slate-200 backdrop-blur-md hover:bg-slate-800 cursor-pointer';

export interface TiltCardProps {
  tiltDeg: number;
  onChangeTilt: (deg: number) => void;
  open: boolean;
  onToggleOpen: (open: boolean) => void;
  wide?: boolean;
}

export function CameraTiltCard({ tiltDeg, onChangeTilt, open, onToggleOpen, wide = false }: TiltCardProps) {
  if (!open) {
    return (
      <button
        type="button"
        data-testid="gyro-open"
        aria-label="Open tilt controls"
        className={cx(PILL, 'pointer-events-auto')}
        onClick={() => onToggleOpen(true)}
      >
        <SlidersHorizontal size={14} className="text-sky-300" />
        Tilt {Math.round(tiltDeg)}°
      </button>
    );
  }
  return (
    <section
      data-testid="gyro-panel"
      aria-label="Tilt controls"
      className={cx(wide ? FRAME : COMPACT_TILT_FRAME, 'pointer-events-auto')}
    >
      <div className="flex items-center justify-between">
        <span className="pl-1 font-semibold text-slate-200">Camera Tilt</span>
        <CloseBtn small label="Close tilt panel" testid="gyro-close-panel" onClick={() => onToggleOpen(false)} />
      </div>
      <div className="mt-1.5 space-y-1 px-0.5">
        <div className="flex items-center justify-between text-[10px] tabular-nums text-slate-400">
          <span>Top</span>
          <span className="font-semibold text-sky-300">{Math.round(tiltDeg)}°</span>
          <span>Horizon</span>
        </div>
        <input
          type="range"
          min={0}
          max={85}
          value={Math.round(tiltDeg)}
          onChange={(e) => onChangeTilt(Number(e.target.value))}
          className="h-5 w-full cursor-pointer accent-sky-400"
          aria-label="Camera tilt slider"
        />
        <div className="grid grid-cols-4 gap-1 pt-0.5">
          {[0, 45, 65, 80].map((deg) => (
            <Btn
              key={deg}
              data-testid={`tilt-preset-${deg}`}
              className="!h-7 !px-1 !text-[10px]"
              on={Math.round(tiltDeg) === deg}
              onClick={() => onChangeTilt(deg)}
            >
              {deg}°
            </Btn>
          ))}
        </div>
      </div>
    </section>
  );
}

export interface MiniMapProps {
  engine: IEarthEngine;
  snap: EngineSnapshot;
  mode: 'freeFlight' | 'follow';
}

const ZOOM_MIN = 0.0045;
const ZOOM_MAX = 4.0;
const zoomToSlider = (z: number): number => {
  const cz = clamp(z, ZOOM_MIN, ZOOM_MAX);
  return Math.round(((Math.log(cz) - Math.log(ZOOM_MIN)) / (Math.log(ZOOM_MAX) - Math.log(ZOOM_MIN))) * 100);
};
const sliderToZoom = (v: number): number => {
  const t = clamp(v / 100, 0, 1);
  return Math.exp(Math.log(ZOOM_MIN) + t * (Math.log(ZOOM_MAX) - Math.log(ZOOM_MIN)));
};

export function FlightMiniMapCard({ engine, snap, mode }: MiniMapProps) {
  const s = snap.settings;
  const f = snap.flight;
  const radarSel = snap.radar.selectedFlight;
  const followRadar = snap.radar.followingId ? engine.radar.getFlight(snap.radar.followingId) ?? radarSel : radarSel;

  const [mapProj, setMapProj] = useState<'globe' | 'plane'>(s.projection);
  const [rings, setRings] = useState<LandRing[]>(() => getCachedLandPolygons() ?? []);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setMapProj(s.projection);
  }, [s.projection]);

  useEffect(() => {
    if (rings.length > 0) return;
    let live = true;
    void loadLandPolygons().then((r) => {
      if (live && r.length > 0) setRings(r);
    });
    return () => { live = false; };
  }, [rings.length]);

  const activePos: LatLon & { headingDeg: number; altM: number; speedKmh: number } | null =
    mode === 'freeFlight' && f
      ? { lat: f.lat, lon: f.lon, headingDeg: f.headingDeg, altM: f.altitudeM, speedKmh: f.speedKmh }
      : followRadar
        ? { lat: followRadar.lat, lon: followRadar.lon, headingDeg: followRadar.headingDeg, altM: followRadar.altM, speedKmh: followRadar.speedKmh }
        : null;

  const routeInfo = useMemo(() => {
    if (mode === 'freeFlight' && f?.route) {
      return { route: f.route, tasKmh: 900 };
    }
    if (followRadar && followRadar.source === 'day24h') {
      const det = getJetFlightDetails(followRadar);
      if (det.fromHub && det.toHub) {
        return {
          route: {
            fromIata: followRadar.from,
            toIata: followRadar.to,
            fromCity: followRadar.fromCity,
            toCity: followRadar.toCity,
            from: det.fromHub,
            to: det.toHub,
            callsign: followRadar.callsign,
          } satisfies FlightRouteInfo,
          tasKmh: det.tasKmh,
        };
      }
    }
    return null;
  }, [mode, f?.route, followRadar]);

  const activeRoute = routeInfo?.route ?? null;
  const routeCmp = useMemo(() => {
    if (!routeInfo) return null;
    return compareJetRoute(routeInfo.route.from, routeInfo.route.to, routeInfo.tasKmh);
  }, [routeInfo]);

  const routeTracks = useMemo(() => {
    if (!activeRoute) return null;
    return {
      direct: buildGreatCircleTrack(activeRoute.from, activeRoute.to, 56),
      jet: buildJetOptimizedTrack(activeRoute.from, activeRoute.to, 56),
    };
  }, [activeRoute]);

  const localWind = activePos ? jetWindAt(activePos.lat, activePos.lon, activePos.headingDeg) : null;

  // Draw live mini-map canvas
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !activePos) return;
    const ctx2d = cv.getContext('2d');
    if (!ctx2d) return;

    const w = cv.width;
    const h = cv.height;
    const cxP = w / 2;
    const cyP = h / 2;
    const rad = Math.min(w, h) * 0.44;
    const cLat = activePos.lat;
    const cLon = activePos.lon;

    ctx2d.clearRect(0, 0, w, h);

    // Background circle (Ocean sphere or Azimuthal Plane disk)
    ctx2d.save();
    ctx2d.beginPath();
    ctx2d.arc(cxP, cyP, rad, 0, Math.PI * 2);
    const bgGrad = ctx2d.createRadialGradient(cxP - rad * 0.25, cyP - rad * 0.25, rad * 0.1, cxP, cyP, rad);
    bgGrad.addColorStop(0, '#0f294a');
    bgGrad.addColorStop(1, '#061224');
    ctx2d.fillStyle = bgGrad;
    ctx2d.fill();
    ctx2d.lineWidth = 2;
    ctx2d.strokeStyle = mapProj === 'globe' ? 'rgba(56,189,248,0.55)' : 'rgba(251,191,36,0.55)';
    ctx2d.stroke();
    ctx2d.clip();

    // Graticule rings / lines
    ctx2d.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx2d.lineWidth = 1;
    if (mapProj === 'plane') {
      // Equator & tropics rings on Plane
      for (const latR of [60, 30, 0, -30, -60]) {
        const rr = ((90 - latR) / 180) * rad;
        ctx2d.beginPath();
        ctx2d.arc(cxP, cyP, rr, 0, Math.PI * 2);
        if (latR === 0) ctx2d.strokeStyle = 'rgba(56,189,248,0.28)';
        else ctx2d.strokeStyle = 'rgba(148,163,184,0.14)';
        ctx2d.stroke();
      }
      for (let lonR = 0; lonR < 360; lonR += 45) {
        const pEdge = projectMiniPoint('plane', -89, lonR, cLat, cLon, rad, cxP, cyP);
        ctx2d.beginPath();
        ctx2d.moveTo(cxP, cyP);
        ctx2d.lineTo(pEdge.x, pEdge.y);
        ctx2d.stroke();
      }
    } else {
      // Globe latitude & longitude grid
      for (const latR of [-60, -30, 0, 30, 60]) {
        ctx2d.beginPath();
        let pen = false;
        for (let lo = -180; lo <= 180; lo += 6) {
          const p = projectMiniPoint('globe', latR, lo, cLat, cLon, rad, cxP, cyP);
          if (p.visible) {
            if (!pen) { ctx2d.moveTo(p.x, p.y); pen = true; } else ctx2d.lineTo(p.x, p.y);
          } else pen = false;
        }
        ctx2d.strokeStyle = latR === 0 ? 'rgba(56,189,248,0.28)' : 'rgba(148,163,184,0.14)';
        ctx2d.stroke();
      }
      for (let lo = -150; lo <= 180; lo += 30) {
        ctx2d.beginPath();
        let pen = false;
        for (let la = -84; la <= 84; la += 6) {
          const p = projectMiniPoint('globe', la, lo, cLat, cLon, rad, cxP, cyP);
          if (p.visible) {
            if (!pen) { ctx2d.moveTo(p.x, p.y); pen = true; } else ctx2d.lineTo(p.x, p.y);
          } else pen = false;
        }
        ctx2d.strokeStyle = 'rgba(148,163,184,0.14)';
        ctx2d.stroke();
      }
    }

    // Real Continents / Coastlines from land-110m.json
    if (rings.length > 0) {
      ctx2d.fillStyle = 'rgba(51, 95, 72, 0.72)';
      ctx2d.strokeStyle = 'rgba(148, 224, 185, 0.45)';
      ctx2d.lineWidth = 1.1;
      for (let ri = 0; ri < rings.length; ri++) {
        const ring = rings[ri]!;
        if (ring.length < 3) continue;
        ctx2d.beginPath();
        let pen = false;
        let visibleCount = 0;
        for (let i = 0; i < ring.length; i++) {
          const pt = ring[i]!;
          const p = projectMiniPoint(mapProj, pt[1], pt[0], cLat, cLon, rad, cxP, cyP);
          if (p.visible) {
            visibleCount++;
            if (!pen) { ctx2d.moveTo(p.x, p.y); pen = true; } else ctx2d.lineTo(p.x, p.y);
          } else {
            pen = false;
          }
        }
        if (visibleCount >= 2) {
          if (pen) ctx2d.closePath();
          ctx2d.fill();
          ctx2d.stroke();
        }
      }
    }

    // Jet Stream wind belt hints when enabled or when viewing a jet route
    if (s.showJetStreams || activeRoute) {
      for (const belt of JET_BELTS) {
        ctx2d.beginPath();
        let pen = false;
        for (let lo = -180; lo <= 180; lo += 8) {
          const la = jetBeltLatAt(belt, lo);
          const p = projectMiniPoint(mapProj, la, lo, cLat, cLon, rad, cxP, cyP);
          if (p.visible) {
            if (!pen) { ctx2d.moveTo(p.x, p.y); pen = true; } else ctx2d.lineTo(p.x, p.y);
          } else pen = false;
        }
        ctx2d.strokeStyle = s.showJetStreams ? `${belt.hex}88` : `${belt.hex}36`;
        ctx2d.lineWidth = s.showJetStreams ? 2.2 : 1.2;
        ctx2d.setLineDash([4, 5]);
        ctx2d.stroke();
        ctx2d.setLineDash([]);

        // Wind direction arrows along belt
        if (s.showJetStreams) {
          for (let lo = -150; lo <= 150; lo += 60) {
            const la = jetBeltLatAt(belt, lo);
            const p0 = projectMiniPoint(mapProj, la, lo, cLat, cLon, rad, cxP, cyP);
            if (!p0.visible) continue;
            const ang = miniHeadingAngleRad(mapProj, la, lo, belt.windDirDeg, cLat, cLon);
            ctx2d.save();
            ctx2d.translate(p0.x, p0.y);
            ctx2d.rotate(ang);
            ctx2d.fillStyle = belt.hex;
            ctx2d.beginPath();
            ctx2d.moveTo(0, -6);
            ctx2d.lineTo(4, 3);
            ctx2d.lineTo(0, 1);
            ctx2d.lineTo(-4, 3);
            ctx2d.closePath();
            ctx2d.fill();
            ctx2d.restore();
          }
        }
      }
    }

    const drawPath = (pts: readonly LatLon[], color: string, width: number, dash: number[] = []): void => {
      if (pts.length < 2) return;
      ctx2d.beginPath();
      ctx2d.strokeStyle = color;
      ctx2d.lineWidth = width;
      ctx2d.setLineDash(dash);
      let pen = false;
      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i]!;
        const p = projectMiniPoint(mapProj, pt.lat, pt.lon, cLat, cLon, rad, cxP, cyP);
        if (p.visible) {
          if (!pen) { ctx2d.moveTo(p.x, p.y); pen = true; } else ctx2d.lineTo(p.x, p.y);
        } else pen = false;
      }
      ctx2d.stroke();
      ctx2d.setLineDash([]);
    };

    // Route direct (cyan dashed) + jet-optimized curve (rose)
    if (routeTracks && activeRoute) {
      drawPath(routeTracks.direct, '#38bdf8', 2.2, [5, 4]);
      drawPath(routeTracks.jet, '#fb7185', 2.6);

      // Origin & Destination airport dots + IATA tags
      const ends: [LatLon, string, string][] = [
        [activeRoute.from, activeRoute.fromIata, '#38bdf8'],
        [activeRoute.to, activeRoute.toIata, '#fb7185'],
      ];
      ctx2d.font = '700 18px system-ui, sans-serif';
      for (const [ep, code, col] of ends) {
        const p = projectMiniPoint(mapProj, ep.lat, ep.lon, cLat, cLon, rad, cxP, cyP);
        if (!p.visible) continue;
        ctx2d.beginPath();
        ctx2d.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        ctx2d.fillStyle = col;
        ctx2d.fill();
        ctx2d.strokeStyle = '#020617';
        ctx2d.lineWidth = 1.5;
        ctx2d.stroke();
        ctx2d.fillStyle = '#f8fafc';
        ctx2d.fillText(code, clamp(p.x + 6, 12, w - 42), clamp(p.y - 5, 22, h - 10));
      }
    }

    // Flown Free Flight trail breadcrumbs
    if (mode === 'freeFlight' && f && f.trail.length > 1) {
      drawPath(f.trail, '#fbbf24', 2.0, [3, 3]);
    }

    // Aircraft marker at current position & true heading
    const me = projectMiniPoint(mapProj, activePos.lat, activePos.lon, cLat, cLon, rad, cxP, cyP);
    if (me.visible) {
      const rot = miniHeadingAngleRad(mapProj, activePos.lat, activePos.lon, activePos.headingDeg, cLat, cLon);
      ctx2d.save();
      ctx2d.translate(me.x, me.y);
      ctx2d.rotate(rot);
      // Soft glow
      ctx2d.beginPath();
      ctx2d.arc(0, 0, 11, 0, Math.PI * 2);
      ctx2d.fillStyle = 'rgba(250,204,21,0.22)';
      ctx2d.fill();
      // Jet chevron
      ctx2d.beginPath();
      ctx2d.moveTo(0, -10);
      ctx2d.lineTo(8, 7);
      ctx2d.lineTo(0, 3);
      ctx2d.lineTo(-8, 7);
      ctx2d.closePath();
      ctx2d.fillStyle = '#facc15';
      ctx2d.fill();
      ctx2d.strokeStyle = '#020617';
      ctx2d.lineWidth = 1.5;
      ctx2d.stroke();
      ctx2d.restore();
    }

    ctx2d.restore();
  }, [activePos, activeRoute, routeTracks, rings, mapProj, s.showJetStreams, mode, f]);

  if (!activePos) return null;

  const zoomSliderVal = f ? zoomToSlider(f.zoom) : Math.round(((clamp(snap.cameraDistance, 6, 250) - 6) / 244) * 100);
  const zoomedMaxOut = f ? f.zoom <= 0.01 : snap.cameraDistance >= 110;

  return (
    <section
      data-testid="flight-minimap-panel"
      aria-label="Flight mini-map and controls"
      className={cx(FRAME, 'pointer-events-auto')}
    >
      {/* Header + Globe/Plane Toggle */}
      <div className="flex items-center justify-between gap-1 border-b border-white/10 pb-1.5">
        <div className="min-w-0">
          <div className="truncate font-semibold text-slate-100">
            {activeRoute ? `${activeRoute.fromIata} → ${activeRoute.toIata}` : 'Flight Mini-Map'}
          </div>
          {activeRoute?.callsign && <div className="text-[10px] text-sky-300">{activeRoute.callsign}</div>}
        </div>
        <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-slate-900 p-0.5">
          <button
            type="button"
            data-testid="minimap-proj-globe"
            aria-label="Mini-map Globe projection"
            onClick={() => setMapProj('globe')}
            className={cx(
              'flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium transition-colors',
              mapProj === 'globe' ? 'bg-sky-500 text-slate-950 font-bold' : 'text-slate-300 hover:bg-white/10',
            )}
          >
            <Globe2 size={11} />Globe
          </button>
          <button
            type="button"
            data-testid="minimap-proj-plane"
            aria-label="Mini-map Plane flat projection"
            onClick={() => setMapProj('plane')}
            className={cx(
              'flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium transition-colors',
              mapProj === 'plane' ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-300 hover:bg-white/10',
            )}
          >
            <MapIcon size={11} />Plane
          </button>
        </div>
      </div>

      {/* Sync 3D World switch when mini-map differs from 3D world */}
      {mapProj !== s.projection && (
        <button
          type="button"
          data-testid="minimap-sync-3d"
          onClick={() => engine.setSettings({ projection: mapProj })}
          className="mt-1 w-full cursor-pointer rounded-md border border-sky-400/30 bg-sky-500/15 py-0.5 text-[10px] font-medium text-sky-200 hover:bg-sky-500/25"
        >
          Switch 3D world to {mapProj === 'globe' ? 'Globe' : 'Plane'}
        </button>
      )}

      {/* Interactive Coastline + Path Canvas */}
      <div className="relative my-1.5 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={320}
          height={320}
          className="size-36 md:size-40 rounded-full bg-slate-950/70"
        />
      </div>

      {/* Path legend & Local Jet Wind badge */}
      {localWind && (
        <div className="mb-1.5 rounded-lg border border-white/10 bg-slate-900/70 px-2 py-1 text-[10px] leading-snug">
          <div className="flex items-center justify-between gap-1">
            <span className="font-semibold" style={{ color: localWind.hex }}>
              {localWind.beltShort} ({localWind.dirLabel})
            </span>
            <span className="tabular-nums text-slate-200">{localWind.windSpeedKmh} km/h</span>
          </div>
          <div className="flex items-center justify-between text-slate-300 tabular-nums">
            <span>Along heading:</span>
            <span className={localWind.tailwindKmh >= 0 ? 'font-semibold text-emerald-300' : 'font-semibold text-rose-300'}>
              {localWind.tailwindKmh >= 0 ? `+${localWind.tailwindKmh}` : localWind.tailwindKmh} km/h {localWind.tailwindKmh >= 0 ? 'tail' : 'head'}
            </span>
          </div>
          {routeCmp && routeCmp.timeSavedMin > 0 && (
            <div className="mt-0.5 border-t border-white/10 pt-0.5 text-[10px] text-rose-200">
              Jet curve saves <strong className="text-emerald-300">{routeCmp.timeSavedMin} min</strong> &amp; {routeCmp.fuelSavedPct}% fuel (+{routeCmp.extraDistanceKm} km)
            </div>
          )}
        </div>
      )}

      {/* Exaggeration Slider (1× to 500×) */}
      <div className="space-y-1 border-t border-white/10 pt-1.5">
        <div className="flex items-center justify-between text-[10px] text-slate-300">
          <span className="inline-flex items-center gap-1"><Mountain size={11} className="text-amber-300" />Exaggeration</span>
          <span data-testid="minimap-exag-value" className="font-semibold tabular-nums text-amber-300">{Math.round(s.flightExag)}×</span>
        </div>
        <input
          data-testid="flight-exag-slider"
          type="range"
          min={FLIGHT_EXAG_MIN}
          max={FLIGHT_EXAG_MAX}
          value={s.flightExag}
          onChange={(e) => engine.setSettings({ flightExag: Number(e.target.value) })}
          className="h-5 w-full cursor-pointer accent-amber-400"
          aria-label="Flight exaggeration slider"
        />

        {/* Zoom Slider + Zoom Out Max */}
        <div className="flex items-center justify-between text-[10px] text-slate-300 pt-0.5">
          <span>Camera Zoom</span>
          <span className="font-semibold tabular-nums text-sky-300">
            {f ? (f.zoom <= 0.02 ? 'Max Out' : `${f.zoom.toFixed(2)}×`) : `${Math.round(snap.cameraDistance)} u`}
          </span>
        </div>
        <input
          data-testid="flight-zoom-slider"
          type="range"
          min={0}
          max={100}
          value={zoomSliderVal}
          onChange={(e) => {
            const val = Number(e.target.value);
            if (mode === 'freeFlight') engine.flight.setZoom(sliderToZoom(val));
            else engine.zoomToDistance(6 + (val / 100) * 244);
          }}
          className="h-5 w-full cursor-pointer accent-sky-400"
          aria-label="Flight camera zoom slider"
        />

        <div className="grid grid-cols-2 gap-1 pt-0.5">
          <Btn
            data-testid="flight-zoom-max"
            on={zoomedMaxOut}
            className="!h-7 !px-1.5 !text-[10px]"
            onClick={() => {
              if (mode === 'freeFlight') {
                engine.flight.setZoom(ZOOM_MIN);
              } else {
                engine.zoomToDistance(s.projection === 'plane' ? 238 : 118);
              }
            }}
          >
            <Maximize2 size={11} />Zoom Max
          </Btn>
          <Btn
            data-testid="flight-zoom-reset"
            className="!h-7 !px-1.5 !text-[10px]"
            onClick={() => {
              if (mode === 'freeFlight') engine.flight.setZoom(1);
              else engine.zoomToDistance(38);
            }}
          >
            <RotateCcw size={11} />Reset 1×
          </Btn>
        </div>

        {/* Jet Streams Wind Flow Toggle */}
        <Btn
          data-testid="minimap-jet-toggle"
          wide
          on={s.showJetStreams}
          tone={s.showJetStreams ? 'amber' : undefined}
          className="!mt-1 !h-7 !text-[10px]"
          onClick={() => engine.setSettings({ showJetStreams: !s.showJetStreams })}
        >
          <Wind size={12} />Jet Wind Flow {s.showJetStreams ? 'ON' : 'OFF'}
        </Btn>
      </div>
    </section>
  );
}
