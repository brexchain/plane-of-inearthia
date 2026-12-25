import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { CompassAndLegend } from './components/CompassAndLegend';
import { ContextMenu } from './components/ContextMenu';
import { DEFAULT_PREFS, HudUiContext, useHudUi, type DockState, type HudPrefs, type HudUi, type PanelId } from './components/hudKit';
import { IosBottomDock } from './components/IosBottomDock';
import { LoadingScreen } from './components/LoadingScreen';
import { MainInspectionBar } from './components/MainInspectionBar';
import { MobileThumbPad } from './components/MobileThumbPad';
import { OfflineIndicator } from './components/OfflineIndicator';
import { RulerHud } from './components/RulerHud';
import { SideWorkspaceDock } from './components/SideWorkspaceDock';
import { Steuerungskugel } from './components/Steuerungskugel';
import { SunTravelBar } from './components/SunTravelBar';
import { EarthEngine } from './engine/EarthEngine';
import { decodeShareHash, shareStateToSettings } from './engine/shareLink';
import { exposeEngine } from './engine/testBridge';
import { useDraggablePanel } from './hooks/useDraggablePanel';
import type { CardProps, EngineSettings, EngineSnapshot, HudProps, IEarthEngine, Selection } from './types/earth';

const ControlDrawer = lazy(() => import('./components/ControlDrawer').then((m) => ({ default: m.ControlDrawer })));
const FlightRadarPanel = lazy(() => import('./components/FlightRadarPanel').then((m) => ({ default: m.FlightRadarPanel })));
const TourPanel = lazy(() => import('./components/TourPanel').then((m) => ({ default: m.TourPanel })));
const FlightLauncher = lazy(() => import('./components/hudLaunchers').then((m) => ({ default: m.FlightLauncher })));
const RaceLauncher = lazy(() => import('./components/hudLaunchers').then((m) => ({ default: m.RaceLauncher })));
const FreeFlightHud = lazy(() => import('./components/FreeFlightHud').then((m) => ({ default: m.FreeFlightHud })));
const RaceHudOverlay = lazy(() => import('./components/RaceHudOverlay').then((m) => ({ default: m.RaceHudOverlay })));
const LocalGroundHud = lazy(() => import('./components/LocalGroundHud').then((m) => ({ default: m.LocalGroundHud })));
const CityPairFlightHud = lazy(() => import('./components/CityPairFlightHud').then((m) => ({ default: m.CityPairFlightHud })));
const WeatherPanel = lazy(() => import('./components/WeatherPanel').then((m) => ({ default: m.WeatherPanel })));
const GeoInfoCard = lazy(() => import('./components/GeoInfoCard').then((m) => ({ default: m.GeoInfoCard })));
const AntarcticaStationCard = lazy(() => import('./components/AntarcticaStationCard').then((m) => ({ default: m.AntarcticaStationCard })));
const TfeUnionCard = lazy(() => import('./components/TfeUnionCard').then((m) => ({ default: m.TfeUnionCard })));
const HistoryNameCard = lazy(() => import('./components/HistoryNameCard').then((m) => ({ default: m.HistoryNameCard })));
const LidarSiteOverlay = lazy(() => import('./components/LidarSiteOverlay').then((m) => ({ default: m.LidarSiteOverlay })));
const DisasterDetailCard = lazy(() => import('./components/DisasterDetailCard').then((m) => ({ default: m.DisasterDetailCard })));
const VolcanoDetailCard = lazy(() => import('./components/VolcanoDetailCard').then((m) => ({ default: m.VolcanoDetailCard })));
const FlightCockpitCard = lazy(() => import('./components/FlightCockpitCard').then((m) => ({ default: m.FlightCockpitCard })));
const YachtJourneyCard = lazy(() => import('./components/YachtJourneyCard').then((m) => ({ default: m.YachtJourneyCard })));
const IssCockpitCard = lazy(() => import('./components/IssCockpitCard').then((m) => ({ default: m.IssCockpitCard })));
const CernLhcCard = lazy(() => import('./components/CernLhcCard').then((m) => ({ default: m.CernLhcCard })));
const LunarEyepiecePanel = lazy(() => import('./components/LunarEyepiecePanel').then((m) => ({ default: m.LunarEyepiecePanel })));

