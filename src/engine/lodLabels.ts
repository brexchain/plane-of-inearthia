/**
 * Dynamic vehicle-aware geographic label layer (cities, mountain peaks with elevation, minor landmarks).
 * - In Free Flight & Races, slower vehicles show rich dense detail (up to 52 cities, 28 peaks,
 *   pyramids, LiDAR, Antarctic stations); faster jets and shuttles show fewer, wider-spaced labels
 *   for a crisp overview.
 * - In Explore mode, zooming in progressively reveals nearby cities (from all 207 in PLACES)
 *   and mountain peak elevations on top of the active layers.
 * - Uses a fixed pool of pre-allocated DOM elements so the frame loop allocates zero garbage.
 */
import { Vector2, Vector3 } from 'three';
import { ANTARCTICA_STATIONS } from '../data/antarcticaStations';
import { LIDAR_SITES } from '../data/lidarSites';
import { PLACES } from '../data/places';
import { PYRAMIDS } from '../data/pyramids';
import { PEAKS } from '../data/worldGeography';
import type { EngineContext, LatLon, Selection, SelectionKind, VehicleLodSnapshot } from '../types/earth';
import { anchor } from './geoLabels';
import { greatCircleKm } from './projection';

type Cat = 'city' | 'peak' | 'minor';

interface Entry {
  cat: Cat;
  kind: SelectionKind;
  id: string;
  label: string;
  lat: number;
  lon: number;
  cc: string;
  priority: number;
  distKm: number;
}

const POOL_SIZE = 48;
const STARTER_IDS = new Set(['vienna', 'punta-arenas', 'sao-paulo', 'tokyo', 'mexico-city', 'cape-town', 'singapore']);

function buildCatalog(): Entry[] {
  const out: Entry[] = [];
  for (const p of PLACES) {
    out.push({
      cat: 'city',
      kind: 'place',
      id: p.id,
      label: p.name,
      lat: p.lat,
      lon: p.lon,
      cc: p.cc,
      // Starter & large cities rank higher so fast jets / orbital view pick recognizable anchors
      priority: p.starter ? 10 : p.population ? Math.min(8, Math.log10(p.population) - 1) : 4,
      distKm: 0,
    });
  }
  for (const pk of PEAKS) {
    const elev = pk.elevationM ? ` · ${pk.elevationM.toLocaleString('en-US')} m` : '';
    out.push({
      cat: 'peak',
      kind: 'peak',
      id: pk.id,
      label: `${pk.name}${elev}`,
      lat: pk.lat,
      lon: pk.lon,
      cc: pk.cc,
      priority: pk.elevationM ? Math.min(10, pk.elevationM / 900) : 5,
      distKm: 0,
    });
  }
  for (const py of PYRAMIDS) {
    out.push({ cat: 'minor', kind: 'pyramid', id: py.id, label: py.name, lat: py.lat, lon: py.lon, cc: py.cc, priority: 5.5, distKm: 0 });
  }
  for (const ls of LIDAR_SITES) {
    out.push({ cat: 'minor', kind: 'lidar', id: ls.id, label: ls.name, lat: ls.lat, lon: ls.lon, cc: ls.cc, priority: 5.0, distKm: 0 });
  }
  for (const st of ANTARCTICA_STATIONS) {
    out.push({ cat: 'minor', kind: 'antarctica', id: st.id, label: st.name, lat: st.lat, lon: st.lon, cc: st.cc, priority: 4.5, distKm: 0 });
  }
  return out;
}

interface Slot {
  el: HTMLButtonElement;
  icon: HTMLSpanElement;
  text: HTMLSpanElement;
  entry: Entry | null;
  w: number;
  x: number;
  y: number;
  shown: boolean;
}

const BASE_CLS = 'pointer-events-auto cursor-pointer select-none hover:z-20';
const CITY_CLS = `flex items-center gap-1 whitespace-nowrap rounded border border-white/20 bg-slate-950/80 hover:border-sky-300 hover:bg-slate-900 px-1.5 py-0.5 text-[10.5px] font-medium leading-none text-slate-100 shadow-md backdrop-blur-[2px] ${BASE_CLS}`;
const PEAK_CLS = `flex items-center gap-1 whitespace-nowrap rounded border border-amber-300/40 bg-amber-950/80 hover:border-amber-200 hover:bg-amber-900 px-1.5 py-0.5 text-[10.5px] font-semibold leading-none text-amber-100 shadow-md backdrop-blur-[2px] ${BASE_CLS}`;
const MINOR_CLS = `flex items-center gap-1 whitespace-nowrap rounded border border-cyan-300/35 bg-cyan-950/78 hover:border-cyan-200 hover:bg-cyan-900 px-1.5 py-0.5 text-[10px] font-medium leading-none text-cyan-100 shadow-md backdrop-blur-[2px] ${BASE_CLS}`;

