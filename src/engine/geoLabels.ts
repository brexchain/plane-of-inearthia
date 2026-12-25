/** Clickable DOM labels anchored to lat/lon. Created once, moved with transforms, decluttered without allocation. */
import { Vector2, Vector3 } from 'three';
import type { EngineContext, Selection, SelectionKind } from '../types/earth';
import { DISK_R, GLOBE_R, normalAt } from './projection';
import { terrainHeightUnits } from './flightRadarData';

const P = new Vector3(), N = new Vector3(), CENTER = new Vector3(), SIZE = new Vector2();
/** Screen rectangles taken this frame, shared by all layers: x0,y0,x1,y1 */
const taken = new Float32Array(400 * 4); let takenN = 0, takenFrame = -1;

/** Local position of a marker foot and whether it is facing the camera and not occluded by Earth curvature. */
export function anchor(ctx: EngineContext, lat: number, lon: number, lift: number, out: Vector3): boolean {
  const s = ctx.settings();
  const altU = terrainHeightUnits(ctx.elevation(lat, lon), s.drainWater, s.flightExag);
  ctx.project(lat, lon, altU + lift, out);
  normalAt(lat, lon, ctx.morph(), N).transformDirection(ctx.world.matrixWorld);
  P.copy(out).applyMatrix4(ctx.world.matrixWorld);

  const cam = ctx.camera.position;
  const toCamX = cam.x - P.x;
  const toCamY = cam.y - P.y;
  const toCamZ = cam.z - P.z;
  // Surface normal must point toward the camera
  if (N.x * toCamX + N.y * toCamY + N.z * toCamZ <= 0) return false;

  const m = ctx.morph();
  if (m > 0.05) {
    // Horizon occlusion on the curved globe: points behind the limb are physically below horizon
    CENTER.set(0, -GLOBE_R / m + GLOBE_R * m, 0).applyMatrix4(ctx.world.matrixWorld);
    const dCamSq = cam.distanceToSquared(CENTER);
    const rGlobe = (GLOBE_R / m) * 0.996;
    if (dCamSq > rGlobe * rGlobe) {
      const maxDistSq = dCamSq - rGlobe * rGlobe + 6.0;
      if (P.distanceToSquared(cam) > maxDistSq) return false;
    }
  } else {
    // On the azimuthal flat disk: labels outside the disk boundary have no map in front of them
    const diskDist = Math.hypot(out.x, out.z);
    if (diskDist > DISK_R + 1.2) return false;
  }
  return true;
}

export interface LabelItem { kind: SelectionKind; id: string; label: string; lat: number; lon: number; cc?: string }
interface Entry extends LabelItem { el: HTMLButtonElement; w: number; shown: boolean; x: number; y: number }

export class LabelLayer {
  private readonly entries: Entry[] = []; private readonly root = document.createElement('div'); private visible = false; private readonly pos = new Vector3();
  private readonly chip: string; private readonly always: boolean; private readonly offsetY: number;
  constructor(ctx: EngineContext, items: readonly LabelItem[], o: { chip: string; icon?: string; always?: boolean; offsetY?: number }) {
    this.chip = o.chip; this.always = o.always ?? false; this.offsetY = o.offsetY ?? 6; this.root.style.display = 'none'; ctx.labels.append(this.root);
    for (const it of items) this.add(ctx, it, o.icon);
  }
  private add(ctx: EngineContext, it: LabelItem, icon?: string): void {
    const el = document.createElement('button'); el.type = 'button'; el.dataset['testid'] = `label-${it.kind}-${it.id}`; el.setAttribute('aria-label', it.label);
    el.className = 'absolute left-0 top-0 flex min-h-8 items-center px-1 cursor-pointer select-none'; el.style.cssText = 'pointer-events:auto;display:none;will-change:transform;touch-action:manipulation';
    const chip = document.createElement('span'); chip.className = `flex items-center gap-1 whitespace-nowrap ${this.chip}`;
    if (it.cc) { const f = document.createElement('img'); f.src = `/flags/${it.cc.toLowerCase()}.webp`; f.alt = ''; f.width = 14; f.height = 10; f.className = 'rounded-[2px]'; f.draggable = false; f.onerror = () => { f.remove(); }; chip.append(f); }
    else if (icon) { const s = document.createElement('span'); s.textContent = icon; s.setAttribute('aria-hidden', 'true'); chip.append(s); }
    chip.append(it.label); el.append(chip);
    const sel: Selection = { kind: it.kind, id: it.id, label: it.label, lat: it.lat, lon: it.lon };
    el.addEventListener('click', (e) => { e.stopPropagation(); ctx.select(sel); });
    this.root.append(el); this.entries.push({ ...it, el, w: it.label.length * 6.4 + (it.cc || icon ? 34 : 18), shown: false, x: -1, y: -1 });
  }
  setVisible(v: boolean): void { if (v !== this.visible) { this.visible = v; this.root.style.display = v ? '' : 'none'; } }
  /** Replace the single label of a one-entry layer. */
  replace(ctx: EngineContext, it: LabelItem | null, icon?: string): void { for (const e of this.entries) e.el.remove(); this.entries.length = 0; if (it) this.add(ctx, it, icon); }
  update(ctx: EngineContext): void {
    if (!this.visible) return;
    const frame = ctx.renderer.info.render.frame; if (frame !== takenFrame) { takenFrame = frame; takenN = 0; }
    ctx.renderer.getSize(SIZE);
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i]!; let show = anchor(ctx, e.lat, e.lon, 0.1, this.pos), x = 0, y = 0;
      if (show) {
        this.pos.applyMatrix4(ctx.world.matrixWorld).project(ctx.camera); x = (this.pos.x * 0.5 + 0.5) * SIZE.x - e.w / 2; y = (0.5 - this.pos.y * 0.5) * SIZE.y + this.offsetY;
        show = this.pos.z < 1 && x > -e.w * 0.6 && x < SIZE.x - e.w * 0.4 && y > -20 && y < SIZE.y;
        if (show) {
          if (!this.always) for (let k = 0; k < takenN; k++) { const q = k * 4; if (x < taken[q + 2]! && x + e.w > taken[q]! && y < taken[q + 3]! && y + 22 > taken[q + 1]!) { show = false; break; } }
          if (show && takenN < 400) { const q = takenN++ * 4; taken[q] = x; taken[q + 1] = y; taken[q + 2] = x + e.w; taken[q + 3] = y + 22; }
        }
      }
      if (show !== e.shown) { e.shown = show; e.el.style.display = show ? '' : 'none'; }
      if (show && (Math.abs(x - e.x) > 0.4 || Math.abs(y - e.y) > 0.4)) { e.x = x; e.y = y; e.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
    }
  }
  dispose(): void { this.root.remove(); this.entries.length = 0; }
}
