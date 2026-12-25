/** Deterministic timetable simulation shared by the flight layer and its card. */
import { FLIGHT_ROUTES, airport, type FlightRoute } from '../data/flights.ts';
import { greatCircleKm } from './projection.ts';
export const CRUISE_KMH = 900;
export const routeKm = (r: FlightRoute): number => greatCircleKm(airport(r.from), airport(r.to));
export const blockHours = (r: FlightRoute): number => routeKm(r) / CRUISE_KMH + 0.5;
const TURN_H = 2;
export interface SimFlight { /** 0..1 from route.from to route.to */ progress: number; outbound: boolean; onGround: boolean; remainingH: number }
/** One aircraft shuttles back and forth on each route; `out` is reused to avoid allocation. */
export function simulateFlight(index: number, timeMs: number, out: SimFlight): SimFlight {
  const h = blockHours(FLIGHT_ROUTES[index]!), leg = h + TURN_H; let t = (timeMs / 3600000 + index * 5.37) % (2 * leg); if (t < 0) t += 2 * leg;
  out.outbound = t < leg; if (!out.outbound) t -= leg; out.onGround = t > h; const p = Math.min(1, t / h);
  out.progress = out.outbound ? p : 1 - p; out.remainingH = Math.max(0, h - t); return out;
}
