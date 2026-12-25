import { CRUISE_KMH } from '../engine/flightSchedule';
/** Jet travel time on a great-circle distance, without stops. */
export const blockTime = (km: number): string => { const m = Math.round((km / CRUISE_KMH) * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };
