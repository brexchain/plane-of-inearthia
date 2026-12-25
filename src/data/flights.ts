/** Real airports and city pairs flown commercially. Aircraft positions in the app are simulated, never tracked. */
import type { LatLon } from '../types/earth';
export interface Airport extends LatLon { iata: string; city: string; name: string; cc: string }
const a = (iata: string, city: string, name: string, cc: string, lat: number, lon: number): Airport => ({ iata, city, name, cc, lat, lon });
export const AIRPORTS: Record<string, Airport> = Object.fromEntries([
  a('SIN', 'Singapore', 'Changi', 'SG', 1.3592, 103.9894), a('JFK', 'New York', 'John F. Kennedy', 'US', 40.6398, -73.7789), a('PER', 'Perth', 'Perth Airport', 'AU', -31.9403, 115.9669),
  a('LHR', 'London', 'Heathrow', 'GB', 51.4706, -0.4619), a('SYD', 'Sydney', 'Kingsford Smith', 'AU', -33.9461, 151.1772), a('SCL', 'Santiago', 'Arturo Merino Benítez', 'CL', -33.393, -70.7858),
  a('JNB', 'Johannesburg', 'O. R. Tambo', 'ZA', -26.1392, 28.246), a('AKL', 'Auckland', 'Auckland Airport', 'NZ', -37.0081, 174.7917), a('DOH', 'Doha', 'Hamad', 'QA', 25.2731, 51.6081),
  a('DXB', 'Dubai', 'Dubai International', 'AE', 25.2528, 55.3644), a('LAX', 'Los Angeles', 'Los Angeles International', 'US', 33.9425, -118.4081), a('GRU', 'São Paulo', 'Guarulhos', 'BR', -23.4356, -46.4731),
  a('MEX', 'Mexico City', 'Benito Juárez', 'MX', 19.4363, -99.0721), a('MAD', 'Madrid', 'Barajas', 'ES', 40.4936, -3.5668), a('VIE', 'Vienna', 'Schwechat', 'AT', 48.1103, 16.5697),
  a('NRT', 'Tokyo', 'Narita', 'JP', 35.7647, 140.3864), a('HND', 'Tokyo', 'Haneda', 'JP', 35.5523, 139.78), a('CPT', 'Cape Town', 'Cape Town International', 'ZA', -33.9648, 18.6017),
  a('PUQ', 'Punta Arenas', 'Presidente Ibáñez', 'CL', -53.0026, -70.8546), a('KEF', 'Reykjavík', 'Keflavík', 'IS', 63.985, -22.6056), a('ANC', 'Anchorage', 'Ted Stevens', 'US', 61.1744, -149.9964), a('FRA', 'Frankfurt', 'Frankfurt am Main', 'DE', 50.0333, 8.5706),
].map((x) => [x.iata, x]));
export interface FlightRoute { id: string; from: string; to: string; note: string }
const r = (from: string, to: string, note: string): FlightRoute => ({ id: `${from}-${to}`.toLowerCase(), from, to, note });
export const FLIGHT_ROUTES: FlightRoute[] = [
  r('SIN', 'JFK', 'Singapore Airlines flies this pair with the ultra-long-range Airbus A350-900ULR; it is the longest scheduled passenger route by distance.'),
  r('PER', 'LHR', 'Qantas opened the first regular non-stop service between Australia and Europe here in March 2018 with the Boeing 787-9.'),
  r('SYD', 'SCL', 'A deep-southern route. On the flat-disk projection the chord is more than twice the great circle, yet the scheduled time matches the great circle.'),
  r('SYD', 'JNB', 'Crosses the southern Indian Ocean, often far south of the direct map line to use the winds.'),
  r('AKL', 'DOH', 'One of the longest scheduled flights in the world.'), r('AKL', 'SCL', 'Crosses the South Pacific almost without any diversion airport nearby.'),
  r('DXB', 'AKL', 'Emirates serves this ultra-long pair with the Airbus A380.'), r('DXB', 'LAX', 'Its great circle runs over Russia and the high Arctic.'), r('JFK', 'LHR', 'The classic transatlantic pair. Eastbound flights use the jet stream and are usually about an hour faster.'),
  r('GRU', 'JNB', 'South Atlantic crossing between the two largest cities of the southern hemisphere’s west and south.'), r('MEX', 'MAD', 'Links Mexico with Spain across the Atlantic.'), r('VIE', 'NRT', 'Austrian Airlines route from Vienna to Japan.'),
  r('SYD', 'LAX', 'Trans-Pacific trunk route.'), r('SIN', 'LHR', 'One of the busiest Asia–Europe trunk routes.'), r('SCL', 'PUQ', 'The domestic flight to the gateway for Antarctic flights.'), r('FRA', 'CPT', 'Almost due south: hardly any time-zone change on a flight of about 12 hours.'),
  r('LHR', 'KEF', 'Short hop to Iceland.'), r('ANC', 'HND', 'Anchorage was the great refuelling stop between Europe and Japan while Soviet airspace was closed; today it is a major cargo hub. Shown as an example pair, not a passenger schedule.'),
];
export const airport = (iata: string): Airport => AIRPORTS[iata]!;
