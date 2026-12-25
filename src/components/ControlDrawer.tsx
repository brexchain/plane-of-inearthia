import { useState, type ReactNode } from 'react';
import type { EngineSettings, HudProps } from '../types/earth';
import { Btn, Choices, SectionTitle, Sheet, Toggle, useHudUi } from './hudKit';
import { ANALEMMA_OPTS, DOME_OPTS, FLIP_OPTS, HISTORY_OPTS, MAGNETIC_OPTS, SHADING_OPTS, TERRAIN_OPTS } from './hudLabels';
import { PWAInstallButton } from './PWAInstallButton';
type BoolKey = { [K in keyof EngineSettings]: EngineSettings[K] extends boolean ? K : never }[keyof EngineSettings];
const TABS = [{ id: 'world', label: 'World' }, { id: 'sky', label: 'Sky' }, { id: 'history', label: 'History' }, { id: 'live', label: 'Live' }] as const;
type Tab = (typeof TABS)[number]['id'];

export function ControlDrawer({ engine, snap }: HudProps) {
  const { setPanel } = useHudUi(), s = snap.settings, [tab, setTab] = useState<Tab>('world');
  const T = ({ k, children, hint }: { k: BoolKey; children: ReactNode; hint?: string }) => <Toggle on={s[k]} hint={hint} onChange={(v) => { if (k === 'rulerActive' && !v) engine.clearRuler(); engine.setSettings({ [k]: v }); }}>{children}{hint && <span className="block text-[11px] text-slate-400">{hint}</span>}</Toggle>;
  return (
    <Sheet title="Layers and view" testid="drawer" onClose={() => setPanel(null)}>
      <div role="tablist" className="mb-1 grid grid-cols-4 gap-1">{TABS.map((t) => <Btn key={t.id} role="tab" aria-selected={tab === t.id} on={tab === t.id} data-testid={`drawer-tab-${t.id}`} onClick={() => setTab(t.id)}>{t.label}</Btn>)}</div>
      {tab === 'world' && <>
        <SectionTitle>Shape</SectionTitle><Choices value={s.projection} options={[{ id: 'plane', label: 'Plane' }, { id: 'globe', label: 'Globe' }]} onChange={(v) => engine.setSettings({ projection: v })} />
        <SectionTitle>Side</SectionTitle><Choices cols={3} value={s.flip} options={FLIP_OPTS} onChange={(v) => engine.setSettings({ flip: v })} />
        <SectionTitle>Inspect</SectionTitle><Choices value={s.terrainMode} options={TERRAIN_OPTS} onChange={(v) => engine.setSettings({ terrainMode: v })} />
        <SectionTitle>Topography & detail</SectionTitle>
        <T k="drainWater" hint="Exposes bare ocean seabed, trenches, mid-ocean ridges & dry lakebeds">Drain oceans & lakes</T>
        <div className="pt-1"><Choices cols={2} value={s.shadingStyle} options={SHADING_OPTS} onChange={(v) => engine.setSettings({ shadingStyle: v })} /></div>
        <T k="reliefContours" hint="Anti-aliased major & minor elevation and depth lines">Contour lines</T>
        <T k="reliefHachures" hint="Swiss engraved cliff striations along steep walls & trenches">Rock cliff hachures</T>
        <div className="pt-1"><Choices cols={3} value={s.reliefDetail} options={[{ id: 'auto', label: 'Auto LOD' }, { id: 'high', label: 'High mesh' }, { id: 'ultra', label: 'Ultra 1M' }]} onChange={(v) => engine.setSettings({ reliefDetail: v })} /></div>
        <SectionTitle>Map</SectionTitle><T k="showBorders">Borders and coastlines</T><T k="showGraticule">Latitude and longitude grid</T><T k="showCities">Starter cities</T><T k="showPeaks">Mountain peaks</T><T k="showRivers">Rivers</T><T k="showWildlife">Wildlife</T><T k="showBathymetryFlow">Trenches and deep currents</T><T k="rulerActive">Distance ruler</T>
      </>}
      {tab === 'sky' && <>
        <SectionTitle>Overlays</SectionTitle><T k="showSunClock">12-hour Sun clock</T><T k="showTimeZones">Time zones</T><T k="showConstellations">Constellations</T><T k="showWanderingStars">Wandering stars (planets)</T><T k="showAurora">Aurora</T>
        <SectionTitle>Analemma</SectionTitle><Choices value={s.analemma} options={ANALEMMA_OPTS} onChange={(v) => engine.setSettings(v === 'off' ? { analemma: v } : { analemma: v, projection: v.endsWith('Globe') ? 'globe' : 'plane' })} />
        <SectionTitle>Vision dome</SectionTitle><Choices value={s.dome} options={DOME_OPTS} onChange={(v) => engine.setSettings({ dome: v })} />
        <SectionTitle>Magnetic field</SectionTitle><Choices value={s.magneticPreset} options={MAGNETIC_OPTS} onChange={(v) => engine.setSettings({ magneticPreset: v })} />
        {s.magneticPreset && <div className="pt-1"><Choices value={s.magneticCurrent} options={[{ id: 'DC', label: 'DC flow' }, { id: 'AC', label: 'AC flow' }]} onChange={(v) => engine.setSettings({ magneticCurrent: v })} /></div>}
        <div className="grid grid-cols-2 gap-1 pt-2"><Btn onClick={() => { engine.select({ kind: 'cern', id: 'lhc', label: 'CERN LHC', lat: 46.2338, lon: 6.0532 }); setPanel(null); }}>Compare CERN LHC</Btn><Btn onClick={() => { engine.select({ kind: 'moon', id: 'moon', label: 'Moon', lat: snap.sky.moon.lat, lon: snap.sky.moon.lon }); setPanel(null); }}>Moon eyepiece</Btn></div>
      </>}
      {tab === 'history' && <>
        <SectionTitle>Places through time</SectionTitle><T k="showHistoryNames">Antique names</T><T k="showLidarSites">LiDAR archaeology</T><T k="showPyramids">Pyramids</T><T k="showAntarctica">Antarctic stations</T><T k="showKobayashi" hint="Fictional names inspired by a 1907-attributed map. They appear at or beyond Antarctica.">Kobayashi outer lands</T>
        <SectionTitle>Historical map</SectionTitle><Choices value={s.historicalMap} options={HISTORY_OPTS} onChange={(v) => engine.setSettings({ historicalMap: v })} />
        {s.historicalMap && <label className="block px-1 pt-2 text-[11px] text-slate-400">Map opacity {Math.round(s.historicalMapOpacity * 100)}%<input type="range" min={10} max={100} value={s.historicalMapOpacity * 100} onChange={(e) => engine.setSettings({ historicalMapOpacity: Number(e.target.value) / 100 })} className="h-7 w-full accent-sky-400" /></label>}
      </>}
      {tab === 'live' && <>
        <SectionTitle>Sky and weather</SectionTitle><T k="showClouds">3D clouds</T><T k="showDisasters">Natural disasters</T><T k="showIss">ISS orbit</T>
        <SectionTitle>Traffic</SectionTitle><T k="showFlights">Commercial flight routes</T><T k="showYachts">World-record yachts</T><T k="showCables">Subsea cables</T>
        <div className="pt-2"><PWAInstallButton /></div>
        <p className="px-1 pt-3 text-[11px] leading-relaxed text-slate-400">The flat disk is an azimuthal equidistant projection used as a visualisation. Borders: Natural Earth. Relief: AWS Terrain Tiles (ETOPO1, SRTM and others). Imagery: NASA.</p>
      </>}
    </Sheet>
  );
}
