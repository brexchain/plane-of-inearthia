/**
 * Pure vehicle-speed & altitude Level-of-Detail (LOD) rules plus drained-topography helpers.
 * Slower vehicles (helicopter, bus, chariot, buggy, cessna, boat, submarine) get dense 3D meshes,
 * lots of city labels, mountain peak elevations, and minor landmarks.
 * Faster vehicles (airliner, fighter, jet, pulse, shuttle, ISS) trade clutter for a cleaner,
 * wider geographic overview.
 */
import type { AppMode, MeshDensity, VehicleLodSnapshot, VehicleLodTier } from '../types/earth.ts';
import { clamp } from './projection.ts';

export type ReliefDetailPref = 'auto' | 'high' | 'ultra';

export interface VehicleLodInput {
  mode: AppMode;
  /** AircraftId or RaceVehicle id when inside Free Flight or a Race. */
  vehicleId?: string | null;
  speedKmh?: number;
  altitudeM?: number;
  cameraDistance?: number;
  reliefDetail?: ReliefDetailPref;
}

/** Speed-tier classification for every Free Flight and Race vehicle in the app. */
const VEHICLE_BASE_TIER: Readonly<Record<string, VehicleLodTier>> = {
  // Very slow ground / hover / local exploration -> Ultra detail
  bus: 'ultra',
  chariot: 'ultra',
  buggy: 'ultra',
  snowcat: 'ultra',
  helicopter: 'ultra',
  boat: 'ultra',
  yacht: 'ultra',
  submarine: 'ultra',
  // Light prop / low-speed aircraft -> High detail
  cessna: 'high',
  // Long-haul commercial aviation -> Balanced medium detail
  airliner: 'medium',
  // Fast supersonic / hypersonic -> Clean wide overview
  fighter: 'overview',
  jet: 'overview',
  sunship: 'overview',
  pulse: 'overview',
  // Space / orbital -> Global overview
  shuttle: 'orbital',
  iss: 'orbital',
};

const TIER_ORDER: readonly VehicleLodTier[] = ['ultra', 'high', 'medium', 'overview', 'orbital'];

const TIER_SPECS: Readonly<Record<VehicleLodTier, VehicleLodSnapshot>> = {
  ultra: {
    tier: 'ultra',
    label: 'Ultra · Slow vehicle',
    meshDensity: 'ultra',
    maxCities: 52,
    maxPeaks: 28,
    showMinorFeatures: true,
    labelRadiusKm: 2600,
    maxLabels: 44,
    cameraPullbackFactor: 0.9,
    reliefDetailBoost: 1.35,
  },
  high: {
    tier: 'high',
    label: 'High · Low & slow',
    meshDensity: 'ultra',
    maxCities: 34,
    maxPeaks: 22,
    showMinorFeatures: true,
    labelRadiusKm: 3600,
    maxLabels: 30,
    cameraPullbackFactor: 1.0,
    reliefDetailBoost: 1.2,
  },
  medium: {
    tier: 'medium',
    label: 'Balanced · Cruise',
    meshDensity: 'fine',
    maxCities: 18,
    maxPeaks: 12,
    showMinorFeatures: true,
    labelRadiusKm: 5200,
    maxLabels: 18,
    cameraPullbackFactor: 1.15,
    reliefDetailBoost: 1.0,
  },
  overview: {
    tier: 'overview',
    label: 'Overview · Fast jet',
    meshDensity: 'fine',
    maxCities: 10,
    maxPeaks: 6,
    showMinorFeatures: false,
    labelRadiusKm: 7500,
    maxLabels: 11,
    cameraPullbackFactor: 1.32,
    reliefDetailBoost: 0.85,
  },
  orbital: {
    tier: 'orbital',
    label: 'Orbital · Global view',
    meshDensity: 'standard',
    maxCities: 6,
    maxPeaks: 3,
    showMinorFeatures: false,
    labelRadiusKm: 13000,
    maxLabels: 7,
    cameraPullbackFactor: 1.55,
    reliefDetailBoost: 0.65,
  },
};

