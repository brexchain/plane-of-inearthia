import { useEffect, useRef, type ReactNode } from 'react';
/** Round drag pad. onMove gets -1..1 (y up) plus pixel deltas; (0,0) on release. */
export function Stick({ label, size, onMove, children, className, testid }: { label: string; size: number; onMove: (x: number, y: number, dx: number, dy: number) => void; children?: ReactNode; className?: string; testid?: string }) {
  const knob = useRef<HTMLSpanElement>(null), last = useRef<{ x: number; y: number } | null>(null), cb = useRef(onMove);
  useEffect(() => { cb.current = onMove; });
  useEffect(() => () => { if (last.current) cb.current(0, 0, 0, 0); }, []);
  const set = (x: number, y: number): void => { if (knob.current) knob.current.style.transform = `translate(${x * size * 0.3}px,${-y * size * 0.3}px)`; };
  const end = (): void => { if (!last.current) return; last.current = null; set(0, 0); onMove(0, 0, 0, 0); };
  return (
    <div role="application" aria-label={label} data-testid={testid} className={`pointer-events-auto relative grid touch-none select-none place-items-center rounded-full border border-white/20 bg-slate-950/60 backdrop-blur-sm ${className ?? ''}`} style={{ width: size, height: size }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = { x: e.clientX, y: e.clientY }; }}
      onPointerMove={(e) => {
        const p = last.current; if (!p) return; const r = e.currentTarget.getBoundingClientRect(), h = size / 2; let x = (e.clientX - r.left - h) / h, y = -(e.clientY - r.top - h) / h; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
        const dx = e.clientX - p.x, dy = e.clientY - p.y; last.current = { x: e.clientX, y: e.clientY }; set(x, y); onMove(x, y, dx, dy);
      }} onPointerUp={end} onPointerCancel={end}>
      {children}<span ref={knob} className="pointer-events-none absolute rounded-full border border-sky-300/50 bg-sky-400/40" style={{ width: size * 0.42, height: size * 0.42 }} />
    </div>
  );
}
