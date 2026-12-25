/** Representative cities for the time-zone overlay. Local times come from Intl (IANA rules incl. DST), not from the offsets drawn. */
export interface ZoneCity { city: string; tz: string; lat: number; lon: number }
const z = (city: string, tz: string, lat: number, lon: number): ZoneCity => ({ city, tz, lat, lon });
export const ZONE_CITIES: readonly ZoneCity[] = [
  z('Honolulu', 'Pacific/Honolulu', 21.31, -157.86), z('Anchorage', 'America/Anchorage', 61.22, -149.9), z('Los Angeles', 'America/Los_Angeles', 34.05, -118.24), z('Denver', 'America/Denver', 39.74, -104.99), z('Mexico City', 'America/Mexico_City', 19.43, -99.13),
  z('New York', 'America/New_York', 40.71, -74.01), z('Punta Arenas', 'America/Punta_Arenas', -53.16, -70.92), z('São Paulo', 'America/Sao_Paulo', -23.55, -46.63), z('Azores', 'Atlantic/Azores', 37.74, -25.67), z('London', 'Europe/London', 51.51, -0.13), z('Vienna', 'Europe/Vienna', 48.21, 16.37),
  z('Cape Town', 'Africa/Johannesburg', -33.92, 18.42), z('Nairobi', 'Africa/Nairobi', -1.29, 36.82), z('Dubai', 'Asia/Dubai', 25.2, 55.27), z('Tehran', 'Asia/Tehran', 35.69, 51.39), z('Karachi', 'Asia/Karachi', 24.86, 67.01), z('Delhi', 'Asia/Kolkata', 28.61, 77.21), z('Kathmandu', 'Asia/Kathmandu', 27.72, 85.32),
  z('Dhaka', 'Asia/Dhaka', 23.81, 90.41), z('Bangkok', 'Asia/Bangkok', 13.76, 100.5), z('Singapore', 'Asia/Singapore', 1.35, 103.82), z('Tokyo', 'Asia/Tokyo', 35.68, 139.65), z('Adelaide', 'Australia/Adelaide', -34.93, 138.6), z('Sydney', 'Australia/Sydney', -33.87, 151.21), z('Nouméa', 'Pacific/Noumea', -22.27, 166.45), z('Auckland', 'Pacific/Auckland', -36.85, 174.76), z('Kiritimati', 'Pacific/Kiritimati', 1.87, -157.4),
];
const cache = new Map<string, Intl.DateTimeFormat>();
export function formatZone(tz: string, ms: number): string {
  let f = cache.get(tz); if (!f) { f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', weekday: 'short' }); cache.set(tz, f); } return f.format(ms);
}
