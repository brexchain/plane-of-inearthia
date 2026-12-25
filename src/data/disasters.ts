/** Curated historic events plus the runtime store for the live USGS feed. Casualty figures are the commonly published estimates. */
import type { ExternalLink, LatLon } from '../types/earth';
export type DisasterType = 'earthquake' | 'volcano' | 'storm' | 'impact';
export interface DisasterEvent extends LatLon { id: string; type: DisasterType; name: string; date: string; /** epoch ms for live events */ timeMs?: number; magnitude: string; size: number; impact: string; facts: string[]; links: ExternalLink[]; live: boolean; depthKm?: number }
const wiki = (t: string): ExternalLink => ({ label: 'Wikipedia', url: `https://en.wikipedia.org/wiki/${t}`, kind: 'info' });
const usgs = (id: string): ExternalLink => ({ label: 'USGS event page', url: `https://earthquake.usgs.gov/earthquakes/eventpage/${id}`, kind: 'data' });
const gvp = (n: number): ExternalLink => ({ label: 'Smithsonian volcano page', url: `https://volcano.si.edu/volcano.cfm?vn=${n}`, kind: 'data' });
type Row = [id: string, type: DisasterType, name: string, date: string, lat: number, lon: number, magnitude: string, size: number, impact: string, facts: string[], links: ExternalLink[]];
const ROWS: Row[] = [
  ['valdivia-1960', 'earthquake', 'Valdivia earthquake, Chile', '1960-05-22', -38.14, -73.41, 'Mw 9.5', 9.5, 'Roughly 1,000 to 6,000 deaths (estimates vary)', ['The strongest earthquake ever recorded by instruments.', 'Its tsunami crossed the Pacific and killed people in Hawaii, Japan and the Philippines.'], [wiki('1960_Valdivia_earthquake')]],
  ['alaska-1964', 'earthquake', 'Great Alaska earthquake', '1964-03-27', 60.91, -147.34, 'Mw 9.2', 9.2, 'About 131 deaths, most from tsunamis', ['The most powerful earthquake recorded in North America. The shaking lasted about four and a half minutes.'], [wiki('1964_Alaska_earthquake')]],
  ['sumatra-2004', 'earthquake', 'Indian Ocean earthquake and tsunami', '2004-12-26', 3.3, 95.98, 'Mw 9.1', 9.1, 'About 227,900 deaths in 14 countries', ['One of the deadliest natural disasters in recorded history. It led to the Indian Ocean tsunami warning system.'], [usgs('official20041226005853450_30'), wiki('2004_Indian_Ocean_earthquake_and_tsunami')]],
  ['tohoku-2011', 'earthquake', 'Tōhoku earthquake and tsunami, Japan', '2011-03-11', 38.3, 142.37, 'Mw 9.1', 9.1, 'More than 18,000 dead or missing', ['The strongest earthquake recorded in Japan. The tsunami caused the Fukushima Daiichi nuclear accident.'], [usgs('official20110311054624120_30'), wiki('2011_Tōhoku_earthquake_and_tsunami')]],
  ['haiti-2010', 'earthquake', 'Haiti earthquake', '2010-01-12', 18.44, -72.57, 'Mw 7.0', 7, 'Estimates range from about 100,000 to 316,000 deaths', ['The shallow rupture was only about 25 km from the capital, Port-au-Prince.'], [wiki('2010_Haiti_earthquake')]],
  ['turkey-2023', 'earthquake', 'Kahramanmaraş earthquakes, Türkiye and Syria', '2023-02-06', 37.23, 37.01, 'Mw 7.8', 7.8, 'More than 50,000 deaths', ['A second earthquake of magnitude 7.5 followed about nine hours later.'], [usgs('us6000jllz'), wiki('2023_Turkey–Syria_earthquakes')]],
  ['nepal-2015', 'earthquake', 'Gorkha earthquake, Nepal', '2015-04-25', 28.23, 84.73, 'Mw 7.8', 7.8, 'About 9,000 deaths', ['Triggered an avalanche on Mount Everest that struck Base Camp.'], [usgs('us20002926'), wiki('April_2015_Nepal_earthquake')]],
  ['tangshan-1976', 'earthquake', 'Tangshan earthquake, China', '1976-07-28', 39.6, 118.2, 'Mw 7.6', 7.6, 'At least 242,000 deaths (official figure)', ['Struck at 3:42 in the morning, local time, directly beneath the city.'], [wiki('1976_Tangshan_earthquake')]],
  ['sanfrancisco-1906', 'earthquake', 'San Francisco earthquake', '1906-04-18', 37.75, -122.55, 'Mw 7.9', 7.9, 'About 3,000 deaths', ['Fires after the shock destroyed most of the city. The study of it led to the elastic-rebound theory.'], [wiki('1906_San_Francisco_earthquake')]],
  ['lisbon-1755', 'earthquake', 'Lisbon earthquake', '1755-11-01', 36, -11, '≈ M 8.5 (estimate)', 8.5, 'Tens of thousands of deaths', ['Happened on All Saints’ Day; earthquake, tsunami and fire destroyed most of Lisbon. The epicentre is only known approximately.'], [wiki('1755_Lisbon_earthquake')]],
  ['tambora-1815', 'volcano', 'Eruption of Mount Tambora', '1815-04-10', -8.25, 118, 'VEI 7', 9, 'At least 71,000 deaths (commonly cited estimate)', ['The largest eruption in recorded history. 1816 became the “year without a summer”.'], [gvp(264040), wiki('1815_eruption_of_Mount_Tambora')]],
  ['krakatoa-1883', 'volcano', 'Eruption of Krakatoa', '1883-08-27', -6.1, 105.42, 'VEI 6', 8.4, 'More than 36,000 deaths', ['The explosion was heard on Rodrigues, almost 4,800 km away.'], [gvp(262000), wiki('1883_eruption_of_Krakatoa')]],
  ['pelee-1902', 'volcano', 'Eruption of Mount Pelée, Martinique', '1902-05-08', 14.81, -61.17, 'VEI 4', 7.4, 'About 28,000 deaths', ['A pyroclastic flow destroyed the town of Saint-Pierre within minutes.'], [gvp(360120), wiki('1902_eruption_of_Mount_Pelée')]],
  ['ruiz-1985', 'volcano', 'Armero tragedy, Nevado del Ruiz', '1985-11-13', 4.89, -75.32, 'VEI 3', 7.2, 'About 23,000 deaths', ['Mudflows from melted summit ice buried the town of Armero.'], [gvp(351020), wiki('Armero_tragedy')]],
  ['pinatubo-1991', 'volcano', 'Eruption of Mount Pinatubo', '1991-06-15', 15.14, 120.35, 'VEI 6', 8.2, 'More than 800 deaths; timely evacuation saved thousands', ['Its aerosols cooled the global climate by about 0.5 °C.'], [gvp(273083), wiki('1991_eruption_of_Mount_Pinatubo')]],
  ['sthelens-1980', 'volcano', 'Eruption of Mount St. Helens', '1980-05-18', 46.2, -122.18, 'VEI 5', 7.5, '57 deaths', ['The north flank collapsed in the largest landslide in recorded history.'], [gvp(321050), wiki('1980_eruption_of_Mount_St._Helens')]],
  ['hunga-2022', 'volcano', 'Hunga Tonga–Hunga Haʻapai eruption', '2022-01-15', -20.55, -175.39, 'VEI 5–6', 8, 'At least 6 deaths', ['The plume reached about 57 km, the highest ever observed. The pressure wave circled the Earth several times.'], [gvp(243040), wiki('2022_Hunga_Tonga–Hunga_Haʻapai_eruption_and_tsunami')]],
  ['bhola-1970', 'storm', 'Bhola cyclone, today’s Bangladesh', '1970-11-12', 22.3, 91, '≈ Category 4 equivalent', 9, 'Estimated 300,000–500,000 deaths, the deadliest tropical cyclone on record', ['The storm surge came at high tide and flooded the islands of the Ganges Delta at night.'], [wiki('1970_Bhola_cyclone')]],
  ['katrina-2005', 'storm', 'Hurricane Katrina', '2005-08-29', 29.3, -89.6, 'Category 3 at landfall (peak 5)', 8, 'About 1,390 deaths (figure revised by the NHC in 2023)', ['Levee failures flooded about 80 % of New Orleans.'], [wiki('Hurricane_Katrina')]],
  ['haiyan-2013', 'storm', 'Typhoon Haiyan (Yolanda)', '2013-11-08', 11, 125, 'Category 5 equivalent', 8.6, 'At least 6,300 deaths in the Philippines', ['One of the strongest landfalls ever recorded.'], [wiki('Typhoon_Haiyan')]],
  ['tunguska-1908', 'impact', 'Tunguska event', '1908-06-30', 60.89, 101.89, '≈ 3–15 Mt TNT (estimates)', 8.2, 'About 2,150 km² of forest flattened', ['An air burst over Siberia. No large crater was found.'], [wiki('Tunguska_event')]],
  ['chelyabinsk-2013', 'impact', 'Chelyabinsk meteor', '2013-02-15', 55, 60.5, '≈ 400–500 kt TNT', 7.3, 'About 1,500 injured, mostly by broken glass', ['An asteroid of roughly 20 m entered at about 19 km/s.'], [wiki('Chelyabinsk_meteor')]],
];
export const DISASTERS: DisasterEvent[] = ROWS.map(([id, type, name, date, lat, lon, magnitude, size, impact, facts, links]) => ({ id, type, name, date, lat, lon, magnitude, size, impact, facts, links, live: false }));
const live = new Map<string, DisasterEvent>();
export const setLiveQuakes = (q: DisasterEvent[]): void => { live.clear(); for (const e of q) live.set(e.id, e); };
export const findDisaster = (id: string): DisasterEvent | undefined => live.get(id) ?? DISASTERS.find((d) => d.id === id);

