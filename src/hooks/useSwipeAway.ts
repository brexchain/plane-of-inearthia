import { useRef, type PointerEvent } from 'react';
/** Drag a handle down past `threshold` px to dismiss. Moves `target` with the finger; spread the result on the handle. */
export function useSwipeAway(target: { current: HTMLElement | null }, onAway: () => void, threshold = 70) {
  const start = useRef<number | null>(null);
  const move = (y: number): void => { if (target.current) target.current.style.translate = y ? `0 ${y}px` : ''; };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => { if ((e.target as HTMLElement).closest('button,input,select')) return; start.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: PointerEvent<HTMLElement>) => { if (start.current !== null) move(Math.max(0, e.clientY - start.current)); },
    onPointerUp: (e: PointerEvent<HTMLElement>) => { if (start.current === null) return; const d = e.clientY - start.current; start.current = null; move(0); if (d > threshold) onAway(); },
    onPointerCancel: () => { start.current = null; move(0); },
    style: { touchAction: 'none' as const },
  };
}
