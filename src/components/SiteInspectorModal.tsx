/**
 * Full-screen/overlay interactive Site Inspector modal for detailed exploration of
 * Pyramids, Stonehenge, Carnac, Nazca Lines, Atacama Giant, Pintados, Sajama Lines, etc.
 */
import { Compass, Eye, Layers, Plane, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { INSPECTABLE_SITES, type AncientSiteDetail } from '../data/ancientSiteDetails';
import type { IEarthEngine } from '../types/earth';
import { SiteBlueprint } from './siteBlueprints';
import { fmtLL } from './GeoCardShell';

interface Props {
  site: AncientSiteDetail;
  engine: IEarthEngine;
  onSelectSite: (next: AncientSiteDetail) => void;
  onClose: () => void;
}

export function SiteInspectorModal({ site, engine, onSelectSite, onClose }: Props) {
  const [mode, setMode] = useState<'plan' | 'section'>('plan');
  const [showAlignments, setShowAlignments] = useState(true);

  const flyThere = (): void => {
    onClose();
    engine.setSettings({
      drainWater: true,
      reliefDetail: 'ultra',
      showPyramids: true,
      showLidarSites: true,
    });
    engine.startFlight({
      aircraft: site.flyAircraft,
      lat: site.lat - 0.12,
      lon: site.lon - 0.12,
      headingDeg: site.flyHeadingDeg,
    });
  };

  const viewFromStratosphere = (): void => {
    onClose();
    engine.setNpc({ lat: site.lat, lon: site.lon });
    engine.setSettings({
      viewMode: 'eye',
      eyeAltitudeM: 35000,
      showPyramids: true,
      showLidarSites: true,
    });
    engine.flyTo(
      { lat: site.lat, lon: site.lon },
      { distance: 48, tiltDeg: 62, durationMs: 1200 },
    );
  };

  const zoomOnMap = (): void => {
    onClose();
    engine.setSettings({
      viewMode: 'map',
      reliefDetail: 'ultra',
      showPyramids: site.kind === 'pyramid' ? true : engine.getSnapshot().settings.showPyramids,
      showLidarSites: site.kind === 'lidar' ? true : engine.getSnapshot().settings.showLidarSites,
    });
    engine.flyTo(
      { lat: site.lat, lon: site.lon },
      { distance: site.inspectDistance, tiltDeg: 58, durationMs: 1100 },
    );
  };

  return createPortal(
    <div
      data-testid="site-inspector-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`Inspect ${site.name}`}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-300/30 bg-slate-950/96 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="flex items-start justify-between gap-3 border-b border-white/10 bg-gradient-to-r from-amber-500/12 via-slate-900 to-cyan-500/10 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-amber-200/90">
              <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5">
                {site.kind === 'pyramid' ? 'Monumental Pyramid' : 'Archaeological & Geoglyph Site'}
              </span>
              <span className="text-slate-300">{site.country} · {site.period}</span>
            </div>
            <h2 className="mt-1 text-lg font-bold leading-tight text-white sm:text-xl">{site.name}</h2>
            <p className="text-xs text-slate-400">{site.subtitle} · {fmtLL(site)}</p>
          </div>
          <button
            type="button"
            data-testid="btn-close-inspector"
            onClick={onClose}
            aria-label="Close site inspector"
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg bg-red-600/85 text-white hover:bg-red-500"
          >
            <X size={16} />
          </button>
        </header>

        {/* Quick Site Switcher */}
        <div className="no-scrollbar flex shrink-0 gap-1.5 overflow-x-auto border-b border-white/10 bg-slate-900/60 px-4 py-2">
          {INSPECTABLE_SITES.map((item) => (
            <button
              key={`${item.kind}:${item.id}`}
              type="button"
              data-testid={`inspector-pick-${item.id}`}
              onClick={() => {
                onSelectSite(item);
                setMode('plan');
              }}
              className={`shrink-0 cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                item.id === site.id && item.kind === site.kind
                  ? 'border-amber-300/70 bg-amber-400/25 text-amber-100'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/12'
              }`}
            >
              {item.shortLabel}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 sm:p-5 lg:grid-cols-[1.35fr_1fr]">
          {/* Left: Blueprint plate + interactive toggles */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-white/15 bg-white/5 p-0.5 text-[11px]">
                <button
                  type="button"
                  data-testid="inspector-mode-plan"
                  onClick={() => setMode('plan')}
                  className={`flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 font-medium ${mode === 'plan' ? 'bg-amber-400/25 text-amber-100' : 'text-slate-300 hover:text-white'}`}
                >
                  <Layers size={12} /> Plan View
                </button>
                <button
                  type="button"
                  data-testid="inspector-mode-section"
                  onClick={() => setMode('section')}
                  className={`flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 font-medium ${mode === 'section' ? 'bg-amber-400/25 text-amber-100' : 'text-slate-300 hover:text-white'}`}
                >
                  <Sparkles size={12} /> Cross-Section
                </button>
              </div>

              <button
                type="button"
                data-testid="inspector-toggle-align"
                onClick={() => setShowAlignments((v) => !v)}
                className={`flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                  showAlignments
                    ? 'border-yellow-300/60 bg-yellow-400/20 text-yellow-100'
                    : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Compass size={12} /> {showAlignments ? 'Alignments ON' : 'Alignments OFF'}
              </button>
            </div>

            <SiteBlueprint kind={site.blueprint} mode={mode} showAlignments={showAlignments} scaleM={site.scaleM} />

            <p className="text-[11px] text-slate-400">
              {mode === 'section' ? site.sectionsLabel : site.alignmentNote} · Schematic architectural plate (not live lidar mesh).
            </p>

            {/* Primary actions */}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <button
                type="button"
                data-testid="inspector-stratosphere-view"
                onClick={viewFromStratosphere}
                className="flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-purple-400/50 bg-purple-500/20 px-2 text-[11px] font-semibold text-purple-100 hover:bg-purple-500/35"
              >
                <Eye size={14} /> Stratosphere (35 km)
              </button>
              <button
                type="button"
                data-testid="inspector-fly-there"
                onClick={flyThere}
                className="flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-sky-400/60 bg-sky-500/25 px-2 text-[11px] font-semibold text-sky-100 hover:bg-sky-500/40"
              >
                <Plane size={14} /> Fly ({site.flyAircraft === 'helicopter' ? 'Heli' : 'Cessna'})
              </button>
              <button
                type="button"
                data-testid="inspector-zoom-map"
                onClick={zoomOnMap}
                className="flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-300/50 bg-amber-500/18 px-2 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/32"
              >
                <Compass size={14} /> Zoom on map
              </button>
            </div>
          </div>

          {/* Right: Encyclopedia details */}
          <div className="space-y-3 text-[12px] leading-relaxed">
            <p className="text-slate-200">{site.summary}</p>

            <dl className="grid grid-cols-1 gap-1.5">
              <div className="rounded-lg bg-white/5 px-3 py-2">
                <dt className="text-[10.5px] uppercase tracking-wide text-amber-300/90">Culture / Builders</dt>
                <dd className="font-medium text-white">{site.culture}</dd>
              </div>
              <div className="rounded-lg bg-white/5 px-3 py-2">
                <dt className="text-[10.5px] uppercase tracking-wide text-amber-300/90">Scale & Dimensions</dt>
                <dd className="font-medium text-slate-100">{site.dimensions}</dd>
              </div>
              <div className="rounded-lg bg-white/5 px-3 py-2">
                <dt className="text-[10.5px] uppercase tracking-wide text-amber-300/90">Materials & Method</dt>
                <dd className="text-slate-100">{site.materials}</dd>
              </div>
              <div className="rounded-lg bg-white/5 px-3 py-2">
                <dt className="text-[10.5px] uppercase tracking-wide text-yellow-300/90">Astronomical Alignment</dt>
                <dd className="text-slate-100">{site.alignment}</dd>
              </div>
            </dl>

            <div>
              <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-sky-300">Deep Survey Notes</h3>
              <ul className="list-disc space-y-1.5 pl-4 text-slate-200 marker:text-amber-400">
                {site.deepFacts.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