function cardFor(s: Selection): ComponentType<CardProps> {
  switch (s.kind) {
    case 'antarctica': return s.id === 'union-glacier' ? TfeUnionCard : AntarcticaStationCard;
    case 'history': return HistoryNameCard; case 'lidar': return LidarSiteOverlay; case 'volcano': return VolcanoDetailCard; case 'disaster': return DisasterDetailCard; case 'flight': return FlightCockpitCard;
    case 'yacht': return YachtJourneyCard; case 'iss': return IssCockpitCard; case 'cern': return CernLhcCard; case 'moon': return LunarEyepiecePanel;
    default: return GeoInfoCard;
  }
}

// ── persisted preferences. Only border/grid toggles persist across fresh loads so the curated Eduard Warm globe preset always opens cleanly; share-link hashes always win.
const PREFS_KEY = 'plane-of-inertia.hud.v1', VIEW_KEY = 'plane-of-inertia.view.v2';
const read = (k: string): Record<string, unknown> => { try { const v: unknown = JSON.parse(localStorage.getItem(k) ?? '{}'); return v && typeof v === 'object' ? (v as Record<string, unknown>) : {}; } catch { return {}; } };
const write = (k: string, v: unknown): void => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked: keep going without it */ } };
const isDock = (v: unknown): v is DockState => v === 'open' || v === 'min' || v === 'closed';
function loadPrefs(): HudPrefs { const r = read(PREFS_KEY), d = DEFAULT_PREFS, b = (k: 'compass' | 'gyro' | 'steer'): boolean => (typeof r[k] === 'boolean' ? r[k] : d[k]); return { bar: isDock(r['bar']) ? r['bar'] : d.bar, strip: isDock(r['strip']) ? r['strip'] : d.strip, compass: b('compass'), gyro: b('gyro'), steer: b('steer') }; }
function loadView(): Partial<EngineSettings> {
  const r = read(VIEW_KEY), o: Partial<EngineSettings> = {};
  if (typeof r['showBorders'] === 'boolean') o.showBorders = r['showBorders']; if (typeof r['showGraticule'] === 'boolean') o.showGraticule = r['showGraticule'];
  return o;
}
function useMobile(): boolean { const q = '(max-width: 767px)', [m, setM] = useState(() => matchMedia(q).matches); useEffect(() => { const l = matchMedia(q), f = (): void => setM(l.matches); l.addEventListener('change', f); return () => l.removeEventListener('change', f); }, []); return m; }

export function App() {
  const host = useRef<HTMLDivElement>(null), [engine, setEngine] = useState<IEarthEngine | null>(null), [snap, setSnap] = useState<EngineSnapshot | null>(null), [fatal, setFatal] = useState<Error | null>(null);
  const [prefs, setPrefsState] = useState(loadPrefs), [panel, setPanelState] = useState<PanelId | null>(null), [menu, setMenu] = useState<string | null>(null), [msg, setMsg] = useState<{ id: number; text: string } | null>(null), mobile = useMobile();
  useEffect(() => {
    let e: EarthEngine; try { e = new EarthEngine(host.current!); } catch (err) { setFatal(err instanceof Error ? err : new Error(String(err))); return; }
    const shared = decodeShareHash(window.location.hash);
    if (shared) {
      if (shared.timeMs !== undefined) e.setTime(shared.timeMs);
      e.setPlaying(shared.playing);
      e.setNpc({ lat: shared.lat, lon: shared.lon });
      e.setSettings({ ...loadView(), ...shareStateToSettings(shared) });
      e.flyTo({ lat: shared.lat, lon: shared.lon }, { distance: shared.distance, tiltDeg: shared.tiltDeg, azDeg: shared.azDeg, durationMs: 0 });
    } else {
      e.setSettings(loadView());
    }
    exposeEngine(e); setEngine(e); const off = e.subscribe(setSnap); return () => { off(); e.dispose(); exposeEngine(undefined); };
  }, []);
  const setPrefs = useCallback((p: Partial<HudPrefs>) => setPrefsState((o) => { const n = { ...o, ...p }; write(PREFS_KEY, n); return n; }), []);
  const setPanel = useCallback((p: PanelId | null) => { setPanelState(p); setMenu(null); }, []);
  const notify = useCallback((text: string) => setMsg({ id: Date.now(), text }), []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 2600); return () => clearTimeout(t); }, [msg]);
  const ui = useMemo<HudUi>(() => ({ prefs, setPrefs, panel, setPanel, menu, setMenu, notify, mobile }), [prefs, setPrefs, panel, setPanel, menu, notify, mobile]);
  const { showBorders, showGraticule } = snap?.settings ?? {};
  useEffect(() => { if (typeof showBorders === 'boolean') write(VIEW_KEY, { showBorders, showGraticule }); }, [showBorders, showGraticule]);
  const selKind = snap?.selection?.kind ?? null;
  const selKey = snap?.selection ? `${snap.selection.kind}:${snap.selection.id}` : null;
  // A newly picked thing replaces other sheets, except keep Radar open when picking a flight to inspect inline
  useEffect(() => {
    if (!selKey) return;
    setPanelState((cur) => (cur === 'radar' && selKind === 'flight' ? cur : null));
  }, [selKey, selKind]);
  if (fatal) throw fatal;
  const p = engine && snap ? { engine, snap } : null;
  return (
    <HudUiContext.Provider value={ui}>
      <div ref={host} data-testid="earth-canvas" className="fixed inset-0" />
      {p && p.snap.mode === 'explore' && <ExploreHud {...p} host={host.current} />}
      <Suspense fallback={null}>{p?.snap.mode === 'flight' && p.snap.flight && <FreeFlightHud {...p} />}{p?.snap.mode === 'race' && p.snap.race && <RaceHudOverlay {...p} />}</Suspense>
      {msg && <div key={msg.id} role="status" className="pointer-events-none fixed left-1/2 top-[calc(var(--hud-top)+34px)] z-[55] max-w-[80vw] -translate-x-1/2 rounded-full border border-white/15 bg-slate-950/95 px-4 py-2 text-center text-[12px] shadow-xl">{msg.text}</div>}
      <LoadingScreen snap={snap} />
    </HudUiContext.Provider>
  );
}

