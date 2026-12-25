/** Shared frame for the live-layer cards. App places it (.hud-card): side card on desktop, bottom sheet on phones. */
import { ExternalLink as LinkIcon, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ExternalLink } from '../types/earth';
export function LayerCard({ kind, icon, title, subtitle, badge, onClose, children }: { kind: string; icon: string; title: string; subtitle?: string; badge?: { text: string; tone: 'live' | 'sim' | 'past' }; onClose: () => void; children: ReactNode }) {
  const tone = badge?.tone === 'live' ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40' : badge?.tone === 'sim' ? 'bg-amber-500/15 text-amber-200 border-amber-400/40' : 'bg-slate-500/20 text-slate-200 border-white/20';
  return (
    <section data-testid={`card-${kind}`} role="dialog" aria-label={title} className="w-full rounded-xl border border-white/10 bg-slate-950/85 p-3 text-[12px] text-slate-200 shadow-2xl backdrop-blur">
      <header className="mb-2 flex items-start gap-2">
        <span className="text-xl leading-none" aria-hidden>{icon}</span>
        <div className="min-w-0 flex-1"><h2 className="text-[13px] font-semibold leading-tight text-white">{title}</h2>{subtitle && <p className="text-[11px] text-slate-400">{subtitle}</p>}{badge && <span className={`mt-1 inline-block rounded border px-1.5 py-0.5 text-[11px] ${tone}`}>{badge.text}</span>}</div>
        <button type="button" onClick={onClose} aria-label="Close card" className="grid size-9 shrink-0 place-items-center rounded-lg bg-red-600/80 text-white hover:bg-red-500"><X size={16} /></button>
      </header>
      {children}
    </section>
  );
}
export function Stats({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="my-2 grid grid-cols-2 gap-1.5">{rows.map(([k, v]) => <div key={k} className="rounded-md bg-white/5 px-2 py-1"><dt className="text-[11px] text-slate-400">{k}</dt><dd className="font-medium tabular-nums text-slate-100">{v}</dd></div>)}</dl>;
}
export const Facts = ({ items }: { items: string[] }) => <ul className="my-2 list-disc space-y-1 pl-4 text-slate-300 marker:text-sky-400">{items.map((f) => <li key={f}>{f}</li>)}</ul>;
export const Links = ({ items }: { items: ExternalLink[] }) => <div className="mt-2 flex flex-wrap gap-1.5">{items.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/10 px-2 text-sky-200 hover:bg-sky-500/25"><LinkIcon size={12} />{l.label}</a>)}</div>;
export const fmtKm = (v: number): string => `${Math.round(v).toLocaleString('en')} km`;
export const fmtLatLon = (lat: number, lon: number): string => `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