export class LodLabelOverlay {
  private readonly catalog: Entry[] = buildCatalog();
  private readonly root = document.createElement('div');
  private readonly slots: Slot[] = [];
  private readonly selected: Entry[] = [];
  private readonly pos = new Vector3();
  private readonly size = new Vector2();
  private readonly rectBuf = new Float32Array(POOL_SIZE * 4);
  private refreshTimer = 0;
  private lastKey = '';
  private selectFn: ((s: Selection) => void) | null = null;

  constructor(host: HTMLElement) {
    this.root.className = 'lod-labels';
    this.root.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none';
    host.append(this.root);
    for (let i = 0; i < POOL_SIZE; i++) {
      const el = document.createElement('button');
      el.type = 'button';
      el.style.cssText = 'position:absolute;left:0;top:0;display:none;will-change:transform;pointer-events:auto;cursor:pointer;touch-action:manipulation';
      const icon = document.createElement('span');
      icon.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span');
      el.append(icon, text);
      this.root.append(el);
      const sl: Slot = { el, icon, text, entry: null, w: 60, x: -1, y: -1, shown: false };
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (sl.entry && this.selectFn) {
          this.selectFn({
            kind: sl.entry.kind,
            id: sl.entry.id,
            label: sl.entry.label,
            lat: sl.entry.lat,
            lon: sl.entry.lon,
          });
        }
      });
      this.slots.push(sl);
    }
  }

  private rebuildSelection(center: LatLon, lod: VehicleLodSnapshot, ctx: EngineContext): void {
    const mode = ctx.mode();
    const s = ctx.settings();
    const inSim = mode !== 'explore';

    // In Explore mode, only add progressive extra labels when zoomed in reasonably close
    if (!inSim && lod.tier === 'orbital') {
      this.selected.length = 0;
      for (const sl of this.slots) {
        sl.entry = null;
        if (sl.shown) { sl.shown = false; sl.el.style.display = 'none'; }
      }
      return;
    }

    const r = lod.labelRadiusKm;
    const cities: Entry[] = [];
    const peaks: Entry[] = [];
    const minors: Entry[] = [];

    for (let i = 0; i < this.catalog.length; i++) {
      const e = this.catalog[i]!;
      // Avoid duplicating layers that are already rendered interactively in Explore mode
      if (!inSim) {
        if (e.cat === 'city' && s.showCities && STARTER_IDS.has(e.id)) continue;
        if (e.cat === 'peak' && s.showPeaks) continue;
        if (e.kind === 'pyramid' && s.showPyramids) continue;
        if (e.kind === 'lidar' && s.showLidarSites) continue;
        if (e.kind === 'antarctica' && s.showAntarctica) continue;
      }
      const d = greatCircleKm(center, e);
      if (d > r) continue;
      e.distKm = d;
      if (e.cat === 'city') cities.push(e);
      else if (e.cat === 'peak') peaks.push(e);
      else if (lod.showMinorFeatures) minors.push(e);
    }

    // Score: slower vehicles prioritize closest local detail; faster overview prioritizes prominent global landmarks
    const proxWeight = lod.tier === 'ultra' || lod.tier === 'high' ? 1.0 : lod.tier === 'medium' ? 0.55 : 0.25;
    const cmp = (a: Entry, b: Entry): number => {
      const sa = a.priority * 180 - a.distKm * proxWeight;
      const sb = b.priority * 180 - b.distKm * proxWeight;
      return sb - sa;
    };
    cities.sort(cmp);
    peaks.sort(cmp);
    minors.sort(cmp);

    // Interleave peaks, cities, and minor landmarks so both summits and settlements remain visible within maxLabels
    this.selected.length = 0;
    const cityCap = Math.min(lod.maxCities, cities.length);
    const peakCap = Math.min(lod.maxPeaks, peaks.length);
    const minorCap = lod.showMinorFeatures ? Math.min(10, minors.length) : 0;
    let ci = 0; let pi = 0; let mi = 0;
    const limit = Math.min(POOL_SIZE, lod.maxLabels);

    while (this.selected.length < limit && (ci < cityCap || pi < peakCap || mi < minorCap)) {
      if (pi < peakCap) this.selected.push(peaks[pi++]!);
      if (this.selected.length < limit && ci < cityCap) this.selected.push(cities[ci++]!);
      if (this.selected.length < limit && ci < cityCap && (lod.tier === 'ultra' || lod.tier === 'high')) this.selected.push(cities[ci++]!);
      if (this.selected.length < limit && mi < minorCap) this.selected.push(minors[mi++]!);
    }

    for (let i = 0; i < POOL_SIZE; i++) {
      const sl = this.slots[i]!;
      const e = this.selected[i] ?? null;
      if (sl.entry !== e) {
        sl.entry = e;
        if (e) {
          sl.el.className = e.cat === 'peak' ? PEAK_CLS : e.cat === 'minor' ? MINOR_CLS : CITY_CLS;
          sl.icon.textContent = e.cat === 'peak' ? '⛰' : e.kind === 'pyramid' ? '△' : e.kind === 'lidar' ? '⌖' : e.kind === 'antarctica' ? '❄' : '•';
          sl.text.textContent = e.label;
          sl.w = e.label.length * 6.0 + 24;
          sl.el.dataset['testid'] = `lod-label-${e.kind}-${e.id}`;
          sl.el.setAttribute('aria-label', `${e.label} (${e.cat})`);
          sl.el.title = `Inspect ${e.label}`;
        } else if (sl.shown) {
          sl.shown = false;
          sl.el.style.display = 'none';
        }
      }
    }
  }

  update(dt: number, center: LatLon, lod: VehicleLodSnapshot, ctx: EngineContext): void {
    this.selectFn = ctx.select.bind(ctx);
    const mode = ctx.mode();
    const s = ctx.settings();
    if (s.viewMode === 'eye' && mode === 'explore') {
      this.root.style.display = 'none';
      return;
    }
    this.root.style.display = '';

    const key = `${mode}:${lod.tier}:${lod.maxLabels}:${s.showCities ? 1 : 0}:${s.showPeaks ? 1 : 0}`;
    this.refreshTimer -= dt;
    if (this.refreshTimer <= 0 || key !== this.lastKey) {
      this.refreshTimer = 0.28;
      this.lastKey = key;
      this.rebuildSelection(center, lod, ctx);
    }

    ctx.renderer.getSize(this.size);
    let rectN = 0;
    const minSepPad = lod.tier === 'ultra' ? 2 : lod.tier === 'high' ? 4 : 8;

    for (let i = 0; i < this.selected.length; i++) {
      const sl = this.slots[i]!;
      const e = sl.entry;
      if (!e) continue;
      let show = anchor(ctx, e.lat, e.lon, 0.16, this.pos);
      let x = 0;
      let y = 0;
      if (show) {
        this.pos.applyMatrix4(ctx.world.matrixWorld).project(ctx.camera);
        x = (this.pos.x * 0.5 + 0.5) * this.size.x - sl.w * 0.5;
        y = (0.5 - this.pos.y * 0.5) * this.size.y - 10;
        show = this.pos.z > -1 && this.pos.z < 1 && x > -sl.w * 0.4 && x < this.size.x - sl.w * 0.6 && y > 48 && y < this.size.y - 52;
        if (show) {
          for (let k = 0; k < rectN; k++) {
            const q = k * 4;
            if (x < this.rectBuf[q + 2]! + minSepPad && x + sl.w + minSepPad > this.rectBuf[q]! && y < this.rectBuf[q + 3]! + minSepPad && y + 19 + minSepPad > this.rectBuf[q + 1]!) {
              show = false;
              break;
            }
          }
          if (show && rectN < POOL_SIZE) {
            const q = rectN++ * 4;
            this.rectBuf[q] = x;
            this.rectBuf[q + 1] = y;
            this.rectBuf[q + 2] = x + sl.w;
            this.rectBuf[q + 3] = y + 19;
          }
        }
      }
      if (show !== sl.shown) {
        sl.shown = show;
        sl.el.style.display = show ? '' : 'none';
      }
      if (show && (Math.abs(x - sl.x) > 0.5 || Math.abs(y - sl.y) > 0.5)) {
        sl.x = x;
        sl.y = y;
        sl.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      }
    }
  }

  dispose(): void {
    this.root.remove();
  }
}
