import { RACE_TRACKS } from '../data/raceTracks';
import type { IEarthEngine } from '../types/earth';
/** Read-only handles for the end-to-end suite and for debugging. */
declare global { interface Window { __earth?: IEarthEngine; __raceTracks?: typeof RACE_TRACKS } }
export const exposeEngine = (e: IEarthEngine | undefined): void => { window.__earth = e; window.__raceTracks = RACE_TRACKS; };
