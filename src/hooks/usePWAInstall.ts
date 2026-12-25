import { useCallback, useEffect, useState } from 'react';
interface InstallPromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
const isIos = (): boolean => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = (): boolean => matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && navigator.standalone === true);
/** canInstall: the browser offered a prompt. iosHint: install only works through the share sheet. */
export function usePWAInstall(): { canInstall: boolean; iosHint: boolean; installed: boolean; install: () => Promise<void> } {
  const [evt, setEvt] = useState<InstallPromptEvent | null>(null), [installed, setInstalled] = useState(isStandalone);
  useEffect(() => {
    const before = (e: Event): void => { e.preventDefault(); setEvt(e as InstallPromptEvent); }, done = (): void => { setInstalled(true); setEvt(null); };
    addEventListener('beforeinstallprompt', before); addEventListener('appinstalled', done);
    return () => { removeEventListener('beforeinstallprompt', before); removeEventListener('appinstalled', done); };
  }, []);
  const install = useCallback(async () => { if (!evt) return; await evt.prompt(); await evt.userChoice; setEvt(null); }, [evt]);
  return { canInstall: evt !== null && !installed, iosHint: isIos() && !installed, installed, install };
}