function ExploreHud({ engine, snap, host }: HudProps & { host: HTMLElement | null }) {
  const { panel, prefs, mobile } = useHudUi(), s = snap.settings, p = { engine, snap }, sel = snap.selection, Card = sel ? cardFor(sel) : null, showSteer = prefs.steer && !(mobile && (panel || sel));
  const close = useCallback(() => engine.select(null), [engine]), weather = s.showClouds || s.terrainMode === 'weather';
  return (
    <>
      <MainInspectionBar {...p} /><CompassAndLegend {...p} />{mobile ? <IosBottomDock {...p} /> : <SideWorkspaceDock {...p} />}<OfflineIndicator /><ContextMenu {...p} host={host} />
      <div data-testid="hud-info" className="hud-info no-scrollbar">
        <RulerHud {...p} />
        <AppErrorBoundary label="Readout"><Suspense fallback={null}>{snap.route && <CityPairFlightHud {...p} />}{s.viewMode === 'eye' && <LocalGroundHud {...p} />}{weather && <WeatherPanel {...p} />}</Suspense></AppErrorBoundary>
      </div>
      {!mobile && <div className="fixed bottom-2 left-1/2 z-20 w-[420px] max-w-[calc(100vw-760px)] min-w-[300px] -translate-x-1/2"><SunTravelBar {...p} /></div>}
      {showSteer && <SteerCluster {...p} />}
      <AppErrorBoundary key={panel ?? sel?.id ?? 'none'} label="This panel">
        <Suspense fallback={null}>
          {panel === 'drawer' && <ControlDrawer {...p} />}{panel === 'radar' && <FlightRadarPanel {...p} />}{panel === 'tour' && <TourPanel {...p} />}{panel === 'flight' && <FlightLauncher {...p} />}{panel === 'race' && <RaceLauncher {...p} />}
          {!panel && Card && sel && <div data-testid="card" className="hud-card" key={`${sel.kind}:${sel.id}`}><Card {...p} selection={sel} onClose={close} /></div>}
        </Suspense>
      </AppErrorBoundary>
    </>
  );
}
function SteerCluster(p: HudProps) {
  const { ref, offset, handle } = useDraggablePanel();
  return (
    <div className="hud-steer flex justify-center md:justify-center">
      <div ref={ref} className="flex w-full items-end justify-between px-3 md:w-auto md:gap-4 md:px-0" style={{ translate: `${offset.x}px ${offset.y}px` }}>
        <MobileThumbPad {...p} /><span {...handle} className="pointer-events-auto mb-1 hidden h-8 items-center rounded-full border border-white/10 bg-slate-950/70 px-3 text-[11px] text-slate-400 md:flex">Drag</span><Steuerungskugel {...p} />
      </div>
    </div>
  );
}