function tierForSpeed(speedKmh: number): VehicleLodTier {
  if (speedKmh <= 260) return 'ultra';
  if (speedKmh <= 550) return 'high';
  if (speedKmh <= 1250) return 'medium';
  if (speedKmh <= 4500) return 'overview';
  return 'orbital';
}

function tierForExploreDistance(dist: number): VehicleLodTier {
  if (dist <= 22) return 'ultra';
  if (dist <= 48) return 'high';
  if (dist <= 95) return 'medium';
  if (dist <= 190) return 'overview';
  return 'orbital';
}

function applyMeshPref(base: MeshDensity, pref: ReliefDetailPref): MeshDensity {
  if (pref === 'ultra') return 'ultra';
  if (pref === 'high') return base === 'standard' ? 'fine' : base;
  return base;
}

/**
 * Compute active terrain mesh density, label richness, and camera framing.
 * In Free Flight & Races, both the vehicle class and its live speed/altitude drive the LOD:
 * speeding up or climbing high shifts smoothly toward a cleaner, wider overview.
 */
export function computeVehicleLod(input: VehicleLodInput): VehicleLodSnapshot {
  const pref = input.reliefDetail ?? 'auto';
  let tier: VehicleLodTier;

  if (input.mode === 'explore') {
    tier = tierForExploreDistance(input.cameraDistance ?? 120);
  } else {
    const base = (input.vehicleId && VEHICLE_BASE_TIER[input.vehicleId]) || 'medium';
    let idx = TIER_ORDER.indexOf(base);

    // Dynamically adjust tier with live speed when speed is known
    if (typeof input.speedKmh === 'number' && Number.isFinite(input.speedKmh) && input.speedKmh >= 0) {
      const speedIdx = TIER_ORDER.indexOf(tierForSpeed(input.speedKmh));
      // Blend toward speed tier so hovering a fighter stays detailed and boosting a cessna pulls back slightly
      idx = Math.round(clamp((idx * 0.55 + speedIdx * 0.45), 0, TIER_ORDER.length - 1));
    }

    // High altitude (above 25 km / 95 km) always favors a broader overview
    const altM = input.altitudeM ?? 0;
    if (altM > 95000) idx = Math.max(idx, 4);
    else if (altM > 25000) idx = Math.max(idx, 3);
    else if (altM > 14000) idx = Math.max(idx, 2);

    tier = TIER_ORDER[clamp(idx, 0, TIER_ORDER.length - 1)]!;
  }

  const spec = TIER_SPECS[tier];
  const meshDensity = applyMeshPref(spec.meshDensity, pref);
  return meshDensity === spec.meshDensity ? spec : { ...spec, meshDensity };
}

/**
 * Surface elevation in metres for ground clearance & physics.
 * When water is drained, oceans/seas/lakes expose the negative seabed so vehicles can descend into trenches.
 */
export const surfaceElevationForMode = (elevM: number, drainWater: boolean): number =>
  drainWater ? elevM : Math.max(0, elevM);

/** Seabed vertical displacement multiplier matching earthSurface.ts shader. */
export const seabedDisplacementFactor = (drainWater: boolean): number =>
  drainWater ? 0.92 : 0.55;

/**
 * Pure mirror of the GLSL inland-lake detection mask calibrated against public/textures/day.webp.
 * NASA Blue Marble encodes inland lakes (Superior, Michigan, Victoria, Tanganyika, Baikal, Great Bear, Titicaca)
 * as near-black ultra-low-albedo flat surfaces (sRGB <= ~19/255) or dark-blue flat surfaces.
 */
export function isLikelyLakeSrgb(
  r255: number,
  g255: number,
  b255: number,
  hillshade01 = 0.5,
): boolean {
  const r = r255 / 255;
  const g = g255 / 255;
  const b = b255 / 255;
  const mx = Math.max(r, g, b);
  const flat = Math.abs(hillshade01 - 0.5) < 0.085;
  if (!flat) return false;
  if (mx <= 0.068 && b >= r - 0.02) return true;
  if (mx <= 0.34 && b > r * 1.18 && b > g * 1.05) return true;
  return false;
}