const rec = (v: unknown): Record<string, unknown> | null => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : null);
/** Parses a USGS GeoJSON summary feed, strongest first. Malformed features are skipped. */
export function parseUsgs(json: unknown, limit = 25): DisasterEvent[] {
  const f = rec(json)?.['features']; if (!Array.isArray(f)) return []; const out: DisasterEvent[] = [];
  for (const raw of f as unknown[]) {
    const x = rec(raw), p = rec(x?.['properties']), c = rec(x?.['geometry'])?.['coordinates'], id = x?.['id'];
    if (!p || typeof id !== 'string' || !Array.isArray(c) || typeof c[0] !== 'number' || typeof c[1] !== 'number' || typeof p['mag'] !== 'number' || typeof p['time'] !== 'number') continue;
    const mag = p['mag'], url = p['url'], tsunami = p['tsunami'] === 1;
    out.push({ id: `usgs:${id}`, type: 'earthquake', name: typeof p['place'] === 'string' ? p['place'] : 'Earthquake', date: new Date(p['time']).toISOString().slice(0, 10), timeMs: p['time'], lat: c[1], lon: c[0], magnitude: `M ${mag.toFixed(1)}`, size: mag, live: true,
      impact: tsunami ? 'Tsunami information was issued for this event.' : 'No impact data in the feed.', facts: ['Preliminary automatic or reviewed solution by the USGS.'], links: typeof url === 'string' && url.startsWith('https://earthquake.usgs.gov/') ? [{ label: 'USGS event page', url, kind: 'live' }] : [], ...(typeof c[2] === 'number' ? { depthKm: c[2] } : {}) });
  }
  return out.sort((a, b) => b.size - a.size).slice(0, limit);
}
