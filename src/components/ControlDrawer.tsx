import { useState, type ReactNode } from 'react';
import type { EngineSettings, HudProps, IEarthEngine } from '../types/earth';
import { Btn, Choices, SectionTitle, Sheet, Toggle, useHudUi } from './hudKit';
import { ANALEMMA_OPTS, DOME_OPTS, FLIP_OPTS, HISTORY_OPTS, MAGNETIC_OPTS, SHADING_OPTS, TERRAIN_OPTS } from './hudLabels';
import { PWAInstallButton } from './PWAInstallButton';
type BoolKey = { [K in keyof EngineSettings]: EngineSettings[K] extends boolean ? K : never }[keyof EngineSettings];
const TABS = [{ id: 'world', label: 'World' }, { id: 'sky', label: 'Sky' }, { id: 'history', label: 'History' }, { id: 'live', label: 'Live' }] as const;
type Tab = (typeof TABS)[number]['id'];

function SettingToggle({ k, settings, engine, children, hint }: { k: BoolKey; settings: EngineSettings; engine: IEarthEngine; children: ReactNode; hint?: string }) {
  return (
    <Toggle
      testid={`toggle-${k}`}
      on={settings[k]}
      hint={hint}
      onChange={(v) => {
        if (k === 'rulerActive' && !v) engine.clearRuler();
        engine.setSettings({ [k]: v });
      }}
    >
      {children}
      {hint && <span className="block text-[11px] text-slate-400">{hint}</span>}
    </Toggle>
  );
}

