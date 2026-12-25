/** Greatest-eclipse circumstances from the NASA/GSFC eclipse catalogue (F. Espenak). Times UT, rounded to the minute. */
export interface EclipseRecord { id: string; type: 'total' | 'annular' | 'hybrid' | 'lunar-total'; date: string; greatestUtc: string; lat: number; lon: number; durationS: number | null; region: string }
const e = (type: EclipseRecord['type'], greatestUtc: string, lat: number, lon: number, durationS: number | null, region: string): EclipseRecord => ({ id: `${type}-${greatestUtc.slice(0, 10)}`, type, date: greatestUtc.slice(0, 10), greatestUtc, lat, lon, durationS, region });
export const ECLIPSES: readonly EclipseRecord[] = [
  e('total', '2017-08-21T18:25:00Z', 37.0, -87.7, 160, 'North Pacific, United States, South Atlantic'),
  e('total', '2019-07-02T19:23:00Z', -17.4, -109.0, 273, 'South Pacific, Chile, Argentina'),
  e('total', '2020-12-14T16:13:00Z', -40.3, -67.9, 130, 'South Pacific, Chile, Argentina, South Atlantic'),
  e('total', '2021-12-04T07:33:00Z', -76.8, -46.2, 114, 'Antarctica'),
  e('hybrid', '2023-04-20T04:17:00Z', -9.6, 125.8, 76, 'Indian Ocean, Australia, Indonesia'),
  e('annular', '2023-10-14T17:59:00Z', 11.4, -83.1, 317, 'Western United States, Central America, Brazil'),
  e('total', '2024-04-08T18:17:00Z', 25.3, -104.1, 268, 'Mexico, United States, Canada'),
  e('annular', '2024-10-02T18:45:00Z', -22.0, -114.5, 445, 'Pacific, southern Chile and Argentina'),
  e('total', '2026-08-12T17:46:00Z', 65.2, -25.2, 138, 'Arctic, Greenland, Iceland, Spain'),
  e('annular', '2027-02-06T16:00:00Z', -31.3, -48.5, 471, 'Chile, Argentina, Atlantic, West Africa'),
  e('total', '2027-08-02T10:07:00Z', 25.5, 33.2, 383, 'Spain, North Africa, Egypt, Arabia'),
  e('annular', '2028-01-26T15:08:00Z', 3.0, -51.5, 627, 'Ecuador to Brazil, Spain'),
  e('total', '2028-07-22T02:56:00Z', -15.6, 126.7, 310, 'Australia, New Zealand'),
];
export const nextEclipse = (ms: number): EclipseRecord | undefined => ECLIPSES.find((x) => Date.parse(x.greatestUtc) > ms);
