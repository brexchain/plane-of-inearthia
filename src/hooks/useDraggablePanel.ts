import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
interface Offset { x: number; y: number }
/** Free-drag a panel by its handle; the offset is clamped so the panel stays on screen. */
export function useDraggablePanel(): { ref: { current: HTMLDivElement | null }; offset: Offset; reset: () => void; handle: { onPointerDown(e: PointerEvent<HTMLElement>): void; onPointerMove(e: PointerEvent<HTMLElement>): void; onPointerUp(): void; onPointerCancel(): void; style: { touchAction: 'none'; cursor: 'grab' } } } {
  const ref = useRef<HTMLDivElement | null>(null), [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const drag = useRef<{ px: number; py: number; ox: number; oy: number; l: number; t: number; w: number; h: number } | null>(null);
  const reset = useCallback(() => setOffset({ x: 0, y: 0 }), []);
  useEffect(() => { addEventListener('resize', reset); return () => removeEventListener('resize', reset); }, [reset]);
  return { ref, offset, reset, handle: {
    onPointerDown(e) { const r = ref.current?.getBoundingClientRect(); if (!r) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { px: e.clientX, py: e.clientY, ox: offset.x, oy: offset.y, l: r.left, t: r.top, w: r.width, h: r.height }; },
    onPointerMove(e) {
      const d = drag.current; if (!d) return;
      const dx = Math.min(innerWidth - d.l - d.w, Math.max(-d.l, e.clientX - d.px)), dy = Math.min(innerHeight - d.t - d.h, Math.max(-d.t, e.clientY - d.py));
      setOffset({ x: d.ox + dx, y: d.oy + dy });
    },
    onPointerUp() { drag.current = null; }, onPointerCancel() { drag.current = null; }, style: { touchAction: 'none', cursor: 'grab' },
  } };
}
