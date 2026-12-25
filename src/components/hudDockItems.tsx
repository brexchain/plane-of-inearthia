import { Car, Gamepad2, Layers, Plane, Radar, Ruler } from 'lucide-react';
import type { ReactNode } from 'react';
import type { HudProps } from '../types/earth';
import { useHudUi } from './hudKit';
export interface DockItem { id: string; label: string; icon: ReactNode; on: boolean; testid: string; run: () => void }
/** The one list behind both the mobile bottom bar and the desktop side dock. */
export function useDockItems({ engine, snap }: HudProps): DockItem[] {
  const { panel, setPanel, prefs, setPrefs, mobile } = useHudUi(), size = 19, tab = (p: 'drawer' | 'flight' | 'race' | 'radar') => () => setPanel(panel === p ? null : p), ruler = snap.settings.rulerActive;
  const openRadar = (): void => {
    if (panel === 'radar') { setPanel(null); return; }
    if (!snap.settings.showFlights) engine.setSettings({ showFlights: true });
    setPanel('radar');
  };
  return [
    { id: 'layers', label: 'Layers', icon: <Layers size={size} />, on: panel === 'drawer', testid: 'open-drawer', run: tab('drawer') },
    { id: 'radar', label: 'Radar', icon: <Radar size={size} />, on: panel === 'radar', testid: 'open-radar', run: openRadar },
    { id: 'fly', label: 'Fly', icon: <Plane size={size} />, on: panel === 'flight', testid: 'open-flight', run: tab('flight') },
    { id: 'race', label: 'Race', icon: <Car size={size} />, on: panel === 'race', testid: 'open-race', run: tab('race') },
    { id: 'ruler', label: 'Ruler', icon: <Ruler size={size} />, on: ruler, testid: 'toggle-ruler', run: () => { if (ruler) engine.clearRuler(); else if (mobile) setPanel(null); engine.setSettings({ rulerActive: !ruler }); } },
    { id: 'steer', label: 'Steer', icon: <Gamepad2 size={size} />, on: prefs.steer, testid: 'toggle-steer', run: () => { setPanel(null); engine.steer(0, 0); setPrefs({ steer: !prefs.steer }); } },
  ];
}
