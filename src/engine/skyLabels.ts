/** Small DOM label pool shared by the sky modules: created once, moved with transform. */
import { Vector3 } from 'three';
import type { EngineContext, Selection } from '../types/earth';
export interface SkyLabel { el: HTMLElement; pos: Vector3; visible: boolean; shown: boolean; hidden: boolean; x: number; y: number; w: number }
const v = new Vector3();
export class SkyLabels {
  readonly items: SkyLabel[] = [];
  private readonly ctx: EngineContext; private w = 0; private h = 0; private n = 0; private readonly declutter: boolean;
  constructor(ctx: EngineContext, declutter = false) { this.ctx = ctx; this.declutter = declutter; }
  add(text: string, color: string, sel?: Selection): SkyLabel {
    const el = document.createElement(sel ? 'button' : 'div'); el.textContent = text;
    el.style.cssText = `position:absolute;left:0;top:0;display:none;white-space:nowrap;font:600 11px/1.25 ui-sans-serif,system-ui,sans-serif;color:${color};text-shadow:0 1px 3px #000,0 0 6px #000;will-change:transform;` + (sel ? 'pointer-events:auto;cursor:pointer;background:rgba(2,6,23,.72);border:1px solid rgba(255,255,255,.14);border-radius:8px;padding:5px 8px' : 'pointer-events:none');
    if (sel) { el.dataset['testid'] = `label-${sel.kind}-${sel.id}`; el.addEventListener('click', (e) => { e.stopPropagation(); this.ctx.select(sel); }); }
    this.ctx.labels.append(el);
    const it: SkyLabel = { el, pos: new Vector3(), visible: false, shown: false, hidden: false, x: 0, y: 0, w: 0 }; this.items.push(it); return it;
  }
  /** Positions are in `space` coordinates ('world' = ctx.world local, 'scene' = scene). */
  update(space: 'world' | 'scene'): void {
    const c = this.ctx; if (this.n++ % 60 === 0) { this.w = c.labels.clientWidth; this.h = c.labels.clientHeight; }
    if (this.declutter && this.n % 15 === 1) this.collide(); const globe = c.morph() > 0.5;
    for (const it of this.items) {
      let ok = it.visible && !it.hidden;
      if (ok) {
        v.copy(it.pos);
        if (space === 'world') {
          if (globe) { // hidden behind the globe?
            const cp = c.camera.position, r = 31.4, dx = v.x - cp.x, dy = v.y - cp.y, dz = v.z - cp.z, L = Math.hypot(dx, dy, dz), b = (cp.x * dx + cp.y * dy + cp.z * dz) / L, q = b * b - (cp.x * cp.x + cp.y * cp.y + cp.z * cp.z) + r * r;
            if (q > 0 && -b - Math.sqrt(q) > 0 && -b - Math.sqrt(q) < L - 0.5) ok = false;
          }
          c.world.localToWorld(v);
        }
        v.project(c.camera); if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) ok = false;
      }
      if (ok !== it.shown) { it.shown = ok; it.el.style.display = ok ? 'block' : 'none'; }
      if (ok) { const x = Math.round((v.x * 0.5 + 0.5) * this.w), y = Math.round((0.5 - v.y * 0.5) * this.h); if (x !== it.x || y !== it.y) { it.x = x; it.y = y; it.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; } }
    }
  }
  /** Greedy: earlier labels win. Uses last frame's screen positions. */
  private collide(): void {
    for (const a of this.items) { if (!a.w) a.w = a.el.textContent!.length * 6.2 + 10; a.hidden = false; }
    for (let i = 0; i < this.items.length; i++) { const a = this.items[i]!; if (!a.visible) continue; this.locate(a); for (let j = 0; j < i; j++) { const b = this.items[j]!; if (b.visible && !b.hidden && Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < 17) { a.hidden = true; break; } } }
  }
  private locate(it: SkyLabel): void { v.copy(it.pos); this.ctx.world.localToWorld(v); v.project(this.ctx.camera); it.x = Math.round((v.x * 0.5 + 0.5) * this.w); it.y = Math.round((0.5 - v.y * 0.5) * this.h); it.el.style.transform = `translate(${it.x}px,${it.y}px) translate(-50%,-50%)`; }
  showAll(on: boolean): void { for (const i of this.items) i.visible = on; }
  dispose(): void { for (const i of this.items) i.el.remove(); this.items.length = 0; }
}
