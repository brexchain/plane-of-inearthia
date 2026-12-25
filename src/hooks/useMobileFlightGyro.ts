/** Gyroscope steering shared by free flight and racing. Feeds engine.setGyro with calibrated, smoothed -1..1 values. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { IEarthEngine } from '../types/earth';
import { gravityToTilt, shapeAxis, wrapDeg } from './gyroMath';

type PermissionAnswer = 'granted' | 'denied' | 'prompt';
type OrientationCtor = { requestPermission?: () => Promise<PermissionAnswer> };
const hasSensor = (): boolean => typeof window !== 'undefined' && 'DeviceOrientationEvent' in window && window.isSecureContext;

/** Call directly inside a click (iOS needs the gesture). Only an explicit 'denied' blocks; Chromium 155+ may answer 'prompt'. */
export async function requestGyroPermission(): Promise<'usable' | 'denied' | 'unsupported'> {
  if (!hasSensor()) return 'unsupported';
  const ask = (window.DeviceOrientationEvent as unknown as OrientationCtor).requestPermission;
  if (!ask) return 'usable';
  return (await ask.call(window.DeviceOrientationEvent)) === 'denied' ? 'denied' : 'usable';
}

export interface MobileFlightGyro { supported: boolean; active: boolean; denied: boolean; error: string | null; enable(): Promise<void>; disable(): void; calibrate(): void }

export function useMobileFlightGyro(engine: IEarthEngine): MobileFlightGyro {
  const [active, setActive] = useState(false), [denied, setDenied] = useState(false), [error, setError] = useState<string | null>(null);
  const [supported] = useState(hasSensor);
  const stopRef = useRef<(() => void) | null>(null), zero = useRef<{ steer: number; pitch: number } | null>(null), request = useRef(0);

  const release = useCallback(() => { request.current++; stopRef.current?.(); stopRef.current = null; }, []);
  const disable = useCallback(() => { release(); setActive(false); setError(null); }, [release]);
  const calibrate = useCallback(() => { zero.current = null; }, []);
  const enable = useCallback(async () => {
    release(); const id = request.current; setError(null);
    let answer: Awaited<ReturnType<typeof requestGyroPermission>>;
    try { answer = await requestGyroPermission(); } catch { if (id === request.current) setError('Tap to allow motion access'); return; }
    if (id !== request.current) return;
    setDenied(answer === 'denied');
    if (answer !== 'usable') { setError(answer === 'denied' ? 'Motion access denied in browser settings' : 'No motion sensor'); return; }
    zero.current = null; let steer = 0, pitch = 0, lastT = 0, seen = false;
    const onEvent = (e: DeviceOrientationEvent): void => {
      if (e.beta === null || e.gamma === null) return;
      if (!seen) { seen = true; setActive(true); }
      const t = gravityToTilt(e.beta, e.gamma, screen.orientation?.angle ?? 0); zero.current ??= t;
      const now = performance.now(), k = lastT ? 1 - Math.exp(-(now - lastT) / 90) : 1; lastT = now;
      steer += (shapeAxis(wrapDeg(t.steer - zero.current.steer), 2.5, 28) - steer) * k;
      pitch += (shapeAxis(wrapDeg(t.pitch - zero.current.pitch), 3, 24) - pitch) * k;
      engine.setGyro({ steer, pitch });
    };
    const rezero = (): void => { zero.current = null; };
    window.addEventListener('deviceorientation', onEvent); screen.orientation?.addEventListener('change', rezero);
    const timer = window.setTimeout(() => { if (!seen) { release(); setActive(false); setError('No motion sensor data'); } }, 2000);
    stopRef.current = () => { window.clearTimeout(timer); window.removeEventListener('deviceorientation', onEvent); screen.orientation?.removeEventListener('change', rezero); engine.setGyro(null); };
  }, [engine, release]);
  useEffect(() => release, [release]);
  return { supported, active, denied, error, enable, disable, calibrate };
}
