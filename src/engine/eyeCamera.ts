import { Vector3 } from 'three';
import { EYE_ALTITUDES, type LatLon } from '../types/earth';
import { DEG, DISK_R, GLOBE_R, RAD, clamp, projectTo, reliefUnits, tangentAt, wrapLon } from './projection';

export const FAR_EYE_M = 1e8;

export interface ZoomTierInfo {
  index: number;
  tier: number;
  total: number;
  id: (typeof EYE_ALTITUDES)[number]['id'];
  label: string;
  meters: number;
  exact: boolean;
  category: 'surface' | 'sky' | 'space';
}

/** Observer height above the relief in world units. Low heights share the 32x exaggeration; above 420 km expands into orbital space. */
export function eyeUnits(m: number): number {
  if (m <= 35000) return 0.012 + reliefUnits(m);
  const stratU = 0.012 + reliefUnits(35000);
  if (m <= 420000) return stratU + Math.log10(m / 35000) * 2.4;
  const issU = stratU + Math.log10(420000 / 35000) * 2.4;
  return issU + Math.log10(m / 420000) * 24;
}

export function getZoomTier(meters: number): ZoomTierInfo {
  const total = EYE_ALTITUDES.length;
  let bestIdx = 0;
  let bestScore = Infinity;
  const mSafe = Math.max(1, meters);
  for (let i = 0; i < total; i++) {
    const a = EYE_ALTITUDES[i]!;
    if (Math.abs(a.meters - meters) < 1) {
      return {
        index: i,
        tier: i + 1,
        total,
        id: a.id,
        label: a.label,
        meters: a.meters,
        exact: true,
        category: i <= 1 ? 'surface' : i <= 4 ? 'sky' : 'space',
      };
    }
    const targetLog = Math.log10(Math.max(1, a.meters));
    const score = meters <= 0 && a.meters === 0 ? 0 : Math.abs(Math.log10(mSafe) - targetLog);
    if (score < bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  const nearest = EYE_ALTITUDES[bestIdx]!;
  return {
    index: bestIdx,
    tier: bestIdx + 1,
    total,
    id: nearest.id,
    label: nearest.label,
    meters,
    exact: false,
    category: bestIdx <= 1 ? 'surface' : bestIdx <= 4 ? 'sky' : 'space',
  };
}

export function stepZoomPreset(meters: number, delta: -1 | 1): number {
  const total = EYE_ALTITUDES.length;
  if (delta > 0) {
    for (let i = 0; i < total; i++) {
      if (EYE_ALTITUDES[i]!.meters > meters + 1) return EYE_ALTITUDES[i]!.meters;
    }
    return EYE_ALTITUDES[total - 1]!.meters;
  }
  for (let i = total - 1; i >= 0; i--) {
    if (EYE_ALTITUDES[i]!.meters < meters - 1) return EYE_ALTITUDES[i]!.meters;
  }
  return EYE_ALTITUDES[0]!.meters;
}

export interface EyeZoomState {
  eyeAltitudeM: number;
  eyeAnchorAltM: number;
  eyeFov: number;
  farZoom: number;
  eyePitch: number;
}

export function defaultPitchForAltitude(meters: number): number | null {
  if (meters >= FAR_EYE_M) return 0;
  if (meters > 200000) return -30;
  if (meters > 20000) return -14;
  if (meters > 5000) return -8;
  return null;
}

export function applyEyeZoomStep(state: EyeZoomState, factor: number): EyeZoomState {
  if (!Number.isFinite(factor) || factor <= 0) return state;
  if (state.eyeAltitudeM >= FAR_EYE_M) {
    const farZoom = clamp(state.farZoom / factor, 0.14, 24);
    if (state.eyeAltitudeM >= FAR_EYE_M && farZoom <= 0.14 && factor > 1.05) {
      // Allow zooming back into LEO from Moon when scrolling way in
      return { ...state, farZoom };
    }
    return { ...state, farZoom };
  }

  // Zooming OUT
  if (factor < 1) {
    if (state.eyeFov < 95.5) {
      return { ...state, eyeFov: clamp(state.eyeFov / factor, 5, 96) };
    }
    const base = Math.max(25, state.eyeAltitudeM);
    const nextAlt = base * (1 / factor) ** 2.4;
    if (nextAlt >= 8.5e7) {
      return {
        eyeAltitudeM: 384400000,
        eyeAnchorAltM: 384400000,
        eyeFov: 75,
        farZoom: 1.8,
        eyePitch: 0,
      };
    }
    const u = eyeUnits(nextAlt);
    const dipDeg = Math.acos(clamp(GLOBE_R / (GLOBE_R + u), 0, 1)) * DEG;
    const targetPitch = nextAlt > 120000 ? clamp(-dipDeg * 0.85, -80, -14) : state.eyePitch;
    const nextPitch = nextAlt > 120000 ? state.eyePitch + (targetPitch - state.eyePitch) * 0.35 : state.eyePitch;
    return { ...state, eyeAltitudeM: nextAlt, eyeFov: 96, eyePitch: nextPitch };
  }

  // Zooming IN
  if (state.eyeAltitudeM > state.eyeAnchorAltM + 1) {
    const nextAlt = Math.max(state.eyeAnchorAltM, state.eyeAltitudeM / factor ** 2.4);
    return { ...state, eyeAltitudeM: nextAlt };
  }
  if (state.eyeFov > 75) {
    return { ...state, eyeFov: Math.max(75, state.eyeFov / factor) };
  }
  return { ...state, eyeFov: clamp(state.eyeFov / factor, 5, 96) };
}

export interface FarEyePoseInput {
  subBody: LatLon;
  morph: number;
  sunView: boolean;
  orbitYawDeg: number;
  orbitPitchDeg: number;
  farZoom: number;
  aspect: number;
}

const _n = new Vector3();
const _e = new Vector3();

export function computeFarEyePose(
  input: FarEyePoseInput,
  outPos: Vector3,
  outUp: Vector3,
): { fov: number; near: number; far: number; distance: number } {
  const D = input.sunView ? 3200 : 1920;
  const r = input.morph > 0.5 ? GLOBE_R : DISK_R;
  const baseFov = (2 * Math.atan((r * 1.25) / D) * DEG) / Math.min(1, Math.max(0.3, input.aspect));
  const fov = clamp(baseFov * input.farZoom, 0.25, 68);

  const hasOrbit = Math.abs(input.orbitYawDeg) > 1e-3 || Math.abs(input.orbitPitchDeg) > 1e-3;
  if (!hasOrbit) {
    projectTo(input.subBody.lat, input.subBody.lon, D, input.morph, outPos);
    tangentAt(input.subBody.lat, input.subBody.lon, input.morph, outUp, _e);
  } else if (input.morph >= 0.5) {
    const camLat = clamp(input.subBody.lat + input.orbitPitchDeg, -85, 85);
    const camLon = wrapLon(input.subBody.lon + input.orbitYawDeg);
    projectTo(camLat, camLon, D, input.morph, outPos);
    tangentAt(camLat, camLon, input.morph, outUp, _e);
  } else {
    // Plane mode: allow tilting smoothly from top-down (88 deg) down to edge-on (0 deg) and underside (-82 deg)
    const az = (input.subBody.lon + input.orbitYawDeg) * RAD;
    const elev = clamp(88 + input.orbitPitchDeg, -82, 89.5) * RAD;
    const ce = Math.cos(elev);
    const se = Math.sin(elev);
    outPos.set(D * ce * Math.sin(az), D * se, D * ce * Math.cos(az));
    // North/up tangent perpendicular to radial direction so zero gimbal flip across horizon
    _n.set(-se * Math.sin(az), ce, -se * Math.cos(az)).normalize();
    outUp.copy(_n);
  }

  return {
    fov,
    near: Math.max(10, D - 700),
    far: D + 2400,
    distance: D,
  };
}
