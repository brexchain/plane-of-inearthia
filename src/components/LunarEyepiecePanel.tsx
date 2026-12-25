import { useEffect, useRef, useState } from 'react';
import { Moon, X } from 'lucide-react';
import type { CardProps } from '../types/earth';
const PX = 260;
const SITES: readonly { name: string; lat: number; lon: number }[] = [
  { name: 'Tycho', lat: -43.3, lon: -11.4 }, { name: 'Copernicus', lat: 9.6, lon: -20.1 }, { name: 'Mare Tranquillitatis', lat: 8.5, lon: 31.4 }, { name: 'Mare Imbrium', lat: 32.8, lon: -15.6 }, { name: 'Mare Crisium', lat: 17, lon: 59.1 }, { name: 'Plato', lat: 51.6, lon: -9.4 },
];
/** Orthographic near-side view, north up, lit from the current elongation. Libration is not modelled. */
export function LunarEyepiecePanel({ engine, snap, onClose }: CardProps) {
  const canvas = useRef<HTMLCanvasElement>(null); const [tex, setTex] = useState<ImageData | null>(null); const [zoom, setZoom] = useState(1); const [site, setSite] = useState<string | null>(null);
  const { moonIllumination: ill, moonAgeDays: age, moonPhaseName: phase, moonAltitude, moonAzimuth, moon } = snap.sky; const elong = Math.round((age / 29.530588) * 720) / 2; const target = SITES.find((s) => s.name === site);
  useEffect(() => { let live = true; const i = new Image(); i.src = '/textures/moon.webp'; i.onload = () => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); if (!g || !live) return; g.drawImage(i, 0, 0); setTex(g.getImageData(0, 0, i.width, i.height)); }; return () => { live = false; }; }, []);
  useEffect(() => {
    const g = canvas.current?.getContext('2d'); if (!g || !tex) return; const out = g.createImageData(PX, PX), e = (elong * Math.PI) / 180, sx = Math.sin(e), sz = -Math.cos(e), k = 1 / (0.46 * PX * zoom), r = Math.PI / 180;
    const cx = target ? Math.cos(target.lat * r) * Math.sin(target.lon * r) * (1 - 1 / zoom) : 0, cy = target ? Math.sin(target.lat * r) * (1 - 1 / zoom) : 0;
    for (let y = 0, o = 0; y < PX; y++) for (let x = 0; x < PX; x++, o += 4) {
      out.data[o + 3] = 255; if (Math.hypot(x - PX / 2, y - PX / 2) > PX / 2 - 1) { out.data[o + 3] = 0; continue; }
      const X = (x - PX / 2) * k + cx, Y = (PX / 2 - y) * k + cy, q = 1 - X * X - Y * Y; if (q <= 0) { out.data[o] = 3; out.data[o + 1] = 6; out.data[o + 2] = 14; continue; }
      const Z = Math.sqrt(q), u = ((Math.atan2(X, Z) / Math.PI + 1) / 2) * tex.width, v = (0.5 - Math.asin(Y) / Math.PI) * tex.height, t = (Math.min(tex.height - 1, v | 0) * tex.width + (Math.min(tex.width - 1, u | 0))) * 4, l = Math.min(1, Math.max(0, (X * sx + Z * sz) * 2.2)), s = 0.05 + l * 1.15;
      out.data[o] = tex.data[t]! * s; out.data[o + 1] = tex.data[t + 1]! * s; out.data[o + 2] = tex.data[t + 2]! * s + 4;
    }
    g.putImageData(out, 0, 0);
  }, [tex, zoom, elong, target]);
  return (
    <section data-testid="lunar-eyepiece" aria-label="Lunar eyepiece" className="pointer-events-auto relative w-[min(19rem,calc(100vw-16px))] max-h-[70vh] overflow-y-auto no-scrollbar rounded-xl border border-white/10 bg-slate-950/85 p-3 text-[12px] text-slate-200 backdrop-blur">
      <button type="button" aria-label="Close lunar eyepiece" onClick={onClose} className="absolute right-1 top-1 grid size-9 place-items-center rounded-lg text-red-400 hover:bg-white/10"><X size={18} /></button>
      <h2 className="flex items-center gap-2 text-[13px] font-semibold text-sky-200"><Moon size={15} />{phase} · {(ill * 100).toFixed(0)}% lit</h2>
      <canvas ref={canvas} width={PX} height={PX} role="img" aria-label={`Moon, ${phase}`} className="mx-auto mt-2 block w-[min(230px,100%)] rounded-full ring-4 ring-slate-800" />
      <label className="mt-2 flex items-center gap-2"><span className="text-slate-400">Zoom</span><input aria-label="Eyepiece zoom" type="range" min={1} max={6} step={0.1} value={zoom} onChange={(e) => setZoom(+e.target.value)} className="h-8 flex-1 accent-sky-400" /><span className="w-8 text-right tabular-nums">{zoom.toFixed(1)}×</span></label>
      <div className="flex flex-wrap gap-1">{SITES.map((s) => <button key={s.name} type="button" aria-pressed={site === s.name} onClick={() => { setSite(site === s.name ? null : s.name); setZoom(site === s.name ? 1 : 4); }} className={`h-8 rounded-lg px-2 ${site === s.name ? 'bg-sky-500 text-slate-950' : 'bg-white/10 hover:bg-white/20'}`}>{s.name}</button>)}</div>
      <p className="mt-2 text-slate-300">Age {age.toFixed(1)} days. Overhead near {moon.placeName} ({moon.lat.toFixed(1)}°, {moon.lon.toFixed(1)}°). For the observer: elevation {moonAltitude.toFixed(0)}°, azimuth {moonAzimuth.toFixed(0)}°.</p>
      <button type="button" onClick={() => { engine.setSettings({ viewMode: 'eye', eyeAltitudeM: 384400000 }); onClose(); }} className="mt-2 h-9 w-full rounded-lg bg-white/10 font-medium hover:bg-white/20">View Earth from the Moon</button>
      <p className="mt-1.5 text-[11px] text-slate-500">North up as from the northern hemisphere; libration not shown.</p>
    </section>
  );
}
