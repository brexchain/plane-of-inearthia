/** Antique names of cities and countries as clickable labels. */
import { HISTORICAL_NAMES } from '../data/historicalNames';
import type { EngineModule } from '../types/earth';
import { LabelLayer } from './geoLabels';
export function createHistoryNamesOverlay(): EngineModule {
  let countries: LabelLayer | null = null, cities: LabelLayer | null = null, on = false;
  return {
    id: 'historyNamesOverlay', init() {},
    onSettings(s, ctx) {
      on = s.showHistoryNames && s.viewMode !== 'eye';
      if (on && !countries) {
        const of = (t: 'city' | 'country') => HISTORICAL_NAMES.filter((h) => h.type === t).map((h) => ({ kind: 'history' as const, id: h.id, label: h.antique, lat: h.lat, lon: h.lon }));
        countries = new LabelLayer(ctx, of('country'), { chip: 'rounded px-1 text-[11px] font-serif uppercase tracking-[0.16em] text-amber-200/95 [text-shadow:0_1px_3px_#000,0_0_6px_#000]', offsetY: -22 });
        cities = new LabelLayer(ctx, of('city'), { chip: 'rounded-md border border-amber-200/45 bg-[#2b1d0c]/90 px-1.5 py-0.5 font-serif text-[12px] leading-none text-amber-100 shadow-md shadow-black/50', icon: '❧', offsetY: -22 });
      }
      if (!on) {
        countries?.setVisible(false);
        cities?.setVisible(false);
      }
    },
    update(_dt, ctx) { const v = on && ctx.mode() === 'explore'; countries?.setVisible(v); cities?.setVisible(v); if (v) { cities?.update(ctx); countries?.update(ctx); } },
    dispose() { countries?.dispose(); cities?.dispose(); },
  };
}
