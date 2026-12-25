import { Download } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Btn } from './hudKit';
/** Renders nothing unless installing is actually possible. */
export function PWAInstallButton() {
  const { canInstall, iosHint, install } = usePWAInstall(), [hint, setHint] = useState(false);
  if (!canInstall && !iosHint) return null;
  return <div><Btn wide data-testid="pwa-install" onClick={() => { if (canInstall) void install(); else setHint(true); }}><Download size={14} />Install app</Btn>{hint && <p className="px-1 pt-1 text-[11px] text-slate-300">In Safari, tap Share, then “Add to Home Screen”.</p>}</div>;
}
