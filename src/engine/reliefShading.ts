/**
 * Pure cartographic relief-shading metadata and math inspired by Eduard Imhof,
 * Swiss Federal Topography (Swisstopo), and Tom Patterson's Shaded Relief Archive.
 * Zero Three.js / DOM imports so it stays directly testable via node:test.
 */
import type { ShadingStyle } from '../types/earth';

export interface ShadingStyleMeta {
  readonly id: ShadingStyle;
  readonly index: number;
  readonly label: string;
  readonly shortLabel: string;
  readonly hint: string;
}

export const SHADING_STYLES_META: readonly ShadingStyleMeta[] = [
  {
    id: 'swissImhof',
    index: 0,
    label: 'Swiss Imhof',
    shortLabel: 'Swiss Imhof',
    hint: 'Warm sunlit ivory ridges, cool indigo shadows, aerial perspective & subtle biomes',
  },
  {
    id: 'eduardWarm',
    index: 1,
    label: 'Eduard Warm',
    shortLabel: 'Eduard',
    hint: 'Archival sepia & vellum hand-tinted relief plate with engraved ink hachures',
  },
  {
    id: 'pattersonAtlas',
    index: 2,
    label: 'Patterson Atlas',
    shortLabel: 'Patterson',
    hint: 'Cross-blended hypsometric physical map with dramatic seabed relief',
  },
  {
    id: 'satellite',
    index: 3,
    label: 'Natural 3D',
    shortLabel: 'Natural 3D',
    hint: 'Enhanced satellite imagery lit by multi-directional Imhof hillshading',
  },
] as const;

export function shadingStyleIndex(style: ShadingStyle): number {
  const hit = SHADING_STYLES_META.find((m) => m.id === style);
  return hit ? hit.index : 0;
}

export function shadingStyleMeta(style: ShadingStyle): ShadingStyleMeta {
  return SHADING_STYLES_META.find((m) => m.id === style) ?? SHADING_STYLES_META[0]!;
}

/** Normalized multi-directional Imhof oblique hillshade light rig in ENU tangent space. */
export interface DirectionalLightSpec {
  readonly id: 'nwKey' | 'wswRake' | 'nneFill' | 'zenith';
  readonly azimuthDeg: number;
  readonly elevationDeg: number;
  readonly weight: number;
}

export const IMHOF_LIGHT_RIG: readonly DirectionalLightSpec[] = [
  { id: 'nwKey', azimuthDeg: 315, elevationDeg: 36, weight: 0.56 },
  { id: 'wswRake', azimuthDeg: 255, elevationDeg: 22, weight: 0.22 },
  { id: 'nneFill', azimuthDeg: 15, elevationDeg: 52, weight: 0.14 },
  { id: 'zenith', azimuthDeg: 0, elevationDeg: 82, weight: 0.08 },
] as const;

/** Convert azimuth (clockwise from North) + elevation (deg) to unit ENU vector (east, north, up). */
export function lightSpecToEnu(spec: DirectionalLightSpec): readonly [number, number, number] {
  const az = (spec.azimuthDeg * Math.PI) / 180;
  const el = (spec.elevationDeg * Math.PI) / 180;
  const ce = Math.cos(el);
  return [Math.sin(az) * ce, Math.cos(az) * ce, Math.sin(el)];
}

/** Aerial perspective clarity factor: 0 in deep basins/lowlands, 1 on high alpine peaks. */
export function imhofAerialClarity(elevM: number, drainWater: boolean): number {
  const minM = drainWater ? -8500 : -400;
  const maxM = 6200;
  const t = (elevM - minM) / (maxM - minM);
  return Math.max(0, Math.min(1, t));
}

/** Dual major/minor contour intervals in metres for land and drained seabed. */
export function contourIntervalsM(drainWater: boolean): {
  landMinorM: number;
  landMajorM: number;
  seaMinorM: number;
  seaMajorM: number;
} {
  return {
    landMinorM: 500,
    landMajorM: 2000,
    seaMinorM: drainWater ? 1000 : 1000,
    seaMajorM: drainWater ? 2500 : 2500,
  };
}
