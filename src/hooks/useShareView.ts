import { useCallback } from 'react';
import { buildShareUrl, encodeShareHash, snapshotToShareState } from '../engine/shareLink';
import type { EngineSnapshot, LatLon } from '../types/earth';
import { useHudUi } from '../components/hudKit';

/** Copies a shareable URL hash capturing the live camera, shading style, relief, analemma, and UTC clock. */
export function useShareView(): (snap: EngineSnapshot, overrideTarget?: LatLon, label?: string) => void {
  const { notify } = useHudUi();
  return useCallback((snap: EngineSnapshot, overrideTarget?: LatLon, label?: string) => {
    const state = snapshotToShareState(snap, overrideTarget);
    const hash = encodeShareHash(state);
    const url = buildShareUrl(window.location.href, state);
    try {
      window.history.replaceState(null, '', hash);
    } catch {
      /* ignore sandbox history restrictions */
    }
    const suffix = label ? ` (${label})` : '';
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(
        () => notify(`Share link copied${suffix}`),
        () => notify(`View link updated in address bar${suffix}`),
      );
    } else {
      notify(`View link updated in address bar${suffix}`);
    }
  }, [notify]);
}