export function ControlDrawer({ engine, snap }: HudProps) {
  const { setPanel } = useHudUi(), s = snap.settings, [tab, setTab] = useState<Tab>('world');
  const toggleProps = { settings: s, engine };
  return (
    <Sheet title="Layers and view" testid="drawer" onClose={() => setPanel(null)}>
      <div role="tablist" className="mb-1 grid grid-cols-4 gap-1">{TABS.map((t) => <Btn key={t.id} role="tab" aria-selected={tab === t.id} on={tab === t.id} data-testid={`drawer-tab-${t.id}`} onClick={() => setTab(t.id)}>{t.label}</Btn>)}</div>
      {tab === 'world' && <>
        <SectionTitle>Shape</SectionTitle><Choices value={s.projection} options={[{ id: 'plane', label: 'Plane' }, { id: 'globe', label: 'Globe' }]} onChange={(v) => engine.setSettings({ projection: v })} />
        <SectionTitle>Side</SectionTitle><Choices cols={3} value={s.flip} options={FLIP_OPTS} onChange={(v) => engine.setSettings({ flip: v })} />
        <SectionTitle>Inspect</SectionTitle><Choices value={s.terrainMode} options={TERRAIN_OPTS} onChange={(v) => engine.setSettings({ terrainMode: v })} />
        <SectionTitle>Topography & detail</SectionTitle>
        <SettingToggle {...toggleProps} k="drainWater" hint="Exposes bare ocean seabed, trenches, mid-ocean ridges & dry lakebeds">Drain oceans & lakes</SettingToggle>
        <div className="pt-1"><Choices cols={2} value={s.shadingStyle} options={SHADING_OPTS} onChange={(v) => engine.setSettings({ shadingStyle: v })} /></div>
        <SettingToggle {...toggleProps} k="reliefContours" hint="Anti-aliased major & minor elevation and depth lines">Contour lines</SettingToggle>
        <SettingToggle {...toggleProps} k="reliefHachures" hint="Swiss engraved cliff striations along steep walls & trenches">Rock cliff hachures</SettingToggle>
        <div className="pt-1"><Choices cols={3} value={s.reliefDetail} options={[{ id: 'auto', label: 'Auto LOD' }, { id: 'high', label: 'High mesh' }, { id: 'ultra', label: 'Ultra 1M' }]} onChange={(v) => engine.setSettings({ reliefDetail: v })} /></div>
        <SectionTitle>Map</SectionTitle><SettingToggle {...toggleProps} k="showBorders">Borders and coastlines</SettingToggle><SettingToggle {...toggleProps} k="showGraticule">Latitude and longitude grid</SettingToggle><SettingToggle {...toggleProps} k="showCities">Starter cities</SettingToggle><SettingToggle {...toggleProps} k="showPeaks">Mountain peaks</SettingToggle><SettingToggle {...toggleProps} k="showVolcanoes" hint="Active volcanoes, calderas & the 40,000 km Pacific Ring of Fire">Volcanoes & Ring of Fire</SettingToggle><SettingToggle {...toggleProps} k="showRivers">Rivers</SettingToggle><SettingToggle {...toggleProps} k="showWildlife">Wildlife</SettingToggle><SettingToggle {...toggleProps} k="showBathymetryFlow">Trenches and deep currents</SettingToggle><SettingToggle {...toggleProps} k="rulerActive">Distance ruler</SettingToggle>
      </>}
      {tab === 'sky' && <>
        <SectionTitle>Overlays</SectionTitle><SettingToggle {...toggleProps} k="showSunClock">12-hour Sun clock</SettingToggle><SettingToggle {...toggleProps} k="showTimeZones">Time zones</SettingToggle><SettingToggle {...toggleProps} k="showConstellations">Constellations</SettingToggle><SettingToggle {...toggleProps} k="showWanderingStars">Wandering stars (planets)</SettingToggle><SettingToggle {...toggleProps} k="showAurora">Aurora</SettingToggle>
        <SectionTitle>Analemma</SectionTitle><Choices value={s.analemma} options={ANALEMMA_OPTS} onChange={(v) => engine.setSettings(v === 'off' ? { analemma: v } : { analemma: v, projection: v.endsWith('Globe') ? 'globe' : 'plane' })} />
        <SectionTitle>Vision dome</SectionTitle><Choices value={s.dome} options={DOME_OPTS} onChange={(v) => engine.setSettings({ dome: v })} />
        <SectionTitle>Magnetic field</SectionTitle><Choices value={s.magneticPreset} options={MAGNETIC_OPTS} onChange={(v) => engine.setSettings({ magneticPreset: v })} />
        {s.magneticPreset && <div className="pt-1"><Choices value={s.magneticCurrent} options={[{ id: 'DC', label: 'DC flow' }, { id: 'AC', label: 'AC flow' }]} onChange={(v) => engine.setSettings({ magneticCurrent: v })} /></div>}
        <div className="grid grid-cols-2 gap-1 pt-2"><Btn onClick={() => { engine.select({ kind: 'cern', id: 'lhc', label: 'CERN LHC', lat: 46.2338, lon: 6.0532 }); setPanel(null); }}>Compare CERN LHC</Btn><Btn onClick={() => { engine.select({ kind: 'moon', id: 'moon', label: 'Moon', lat: snap.sky.moon.lat, lon: snap.sky.moon.lon }); setPanel(null); }}>Moon eyepiece</Btn></div>
      </>}
      {tab === 'history' && <>
        <SectionTitle>Places through time</SectionTitle><SettingToggle {...toggleProps} k="showHistoryNames" hint="Classical city & civilization names across all eras">Antique names</SettingToggle><SettingToggle {...toggleProps} k="showLidarSites" hint="Stonehenge, Carnac, Nazca Lines, Atacama Giant, Machu Picchu & more">Ancient sites & geoglyphs</SettingToggle><SettingToggle {...toggleProps} k="showPyramids" hint="Giza, Chichén Itzá, Teotihuacan, Meroë, Borobudur & more">Pyramids</SettingToggle><SettingToggle {...toggleProps} k="showAntarctica">Antarctic stations</SettingToggle><SettingToggle {...toggleProps} k="showKobayashi" hint="Fictional 1907-attributed outer lands (Plane mode only, beyond Antarctica)">Kobayashi outer lands</SettingToggle>
        <SectionTitle>Historical map</SectionTitle><Choices value={s.historicalMap} options={HISTORY_OPTS} onChange={(v) => engine.setSettings({ historicalMap: v })} />
        {s.historicalMap && <label className="block px-1 pt-2 text-[11px] text-slate-400">Map opacity {Math.round(s.historicalMapOpacity * 100)}%<input type="range" min={10} max={100} value={s.historicalMapOpacity * 100} onChange={(e) => engine.setSettings({ historicalMapOpacity: Number(e.target.value) / 100 })} className="h-7 w-full accent-sky-400" /></label>}
      </>}
      {tab === 'live' && <>
        <SectionTitle>Sky and weather</SectionTitle><SettingToggle {...toggleProps} k="showClouds">3D clouds</SettingToggle><SettingToggle {...toggleProps} k="showJetStreams" hint="Animated global Polar & Subtropical Jet ribbons + wind speed & direction">Jet streams &amp; wind flow</SettingToggle><SettingToggle {...toggleProps} k="showDisasters">Natural disasters</SettingToggle><SettingToggle {...toggleProps} k="showIss">ISS orbit</SettingToggle>
        <SectionTitle>Traffic</SectionTitle><SettingToggle {...toggleProps} k="showFlights">Commercial flight routes</SettingToggle><SettingToggle {...toggleProps} k="showYachts">World-record yachts</SettingToggle><SettingToggle {...toggleProps} k="showCables">Subsea cables</SettingToggle>
        <div className="pt-2"><PWAInstallButton /></div>
        <p className="px-1 pt-3 text-[11px] leading-relaxed text-slate-400">The flat disk is an azimuthal equidistant projection used as a visualisation. Borders: Natural Earth. Relief: AWS Terrain Tiles (ETOPO1, SRTM and others). Imagery: NASA.</p>
      </>}
    </Sheet>
  );
}
