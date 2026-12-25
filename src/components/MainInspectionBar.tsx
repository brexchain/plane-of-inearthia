import { ChevronDown, Clock, CloudSun, Compass, Crosshair, Droplets, Eye, Globe2, Layers, Link2, LocateFixed, Map as MapIcon, MapPin, Maximize, Minimize, Minus, Mountain, Pause, Play, Route, Search, SlidersHorizontal, Sun, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EYE_ALTITUDES, type AnalemmaPreset, type HudProps } from '../types/earth';
import { getZoomTier, stepZoomPreset } from '../engine/eyeCamera';
import { FLIGHT_EXAG_MAX, FLIGHT_EXAG_MIN } from '../engine/flightRadarData';
import { shadingStyleMeta } from '../engine/reliefShading';
import { useShareView } from '../hooks/useShareView';
import { Btn, Choices, Dropdown, PANEL, SectionTitle, Toggle, cx, fmtLat, fmtLon, fmtMeters, fmtUtc, useHudUi } from './hudKit';
import { JumpMenu, RoutePlanner, type Stop } from './hudJump';
import { ANALEMMA_OPTS, SHADING_OPTS, SPEED_OPTS, TERRAIN_OPTS } from './hudLabels';
import { SunTravelBar } from './SunTravelBar';

function useFullscreen(): [boolean, () => void] {
  const { notify } = useHudUi(), [on, setOn] = useState(() => !!document.fullscreenElement);
  useEffect(() => { const f = (): void => setOn(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  return [on, () => { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); if (!p) notify('Fullscreen is not available in this browser.'); else p.catch(() => notify('Fullscreen was blocked by the browser.')); }];
}
/** The strip under the header is 80 px: two 40 px rows that scroll sideways instead of wrapping. */
const ROW = 'flex h-10 items-center gap-1 pl-1.5';
const SCROLL = 'no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overscroll-x-contain py-1';
const PINNED = 'flex shrink-0 items-center gap-1 border-l border-white/10 pl-1 pr-1.5';
/** Altitude slider: log scale from 1 m to the Sun; 0 = ground */
const ALT_MAX = Math.log10(149597870700), toSlider = (m: number): number => (m < 1 ? 0 : (Math.log10(m) / ALT_MAX) * 1000), fromSlider = (v: number): number => (v <= 0 ? 0 : Math.round(10 ** ((v / 1000) * ALT_MAX)));

export function MainInspectionBar({ engine, snap }: HudProps) {
  const { prefs, setPrefs, panel, setPanel, menu, setMenu, notify } = useHudUi(), s = snap.settings, [full, toggleFull] = useFullscreen(), [stops, setStops] = useState<Stop[]>([]), shareView = useShareView();
  const speedLabel = SPEED_OPTS.find((o) => Number(o.id) === snap.speed)?.label ?? `${snap.speed}×`, alt = EYE_ALTITUDES.find((a) => a.meters === s.eyeAltitudeM), zoomTier = getZoomTier(s.eyeAltitudeM);
  useEffect(() => {
    const f = (e: KeyboardEvent): void => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (prefs.bar !== 'open') setPrefs({ bar: 'open' }); setMenu(menu === 'jump' ? null : 'jump'); } };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [prefs.bar, setPrefs, setMenu, menu]);
  const gps = (): void => {
    if (!navigator.geolocation) { notify('Location is not available in this browser.'); return; }
    navigator.geolocation.getCurrentPosition((p) => { const c = { lat: p.coords.latitude, lon: p.coords.longitude }; engine.setNpc(c); engine.flyTo(c); notify(`Observer moved to ${fmtLat(c.lat)} ${fmtLon(c.lon)}.`); }, (e) => notify(e.code === e.PERMISSION_DENIED ? 'Location permission was denied.' : 'Your location could not be found.'), { timeout: 10000, maximumAge: 60000 });
  };
  const analemma = (v: AnalemmaPreset): void => engine.setSettings(v === 'off' ? { analemma: v } : { analemma: v, projection: v.endsWith('Globe') ? 'globe' : 'plane' });
  const fsBtn = <Btn data-testid="btn-fullscreen" aria-label={full ? 'Exit fullscreen' : 'Fullscreen'} on={full} onClick={toggleFull}>{full ? <Minimize size={15} /> : <Maximize size={15} />}</Btn>;
  const playBtn = <Btn data-testid="btn-play" tone={snap.playing ? 'crimson' : 'green'} className="!px-2.5" aria-label={snap.playing ? 'Pause time' : 'Play time'} onClick={() => engine.setPlaying(!snap.playing)}>{snap.playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}<span className="hidden md:inline">{snap.playing ? 'Pause' : 'Play'}</span></Btn>;

  if (prefs.bar !== 'open') return (
    <>
      <div className="fixed left-2 top-[calc(8px+var(--sat))] z-40 rounded-lg bg-slate-950/80">{fsBtn}</div>
      <div data-testid="bar-docked" className={cx(PANEL, 'fixed right-2 top-[calc(8px+var(--sat))] z-40 flex items-center gap-1 p-1')}>
        {prefs.bar === 'min' && <>{playBtn}<span className="px-1 text-[11px] tabular-nums text-amber-200">{fmtUtc(snap.timeMs).slice(-5)} UTC</span></>}
        <Btn data-testid="bar-restore" aria-label="Show the top bar" onClick={() => setPrefs({ bar: 'open' })}><ChevronDown size={15} />{prefs.bar === 'min' && 'Bar'}</Btn>
      </div>
    </>
  );
  return (
    <>
      <header data-testid="top-bar" className="fixed inset-x-0 top-0 z-40 pt-[var(--sat)]">
        <div aria-hidden className="absolute inset-0 -z-10 border-b border-white/10 bg-slate-950/80 backdrop-blur-md" />
        <div data-testid="bar-row-1" className={ROW}>
          <div className={SCROLL} onScroll={() => { if (menu) setMenu(null); }}>
            {fsBtn}
            <Btn data-testid="btn-projection" aria-label={s.projection === 'plane' ? 'Morph to globe' : 'Morph to plane'} onClick={() => engine.setSettings({ projection: s.projection === 'plane' ? 'globe' : 'plane' })}>{s.projection === 'plane' ? <><Globe2 size={15} />Globe</> : <><MapIcon size={15} />Plane</>}</Btn>
            {playBtn}
            <Btn data-testid="btn-take-tour" tone={panel === 'tour' ? 'amber' : undefined} on={panel === 'tour'} aria-label="Take a tour of the app" onClick={() => setPanel(panel === 'tour' ? null : 'tour')}><Compass size={14} /><span className="hidden sm:inline">Take a Tour</span></Btn>
            <Btn data-testid="btn-share-view" aria-label="Copy shareable link to this view" onClick={() => shareView(snap)}><Link2 size={14} /><span className="hidden md:inline">Share</span></Btn>
            <Btn data-testid="btn-now" onClick={() => engine.now()}>Now</Btn>
            <Dropdown name="jump" testid="btn-jump" ariaLabel="Jump to a place" width={300} label={<><Search size={14} /><span className="hidden md:inline">Jump…</span></>}><JumpMenu engine={engine} snap={snap} /></Dropdown>
            <Dropdown name="route" testid="btn-route" ariaLabel="From and to route planner" width={320} on={!!snap.route} label={<><Route size={14} /><span className="hidden md:inline">From → To</span></>}><RoutePlanner engine={engine} snap={snap} stops={stops} setStops={setStops} /></Dropdown>
            <Btn data-testid="btn-gps" aria-label="My GPS position" onClick={gps}><LocateFixed size={15} /><span className="hidden md:inline">My GPS</span></Btn>
            <Btn data-testid="btn-minus6" aria-label="Back 6 hours" onClick={() => engine.shiftHours(-6)}>−6h</Btn>
            <Btn data-testid="btn-plus6" aria-label="Forward 6 hours" onClick={() => engine.shiftHours(6)}>+6h</Btn>
            <Btn data-testid="btn-plus12" aria-label="Forward 12 hours" onClick={() => engine.shiftHours(12)}>+12h</Btn>
            <Dropdown name="speed" testid="dd-speed" ariaLabel="Time speed" width={210} label={speedLabel}><Choices value={String(snap.speed)} options={SPEED_OPTS} onChange={(v) => { engine.setSpeed(Number(v)); engine.setPlaying(true); setMenu(null); }} /></Dropdown>
          </div>
          <div className={cx(PINNED, 'gap-2 pl-2')}>
            <label data-testid="header-exag-control" className="flex shrink-0 items-center gap-1.5 text-[11px] tabular-nums text-slate-200" title="Vertical exaggeration for terrain, seabed, and radar aircraft (1× to 500×)">
              <Mountain size={13} className="shrink-0 text-amber-300" />
              <span className="hidden lg:inline text-slate-300">Exag</span>
              <input
                data-testid="header-exag-slider"
                aria-label="Terrain and flight height exaggeration"
                type="range"
                min={FLIGHT_EXAG_MIN}
                max={FLIGHT_EXAG_MAX}
                value={s.flightExag}
                onChange={(e) => engine.setSettings({ flightExag: Number(e.target.value) })}
                className="h-6 w-20 cursor-pointer accent-amber-400 sm:w-28 md:w-36"
              />
              <span data-testid="header-exag-value" className="w-[38px] text-right font-semibold text-amber-300">{Math.round(s.flightExag)}×</span>
            </label>
            <Btn data-testid="bar-min" aria-label="Minimise the top bar" onClick={() => { setMenu(null); setPrefs({ bar: 'min' }); }}><Minus size={15} /></Btn>
            <Btn tone="red" data-testid="bar-close" aria-label="Close the top bar" onClick={() => { setMenu(null); setPrefs({ bar: 'closed' }); }}><X size={15} /></Btn>
          </div>
        </div>
        {prefs.strip === 'open' && (
          <div data-testid="bar-row-2" className={ROW}>
            <div className={SCROLL} onScroll={() => { if (menu) setMenu(null); }}>
              <span role="group" aria-label="View" className="flex shrink-0 gap-0.5"><Btn on={s.viewMode === 'map'} data-testid="view-map" onClick={() => engine.setSettings({ viewMode: 'map' })}><MapIcon size={14} />Map</Btn><Btn on={s.viewMode === 'eye'} data-testid="view-eye" onClick={() => engine.setSettings({ viewMode: 'eye' })}><Eye size={14} />Eye</Btn></span>
              <Dropdown
                name="altitude"
                testid="dd-altitude"
                ariaLabel={`Zoom & eye altitude level ${zoomTier.tier} of ${zoomTier.total}: ${alt ? alt.label : fmtMeters(s.eyeAltitudeM)}`}
                width={292}
                on={s.viewMode === 'eye'}
                label={
                  <span className="inline-flex items-center gap-1.5" title="8 zoom & altitude levels — click to pick Walking through Sun, or scroll wheel to zoom">
                    <span aria-hidden className="inline-flex h-3.5 items-end gap-[2px]">
                      {EYE_ALTITUDES.map((lvl, i) => (
                        <span
                          key={lvl.id}
                          style={{ height: `${32 + i * 9}%` }}
                          className={cx(
                            'w-[2.5px] rounded-[1px] transition-colors',
                            i < zoomTier.tier
                              ? (i >= 5 ? 'bg-amber-300' : 'bg-sky-300')
                              : 'bg-white/25',
                          )}
                        />
                      ))}
                    </span>
                    <span className="font-medium">{alt ? alt.label : fmtMeters(s.eyeAltitudeM)}</span>
                    <span className="tabular-nums text-[10px] font-semibold text-sky-300/90">{zoomTier.tier}/{zoomTier.total}</span>
                  </span>
                }
              >
                <div className="mb-1.5 flex items-center justify-between gap-1 px-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-sky-300/90">Zoom Levels (1–8)</span>
                  <span className="tabular-nums text-[11px] text-slate-400">{fmtMeters(s.eyeAltitudeM)}</span>
                </div>
                <div className="mb-2 grid grid-cols-2 gap-1">
                  <Btn data-testid="zoom-step-down" disabled={zoomTier.tier <= 1 && zoomTier.exact} onClick={() => engine.setSettings({ eyeAltitudeM: stepZoomPreset(s.eyeAltitudeM, -1), viewMode: 'eye' })}>− Lower / Closer</Btn>
                  <Btn data-testid="zoom-step-up" disabled={zoomTier.tier >= zoomTier.total && zoomTier.exact} onClick={() => engine.setSettings({ eyeAltitudeM: stepZoomPreset(s.eyeAltitudeM, 1), viewMode: 'eye' })}>+ Higher / Out</Btn>
                </div>
                <div className="grid grid-cols-1 gap-1">
                  {EYE_ALTITUDES.map((a, i) => {
                    const active = a.meters === s.eyeAltitudeM && s.viewMode === 'eye';
                    return (
                      <Btn
                        key={a.id}
                        data-testid={`zoom-level-${a.id}`}
                        wide
                        on={active}
                        className="!justify-between"
                        onClick={() => { engine.setSettings({ eyeAltitudeM: a.meters, viewMode: 'eye' }); setMenu(null); }}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span className={cx('inline-block w-4 text-left tabular-nums text-[10px] font-bold', i >= 5 ? 'text-amber-300' : 'text-sky-300')}>{i + 1}</span>
                          <span>{a.label}</span>
                        </span>
                        <span className="tabular-nums text-slate-400">{a.id === 'sun' ? '1 au' : fmtMeters(a.meters)}</span>
                      </Btn>
                    );
                  })}
                </div>
                <label className="block px-1 pt-2 text-[11px] text-slate-400">
                  Continuous altitude: {fmtMeters(s.eyeAltitudeM)}
                  <input type="range" min={0} max={1000} value={toSlider(s.eyeAltitudeM)} onChange={(e) => engine.setSettings({ eyeAltitudeM: fromSlider(Number(e.target.value)), viewMode: 'eye' })} className="h-7 w-full accent-sky-400" />
                </label>
                {s.viewMode === 'eye' && (
                  <div className="mt-1 grid grid-cols-2 gap-1 border-t border-white/10 pt-2">
                    <Btn data-testid="btn-eye-reset-angle" onClick={() => engine.resetLook()}>Reset angle</Btn>
                    <Btn data-testid="btn-eye-to-map" onClick={() => { engine.setSettings({ viewMode: 'map' }); setMenu(null); }}>Map overview</Btn>
                  </div>
                )}
                <p className="px-1 pt-1.5 text-[10px] leading-snug text-slate-400">Drag to view any 3D angle · Scroll wheel zooms in or pulls out into space.</p>
              </Dropdown>
              <Dropdown name="tilt" testid="dd-tilt" ariaLabel="Tilt and focus" width={230} label={<><SlidersHorizontal size={14} />Tilt {Math.round(s.tiltDeg)}°</>}>
                <label className="block px-1 text-[11px] text-slate-400">Camera tilt<input type="range" min={0} max={85} value={s.tiltDeg} onChange={(e) => engine.setSettings({ tiltDeg: Number(e.target.value) })} className="h-7 w-full accent-sky-400" /></label>
                <SectionTitle>Focus on</SectionTitle>
                <div className="grid grid-cols-2 gap-1"><Btn onClick={() => engine.flyTo(snap.npc)}><Crosshair size={13} />Observer</Btn><Btn onClick={() => engine.flyTo(snap.sky.sun, { distance: 130 })}>Sun</Btn><Btn onClick={() => engine.flyTo(snap.sky.moon, { distance: 130 })}>Moon</Btn><Btn onClick={() => engine.resetView()}>Whole Earth</Btn></div>
              </Dropdown>
              <Dropdown name="inspect" testid="dd-inspect" ariaLabel="Inspect mode" width={270} on={s.terrainMode !== 'terrain' || s.analemma !== 'off'} label={<><Search size={14} />{TERRAIN_OPTS.find((o) => o.id === s.terrainMode)?.label}</>}>
                <Choices value={s.terrainMode} options={TERRAIN_OPTS} onChange={(v) => { engine.setSettings({ terrainMode: v }); }} />
                <SectionTitle>Analemma</SectionTitle><Choices value={s.analemma} options={ANALEMMA_OPTS} onChange={analemma} />
              </Dropdown>
                            <Dropdown name="water" testid="dd-water" ariaLabel="Water and sea level mode" width={230} label={<><Droplets size={14} />{s.drainWater ? 'Dry Earth' : (s.flightExag === 1 && !s.drainWater) ? 'Flat seas 0m' : 'Water On'}</>}>
                <SectionTitle>Sea level & water mode</SectionTitle>
                <div className="grid grid-cols-1 gap-1">
                  <Btn wide on={!s.drainWater && s.flightExag > 1} onClick={() => { engine.setSettings({ drainWater: false, flightExag: 100 }); setMenu(null); }}>Water on (Standard sea level)</Btn>
                  <Btn wide on={!s.drainWater && s.flightExag <= 1} onClick={() => { engine.setSettings({ drainWater: false, flightExag: 1 }); setMenu(null); }}>Flat seas at 0 level (0m datum)</Btn>
                  <Btn wide on={s.drainWater} onClick={() => { engine.setSettings({ drainWater: true }); setMenu(null); }}>Dry Earth (Expose seabed & trenches)</Btn>
                </div>
              </Dropdown>
              <Dropdown name="shading" testid="dd-shading" ariaLabel="Relief shading style" width={260} on={s.shadingStyle !== 'satellite'} label={<><Layers size={14} />{shadingStyleMeta(s.shadingStyle).shortLabel}</>}>
                <SectionTitle>Shaded relief style</SectionTitle>
                <Choices value={s.shadingStyle} options={SHADING_OPTS} onChange={(v) => engine.setSettings({ shadingStyle: v })} />
                <p className="px-1 py-1.5 text-[11px] leading-snug text-slate-400">{shadingStyleMeta(s.shadingStyle).hint}</p>
                <SectionTitle>Engraved detail</SectionTitle>
                <Toggle on={s.reliefContours} onChange={(v) => engine.setSettings({ reliefContours: v })}>Contour lines</Toggle>
                <Toggle on={s.reliefHachures} onChange={(v) => engine.setSettings({ reliefHachures: v })}>Rock cliff hachures</Toggle>
              </Dropdown>
              <Dropdown name="location" testid="dd-location" ariaLabel="Observer location" width={240} label={<><MapPin size={14} />{fmtLat(snap.npc.lat)} {fmtLon(snap.npc.lon)}</>}>
                <p className="px-1 pb-1 tabular-nums text-slate-300">Observer: {snap.npc.lat.toFixed(4)}, {snap.npc.lon.toFixed(4)}</p>
                <div className="grid grid-cols-2 gap-1"><Btn onClick={() => { engine.flyTo(snap.npc); setMenu(null); }}>Centre map</Btn><Btn onClick={gps}>My GPS</Btn><Btn onClick={() => { engine.select({ kind: 'point', id: `${snap.npc.lat.toFixed(3)},${snap.npc.lon.toFixed(3)}`, label: 'Observer', lat: snap.npc.lat, lon: snap.npc.lon }); setMenu(null); }}>Details</Btn><Btn onClick={() => setMenu('jump')}>Jump…</Btn></div>
                <SectionTitle>Arrow keys and pad move</SectionTitle><Choices value={s.steerTarget} options={[{ id: 'npc', label: 'Observer' }, { id: 'camera', label: 'Map' }]} onChange={(v) => engine.setSettings({ steerTarget: v })} />
              </Dropdown>
              <Dropdown name="weather" testid="dd-weather" ariaLabel="Weather" width={235} on={s.showClouds || s.showJetStreams || s.terrainMode === 'weather' || s.showVolcanoes} label={<><CloudSun size={14} />Weather</>}>
                <Toggle on={s.showClouds} onChange={(v) => engine.setSettings({ showClouds: v })}>3D clouds</Toggle><Toggle on={s.showJetStreams} onChange={(v) => engine.setSettings({ showJetStreams: v })}>Jet streams &amp; wind flow</Toggle><Toggle on={s.terrainMode === 'weather'} onChange={(v) => engine.setSettings({ terrainMode: v ? 'weather' : 'terrain' })}>Weather map</Toggle><Toggle on={s.showVolcanoes} onChange={(v) => engine.setSettings({ showVolcanoes: v })}>Volcanoes &amp; Ring of Fire</Toggle><Toggle on={s.showDisasters} onChange={(v) => engine.setSettings({ showDisasters: v })}>Natural disasters</Toggle><Toggle on={s.showAurora} onChange={(v) => engine.setSettings({ showAurora: v })}>Aurora</Toggle>
              </Dropdown>
              <Dropdown name="solar" testid="dd-solar" ariaLabel="Solar time" width={300} label={<><Clock size={14} /><span className="tabular-nums">{fmtUtc(snap.timeMs).slice(-5)}</span></>}>
                <SunTravelBar engine={engine} snap={snap} bare />
                <label className="mt-2 block px-1 text-[11px] text-slate-400">Date and time (UTC)<input type="datetime-local" value={new Date(snap.timeMs).toISOString().slice(0, 16)} onChange={(e) => { const t = Date.parse(`${e.target.value}Z`); if (!Number.isNaN(t)) engine.setTime(t); }} className="mt-1 h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2 text-[16px] text-slate-100 md:text-[13px]" /></label>
                <p className="px-1 py-2 text-slate-300"><Sun size={13} className="mr-1 inline text-amber-300" />Observer’s solar time {String(Math.floor(snap.sky.solarTimeHours)).padStart(2, '0')}:{String(Math.floor((snap.sky.solarTimeHours % 1) * 60)).padStart(2, '0')}</p>
                <Toggle on={s.showSunClock} onChange={(v) => engine.setSettings({ showSunClock: v })}>12-hour Sun clock</Toggle><Toggle on={s.showTimeZones} onChange={(v) => engine.setSettings({ showTimeZones: v })}>Time zones</Toggle>
              </Dropdown>
              <Dropdown name="elevation" testid="dd-elevation" ariaLabel="Elevation and Sun height" width={240} label={<><Mountain size={14} />{fmtMeters(snap.npc.elevationM)}</>}>
                <dl className="grid grid-cols-[1fr_auto] gap-y-1 px-1 tabular-nums"><dt className="text-slate-400">{snap.npc.elevationM < 0 ? 'Seabed at observer' : 'Ground at observer'}</dt><dd>{fmtMeters(snap.npc.elevationM)}</dd><dt className="text-slate-400">Eye height above it</dt><dd>{fmtMeters(s.eyeAltitudeM)}</dd><dt className="text-slate-400">Sun altitude</dt><dd>{snap.sky.sunAltitude.toFixed(1)}°</dd><dt className="text-slate-400">Moon altitude</dt><dd>{snap.sky.moonAltitude.toFixed(1)}°</dd><dt className="text-slate-400">Light</dt><dd className="capitalize">{snap.sky.twilight === 'day' || snap.sky.twilight === 'night' ? snap.sky.twilight : `${snap.sky.twilight} twilight`}</dd></dl>
                <Btn wide className="mt-2" onClick={() => engine.setSettings({ terrainMode: 'reliefSlope' })}>Show relief colours</Btn>
              </Dropdown>
            </div>
            <div className={PINNED}><Btn data-testid="strip-min" aria-label="Minimise the view strip" onClick={() => { setMenu(null); setPrefs({ strip: 'min' }); }}><Minus size={15} /></Btn><Btn tone="red" data-testid="strip-close" aria-label="Close the view strip" onClick={() => { setMenu(null); setPrefs({ strip: 'closed' }); }}><X size={15} /></Btn></div>
          </div>
        )}
      </header>
      {prefs.strip !== 'open' && <div data-testid="strip-docked" className={cx(PANEL, 'fixed right-2 top-[calc(44px+var(--sat))] z-30 p-0.5')}><Btn data-testid="strip-restore" aria-label="Show the view strip" onClick={() => setPrefs({ strip: 'open' })}><ChevronDown size={15} />{prefs.strip === 'min' && 'Views'}</Btn></div>}
    </>
  );
}
