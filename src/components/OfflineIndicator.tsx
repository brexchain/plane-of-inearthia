import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
export function OfflineIndicator() {
  if (useOnlineStatus()) return null;
  return <div role="status" data-testid="offline" className="fixed left-1/2 top-[calc(var(--hud-top)+2px)] z-20 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-300/40 bg-slate-950/90 px-3 py-1 text-[11px] text-amber-200"><WifiOff size={13} />Offline: live weather paused</div>;
}
