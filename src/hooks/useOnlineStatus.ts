import { useSyncExternalStore } from 'react';
const subscribe = (cb: () => void): (() => void) => {
  addEventListener('online', cb); addEventListener('offline', cb);
  return () => { removeEventListener('online', cb); removeEventListener('offline', cb); };
};
export const useOnlineStatus = (): boolean => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
