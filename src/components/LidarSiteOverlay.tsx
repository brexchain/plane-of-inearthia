/** LiDAR site card with an illustrative point cloud whose forest canopy can be peeled away. */
import { Compass, Eye, Plane } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getAncientSiteDetail, type AncientSiteDetail } from '../data/ancientSiteDetails';
import { lidarSiteById, type LidarSite } from '../data/lidarSites';
import type { CardProps } from '../types/earth';
import { Block, FactList, GeoCardShell, GoButtons, LinkList, StatGrid, fmtLL } from './GeoCardShell';
import { NasaLidarScanCard } from './NasaLidarScanCard';
import { SiteInspectorModal } from './SiteInspectorModal';

const box = (x: number, y: number, cx: number, cy: number, r: number, h: number): number => { const d = Math.max(Math.abs(x - cx), Math.abs(y - cy)); return d < r ? Math.ceil((1 - d / r) * 5) / 5 * h : 0; };
/** Schematic relief in 0..1 for x,y in -1..1 */
function relief(p: LidarSite['pattern'], x: number, y: number): number {
  const r = Math.hypot(x, y), g = (v: number, n: number): number => Math.abs(((v * n) % 1 + 1) % 1 - 0.5);
  switch (p) {
    case 'pyramids': return box(x, y, -0.35, -0.2, 0.32, 1) + box(x, y, 0.45, 0.1, 0.25, 0.8) + box(x, y, -0.1, 0.6, 0.18, 0.45) + (Math.abs(y - x * 0.3) < 0.04 ? 0.12 : 0);
    case 'grid': return (g(x, 2.5) < 0.3 && g(y, 2.5) < 0.3 ? 0.28 : 0) + (Math.abs(x) < 0.35 && Math.abs(y) < 0.7 ? 0.25 : 0);
    case 'moats': { const d = Math.max(Math.abs(x), Math.abs(y)); return (d < 0.62 && d > 0.52 ? -0.3 : 0) + box(x, y, 0, 0, 0.32, 0.9) + (d > 0.66 && (g(x, 4) < 0.05 || g(y, 4) < 0.05) ? 0.12 : 0); }
    case 'roads': return box(x, y, 0, 0, 0.26, 0.8) + (Math.abs(Math.sin(Math.atan2(y, x) * 2.5)) < 0.09 && r > 0.25 ? 0.16 : 0) + (r > 0.45 ? Math.floor((1.4 - r) * 9) * 0.02 : 0);
    case 'rings': return (Math.abs(r - 0.32) < 0.035 ? 0.3 : 0) + (Math.abs(r - 0.7) < 0.05 ? 0.2 : 0) + (r < 0.12 ? 0.35 : 0);
    case 'mounds': { let h = 0; for (const [a, b, s, k] of [[0, 0, 0.3, 0.9], [-0.6, 0.35, 0.16, 0.4], [0.55, -0.45, 0.18, 0.5], [0.6, 0.45, 0.13, 0.35], [-0.5, -0.55, 0.14, 0.35]] as const) h += k * Math.exp(-(((x - a) ** 2 + (y - b) ** 2) / (s * s))); return h; }
  }
}
function draw(c: HTMLCanvasElement, p: LidarSite['pattern'], canopy: number): void {
  const g = c.getContext('2d'); if (!g) return; const W = c.width, H = c.height; g.fillStyle = '#04121c'; g.fillRect(0, 0, W, H);
  const N = 110; let seed = 7; const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i / N) * 2 - 1, y = (j / N) * 2 - 1, z = relief(p, x, y) + Math.sin(x * 3 + y * 2) * 0.05, sx = W / 2 + (x - y) * W * 0.245, sy = H * 0.52 + (x + y) * H * 0.2;
    const e = Math.min(1, Math.max(0, z)); g.fillStyle = `hsl(${190 - e * 150} 85% ${32 + e * 38}%)`; g.fillRect(sx, sy - z * H * 0.24, 2.2, 2.2);
    if (rnd() < canopy * 0.8) { g.fillStyle = `hsla(${110 + rnd() * 30} 55% ${24 + rnd() * 22}% / .9)`; g.fillRect(sx, sy - H * (0.2 + rnd() * 0.09), 2.6, 2.6); }
  }
}
export function LidarSiteOverlay(props: CardProps) {
  const { selection: s, engine, onClose } = props, site = lidarSiteById(s.id), cv = useRef<HTMLCanvasElement>(null), [canopy, setCanopy] = useState(100), [how, setHow] = useState(false);
  const [inspecting, setInspecting] = useState<AncientSiteDetail | null>(null);
  useEffect(() => { if (cv.current && site) draw(cv.current, site.pattern, canopy / 100); }, [canopy, site, how]);
  if (how) return <NasaLidarScanCard {...props} onClose={() => setHow(false)} />;
  if (!site) return <GeoCardShell kind="lidar" title={s.label} icon="⌖" onClose={onClose}><p>No record for this site.</p></GeoCardShell>;
  const detail = getAncientSiteDetail('lidar', site.id);
  const fallback: AncientSiteDetail = detail ?? {
    kind: 'lidar', id: site.id, name: site.name, shortLabel: site.name, subtitle: `${site.culture}, ${site.country}`,
    country: site.country, cc: site.cc, lat: site.lat, lon: site.lon, culture: site.culture, period: site.period,
    dimensions: 'Multi-hectare archaeological survey zone', materials: 'Earthworks, stone & ancient foundations',
    alignment: 'Surveyed landscape axes', scaleM: 300,
    blueprint: site.pattern === 'rings' ? 'generic-ring' : site.pattern === 'mounds' ? 'generic-mounds' : 'generic-grid',
    flyAircraft: 'cessna', flyHeadingDeg: 90, inspectDistance: 16,
    summary: site.found[0] ?? site.scanned, deepFacts: site.found, sectionsLabel: 'Elevation profile', alignmentNote: site.scanned,
  };
  const flyThere = (): void => {
    engine.setSettings({ drainWater: true, reliefDetail: 'ultra', showLidarSites: true });
    engine.startFlight({ aircraft: fallback.flyAircraft, lat: site.lat - 0.12, lon: site.lon - 0.12, headingDeg: fallback.flyHeadingDeg });
  };
  const viewStratosphere = (): void => {
    engine.setNpc({ lat: site.lat, lon: site.lon });
    engine.setSettings({ viewMode: 'eye', eyeAltitudeM: 35000, showLidarSites: true });
    engine.flyTo({ lat: site.lat, lon: site.lon }, { distance: 48, tiltDeg: 62, durationMs: 1200 });
  };
  return (
    <>
      <GeoCardShell kind="lidar" title={site.name} subtitle={`${site.culture}, ${site.country}`} cc={site.cc} onClose={onClose}>
        <div><canvas ref={cv} width={620} height={340} className="w-full rounded-lg border border-cyan-300/20" role="img" aria-label="Illustrative point cloud of the kind of structures found here" />
          <label className="mt-1.5 flex min-h-8 items-center gap-2"><span className="shrink-0">Forest cover</span><input type="range" min={0} max={100} value={canopy} onChange={(e) => setCanopy(+e.target.value)} className="flex-1 accent-cyan-400" /><span className="w-10 text-right tabular-nums">{canopy} %</span></label>
          <p className="text-[11px] text-amber-200/90">Schematic drawing, not survey data.</p></div>
        <div className="grid grid-cols-3 gap-1">
          <button type="button" data-testid="btn-inspect-site" onClick={() => { setInspecting(fallback); engine.flyTo(site, { distance: fallback.inspectDistance, tiltDeg: 55, durationMs: 900 }); }} className="flex min-h-9 cursor-pointer items-center justify-center gap-1 rounded-lg border border-amber-300/50 bg-amber-500/20 px-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/35">
            <Compass size={13} /> Inspect
          </button>
          <button type="button" data-testid="btn-stratosphere-site" onClick={viewStratosphere} className="flex min-h-9 cursor-pointer items-center justify-center gap-1 rounded-lg border border-purple-400/50 bg-purple-500/20 px-1 text-[11px] font-semibold text-purple-100 hover:bg-purple-500/35">
            <Eye size={13} /> Stratosphere
          </button>
          <button type="button" data-testid="btn-fly-site" onClick={flyThere} className="flex min-h-9 cursor-pointer items-center justify-center gap-1 rounded-lg border border-sky-400/50 bg-sky-500/20 px-1 text-[11px] font-semibold text-sky-100 hover:bg-sky-500/35">
            <Plane size={13} /> Fly there
          </button>
        </div>
        <StatGrid rows={[['Period', site.period], ...(detail ? [['Alignment', detail.alignment] as [string, string]] : []), ['Position', fmtLL(site)]]} />
        <Block title="Survey"><p>{site.scanned}</p></Block>
        <Block title="What it showed"><FactList items={detail ? detail.deepFacts.slice(0, 3) : site.found} /></Block>
        <button type="button" onClick={() => setHow(true)} className="min-h-9 w-full rounded-lg border border-cyan-300/30 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/30">How LiDAR works</button>
        <GoButtons engine={engine} at={site} distance={22} /><LinkList items={site.links} />
      </GeoCardShell>
      {inspecting && <SiteInspectorModal site={inspecting} engine={engine} onSelectSite={setInspecting} onClose={() => setInspecting(null)} />}
    </>
  );
}
