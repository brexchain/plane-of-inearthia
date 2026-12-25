import { useEffect, useRef, useState } from 'react';
import type { HudProps } from '../types/earth';
import { fmtLat, fmtLon, useHudUi } from './hudKit';
/** Right-click or long-press on the map. Acts on the observer, which a click has just moved to that spot. */
export function ContextMenu({ engine, snap, host }: HudProps & { host: HTMLElement | null }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null), ref = useRef<HTMLDivElement>(null), { setPanel, notify } = useHudUi();
  useEffect(() => {
    if (!host) return; let timer = 0, sx = 0, sy = 0; const stop = (): void => clearTimeout(timer);
    const ctx = (e: MouseEvent): void => { e.preventDefault(); stop(); setAt({ x: e.clientX, y: e.clientY }); };
    const down = (e: PointerEvent): void => { stop(); setAt(null); if (e.pointerType !== 'touch' || !e.isPrimary) return; sx = e.clientX; sy = e.clientY; timer = window.setTimeout(() => setAt({ x: sx, y: sy }), 600); };
    const move = (e: PointerEvent): void => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 8) stop(); };
    host.addEventListener('contextmenu', ctx); host.addEventListener('pointerdown', down, true); host.addEventListener('pointermove', move, true); host.addEventListener('pointerup', stop, true); host.addEventListener('pointercancel', stop, true);
    return () => { stop(); host.removeEventListener('contextmenu', ctx); host.removeEventListener('pointerdown', down, true); host.removeEventListener('pointermove', move, true); host.removeEventListener('pointerup', stop, true); host.removeEventListener('pointercancel', stop, true); };
  }, [host]);
  useEffect(() => {
    if (!at) return; const out = (e: PointerEvent): void => { if (!ref.current?.contains(e.target as Node)) setAt(null); }, esc = (e: KeyboardEvent): void => { if (e.key === 'Escape') setAt(null); };
    addEventListener('pointerdown', out); addEventListener('keydown', esc); return () => { removeEventListener('pointerdown', out); removeEventListener('keydown', esc); };
  }, [at]);
  if (!at) return null; const { lat, lon } = snap.npc, p = { lat, lon }, flat = snap.settings.flip === 'none';
  const items: [string, () => void][] = [
    ['What is here?', () => engine.select({ kind: 'point', id: `${lat.toFixed(3)},${lon.toFixed(3)}`, label: `${fmtLat(lat)} ${fmtLon(lon)}`, ...p })], ['Centre map here', () => engine.flyTo(p)], ['Look around from here', () => engine.setSettings({ viewMode: 'eye' })],
    ['Measure from here', () => { engine.clearRuler(); engine.setSettings({ rulerActive: true }); engine.addRulerPoint(p); }], ['Fly from here', () => setPanel('flight')],
    [flat ? 'Flip to the seabed' : 'Flip back to the top', () => engine.setSettings({ flip: flat ? 'x' : 'none' })], ['Copy coordinates', () => { navigator.clipboard?.writeText(`${lat.toFixed(5)}, ${lon.toFixed(5)}`).then(() => notify('Coordinates copied.'), () => notify('Copying is blocked by the browser.')); }], ['Reset view', () => engine.resetView()],
  ];
  return (
    <div ref={ref} role="menu" data-testid="context-menu" className="fixed z-50 w-52 rounded-xl border border-white/15 bg-slate-950/95 p-1 text-[12px] shadow-2xl" style={{ left: Math.max(8, Math.min(at.x, innerWidth - 216)), top: Math.max(8, Math.min(at.y, innerHeight - 330)) }}>
      <p className="px-2 py-1 text-[11px] text-slate-400">Observer at {fmtLat(lat)} {fmtLon(lon)}</p>
      {items.map(([l, run]) => <button key={l} role="menuitem" type="button" onClick={() => { setAt(null); run(); }} className="block h-9 w-full cursor-pointer rounded-lg px-2 text-left hover:bg-white/10">{l}</button>)}
    </div>
  );
}
