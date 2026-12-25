/** Historic disasters (amber/red/blue rings) and, when reachable, the live USGS M4.5+ week feed (green). */
import { DISASTERS, parseUsgs, setLiveQuakes, type DisasterEvent } from '../data/disasters';
import type { EngineContext, EngineModule } from '../types/earth';
import { LabelSet, createDots, pickNearest, type Dots } from './layerKit';
const FEED = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson';
const COLOR: Record<DisasterEvent['type'], [number, number, number]> = { earthquake: [1, 0.55, 0.1], volcano: [1, 0.15, 0.1], storm: [0.2, 0.5, 1], impact: [0.8, 0.4, 1] };
const ICON: Record<DisasterEvent['type'], string> = { earthquake: '〰️', volcano: '🌋', storm: '🌀', impact: '☄️' };
export function createDisasters(): EngineModule {
  let hist: Dots | null = null, live: Dots | null = null, labels: LabelSet | null = null, liveLabels: LabelSet | null = null, on = false, ac: AbortController | null = null, gone = false;
  const pts = DISASTERS.map((d) => ({ id: d.id, label: d.name, lat: d.lat, lon: d.lon, alt: 0.6 })); let livePts: typeof pts = [];
  const pick = (ctx: EngineContext, e: { id: string; label: string; lat: number; lon: number }): void => ctx.select({ kind: 'disaster', id: e.id, label: e.label, lat: e.lat, lon: e.lon });
  const loadLive = async (ctx: EngineContext): Promise<void> => {
    ac?.abort(); ac = new AbortController(); const t = setTimeout(() => ac?.abort(), 8000);
    try {
      const r = await fetch(FEED, { signal: ac.signal }); if (!r.ok) return; const q = parseUsgs(await r.json()); if (gone || !q.length) return;
      setLiveQuakes(q); live?.mesh.removeFromParent(); live?.dispose(); liveLabels?.dispose();
      livePts = q.map((d) => ({ id: d.id, label: `${d.magnitude} ${d.name}`, lat: d.lat, lon: d.lon, alt: 0.6 }));
      live = createDots(q.map((d) => ({ lat: d.lat, lon: d.lon, alt: 0.6, color: [0.2, 1, 0.5], px: 7 + d.size })), ctx.uniforms, true, ctx.textures.relief); live.mesh.visible = on; ctx.world.add(live.mesh);
      liveLabels = new LabelSet(ctx, 'disaster', q.slice(0, 8).map((d) => ({ id: d.id, lat: d.lat, lon: d.lon, alt: 0.6, text: `LIVE ${d.magnitude}`, className: 'text-emerald-300', priority: d.size })), (l) => { const e = livePts.find((x) => x.id === l.id); if (e) pick(ctx, e); });
    } catch { /* offline or blocked: the historic layer stays */ } finally { clearTimeout(t); }
  };
  return {
    id: 'disasters', init() {},
    onSettings(s, ctx) {
      if (s.showDisasters === on) return; on = s.showDisasters;
      if (on && !hist) {
        hist = createDots(DISASTERS.map((d) => ({ lat: d.lat, lon: d.lon, alt: 0.6, color: COLOR[d.type], px: 9 + (d.size - 7) * 4 })), ctx.uniforms, true, ctx.textures.relief); ctx.world.add(hist.mesh);
        labels = new LabelSet(ctx, 'disaster', DISASTERS.map((d) => ({ id: d.id, lat: d.lat, lon: d.lon, alt: 0.6, text: `${ICON[d.type]} ${d.date.slice(0, 4)} · ${d.type === 'storm' ? d.name.split(' ').slice(0, 2).join(' ').replace(',', '') : d.magnitude}`, priority: d.size })), (l) => { const e = pts.find((x) => x.id === l.id); if (e) pick(ctx, e); });
      }
      if (hist) hist.mesh.visible = on; if (live) live.mesh.visible = on; if (on) void loadLive(ctx); else { labels?.hideAll(); liveLabels?.hideAll(); ac?.abort(); }
    },
    update(dt, ctx) { if (!on) return; labels?.update(dt, ctx); liveLabels?.update(dt, ctx); },
    pick(ray, ctx) { if (!on) return null; const a = pickNearest(ray, ctx, 'disaster', pts), b = pickNearest(ray, ctx, 'disaster', livePts); return a && b ? (a.distance < b.distance ? a : b) : a ?? b; },
    dispose() { gone = true; ac?.abort(); hist?.dispose(); live?.dispose(); labels?.dispose(); liveLabels?.dispose(); },
  };
}
