/** Documented airline emergencies and diversions used by the `emergency-flights` track. */
import type { LatLon } from '../types/earth';
export interface EmergencyDiversion { id: string; flight: string; date: string; planned: string; divertedTo: string; at: LatLon; summary: string }
export const EMERGENCY_DIVERSIONS: EmergencyDiversion[] = [
  { id: 'ac143', flight: 'Air Canada 143', date: '1983-07-23', planned: 'Montréal – Ottawa – Edmonton', divertedTo: 'Gimli, Manitoba', at: { lat: 50.628, lon: -97.043 }, summary: 'The "Gimli Glider": a Boeing 767 ran out of fuel after a metric/imperial mix-up and glided to a former air base.' },
  { id: 'ts236', flight: 'Air Transat 236', date: '2001-08-24', planned: 'Toronto – Lisbon', divertedTo: 'Lajes, Azores', at: { lat: 38.762, lon: -27.091 }, summary: 'A fuel leak left an Airbus A330 without power; the crew glided about 120 km to Lajes and everyone survived.' },
  { id: 'gander911', flight: '38 airliners', date: '2001-09-11', planned: 'North Atlantic to the USA', divertedTo: 'Gander, Newfoundland', at: { lat: 48.937, lon: -54.568 }, summary: 'When US airspace closed, 38 airliners with more than 6,500 people landed at Gander.' },
  { id: 'ba9', flight: 'British Airways 9', date: '1982-06-24', planned: 'Kuala Lumpur – Perth', divertedTo: 'Jakarta', at: { lat: -6.266, lon: 106.891 }, summary: 'Volcanic ash from Mount Galunggung stopped all four engines of a Boeing 747; they restarted once it glided clear.' },
  { id: 'qf32', flight: 'Qantas 32', date: '2010-11-04', planned: 'Singapore – Sydney', divertedTo: 'Singapore Changi', at: { lat: 1.364, lon: 103.991 }, summary: 'An A380 returned to Singapore after an uncontained failure of one of its engines near Batam. Nobody was injured.' },
];
