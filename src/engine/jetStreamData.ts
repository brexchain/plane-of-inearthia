/**
 * Pure Jet Stream & Atmospheric Wind Corridor Physics.
 * Models the primary global upper-troposphere jet streams (Polar Jets, Subtropical Jets,
 * and Tropical Trade Easterlies) and computes true Minimum-Time-Track wind-optimized
 * airline routing (e.g. Santiago ↔ Auckland / Sydney, North Atlantic Tracks, North Pacific)
 * to demonstrate why curving into tailwind jet cores or detouring around brutal headwind cores
 * achieves faster block times and lower fuel burn even over longer ground tracks.
 */
import type { LatLon } from '../types/earth.ts';
import { RAD, bearingDeg, clamp, flatChordKm, greatCircleKm } from './projection.ts';

export interface JetBeltSpec {
  id: string;
  name: string;
  shortName: string;
  coreLat: number;
  halfWidthDeg: number;
  /** Direction the wind blows TOWARD (degrees: 90 = W→E westerly, 270 = E→W easterly). */
  windDirDeg: number;
  peakKmh: number;
  avgKmh: number;
  altM: number;
  waveAmpDeg: number;
  waveCycles: number;
  wavePhaseDeg: number;
  /** RGB 0..1 */
  color: [number, number, number];
  hex: string;
  description: string;
}

export const JET_BELTS: readonly JetBeltSpec[] = [
  {
    id: 'np-jet',
    name: 'North Polar Jet Stream',
    shortName: 'N. Polar Jet',
    coreLat: 47.0,
    halfWidthDeg: 4.5,
    windDirDeg: 90,
    peakKmh: 305,
    avgKmh: 265,
    altM: 10600,
    waveAmpDeg: 4.0,
    waveCycles: 4,
    wavePhaseDeg: 18,
    color: [0.98, 0.36, 0.45],
    hex: '#fb7185',
    description: 'Fast West→East ribbon (190–305 km/h at FL340–FL390). Eastbound transatlantic and North Pacific jets ride its core; westbound tracks swing north or south to avoid headwinds.',
  },
  {
    id: 'nst-jet',
    name: 'North Subtropical Jet',
    shortName: 'N. Subtropical Jet',
    coreLat: 28.5,
    halfWidthDeg: 4.5,
    windDirDeg: 90,
    peakKmh: 220,
    avgKmh: 175,
    altM: 11900,
    waveAmpDeg: 2.8,
    waveCycles: 3,
    wavePhaseDeg: -30,
    color: [0.98, 0.65, 0.2],
    hex: '#f59e0b',
    description: 'High-altitude (FL380–FL430) West→East subtropical jet across North Africa, the Middle East, Northern India, and East Asia.',
  },
  {
    id: 'trades',
    name: 'Tropical Trade Easterlies',
    shortName: 'Trade Easterlies',
    coreLat: 0,
    halfWidthDeg: 12.0,
    windDirDeg: 270,
    peakKmh: 110,
    avgKmh: 85,
    altM: 9200,
    waveAmpDeg: 2.0,
    waveCycles: 2,
    wavePhaseDeg: 0,
    color: [0.22, 0.78, 0.98],
    hex: '#38bdf8',
    description: 'Steady East→West equatorial flow (60–110 km/h), giving tailwinds to westbound tropical and subtropical crossings.',
  },
  {
    id: 'sst-jet',
    name: 'South Subtropical Jet',
    shortName: 'S. Subtropical Jet',
    coreLat: -28.5,
    halfWidthDeg: 4.5,
    windDirDeg: 90,
    peakKmh: 220,
    avgKmh: 175,
    altM: 11800,
    waveAmpDeg: 2.6,
    waveCycles: 3,
    wavePhaseDeg: 40,
    color: [0.98, 0.65, 0.2],
    hex: '#f59e0b',
    description: 'Southern hemisphere West→East subtropical ribbon across Chile, Australia, and South Africa.',
  },
  {
    id: 'sp-jet',
    name: 'Southern Polar Jet (Roaring Forties & Fifties)',
    shortName: 'S. Polar Jet',
    coreLat: -48.0,
    halfWidthDeg: 4.5,
    windDirDeg: 90,
    peakKmh: 335,
    avgKmh: 285,
    altM: 10800,
    waveAmpDeg: 3.0,
    waveCycles: 4,
    wavePhaseDeg: -15,
    color: [0.96, 0.28, 0.56],
    hex: '#f43f5e',
    description: 'Uninterrupted circumpolar West→East jet stream (210–335 km/h) over the Southern Ocean. Eastbound Auckland/Sydney → Santiago flights curve directly into its core for +230 km/h tailwinds; westbound flights arc away to dodge headwinds.',
  },
];

export interface JetWindSample {
  windSpeedKmh: number;
  windDirDeg: number;
  /** Positive = tailwind assisting aircraft heading, negative = headwind. */
  tailwindKmh: number;
  beltId: string;
  beltName: string;
  beltShort: string;
  dirLabel: string;
  hex: string;
}

/** Local core latitude of a jet belt including Rossby wave meandering by longitude. */
export function jetBeltLatAt(belt: JetBeltSpec, lon: number): number {
  const wave = Math.sin((lon + belt.wavePhaseDeg) * belt.waveCycles * RAD) * belt.waveAmpDeg;
  return clamp(belt.coreLat + wave, -78, 78);
}

/** Smooth wind vector and speed (km/h) at any point on Earth at cruise altitude. */
export function jetWindAt(lat: number, lon: number, headingDeg = 90): JetWindSample {
  let vx = 0; // Eastward (+ = blowing East, - = blowing West)
  let vy = 0; // Mild meridional Rossby tilt
  let bestBelt = JET_BELTS[2]!;
  let bestScore = -1;

  for (let i = 0; i < JET_BELTS.length; i++) {
    const b = JET_BELTS[i]!;
    const center = jetBeltLatAt(b, lon);
    const dLat = lat - center;
    const g = Math.exp(-(dLat * dLat) / (2 * b.halfWidthDeg * b.halfWidthDeg));
    const lonMod = 1 + 0.14 * Math.cos((lon * 2 + b.wavePhaseDeg) * RAD);
    const spd = b.avgKmh * g * lonMod;
    const wRad = b.windDirDeg * RAD;
    const slope = Math.cos((lon + b.wavePhaseDeg) * b.waveCycles * RAD) * (b.waveAmpDeg * 0.14);
    vx += Math.sin(wRad) * spd;
    vy += slope * (spd * 0.25);
    if (spd > bestScore) {
      bestScore = spd;
      bestBelt = b;
    }
  }

  const windSpeedKmh = Math.round(Math.hypot(vx, vy));
  const windDirDeg = ((Math.atan2(vx, vy) * (180 / Math.PI)) % 360 + 360) % 360;
  const hRad = headingDeg * RAD;
  const hx = Math.sin(hRad);
  const hy = Math.cos(hRad);
  const tailwindKmh = Math.round(vx * hx + vy * hy);

  const dirLabel = windDirDeg >= 45 && windDirDeg <= 135 ? 'W → E' : windDirDeg >= 225 && windDirDeg <= 315 ? 'E → W' : `${Math.round(windDirDeg)}°`;
  return {
    windSpeedKmh,
    windDirDeg,
    tailwindKmh,
    beltId: bestBelt.id,
    beltName: bestBelt.name,
    beltShort: bestBelt.shortName,
    dirLabel,
    hex: windSpeedKmh >= 185 ? '#f43f5e' : windSpeedKmh >= 115 ? '#f59e0b' : '#38bdf8',
  };
}

export interface FlightJetBoost {
  inBelt: boolean;
  beltId: string;
  beltName: string;
  beltShort: string;
  windSpeedKmh: number;
  tailwindKmh: number;
  boostKmh: number;
  airspeedKmh: number;
  groundSpeedKmh: number;
  altitudeM: number;
  altitudeFactor: number;
  mode: 'tailwind_boost' | 'headwind_drag' | 'crosswind' | 'neutral';
  fuelSavedPct: number;
  timeSavedMinEstimate: number;
  reason: string;
  hex: string;
}

/**
 * Calculates in-flight aerodynamic wind coupling, true ground speed boost,
 * and airline route economy metrics (fuel savings & block time reduction).
 */
export function computeFlightJetBoost(
  lat: number,
  lon: number,
  headingDeg: number,
  airspeedKmh: number,
  altitudeM: number,
): FlightJetBoost {
  const wind = jetWindAt(lat, lon, headingDeg);
  const targetAlt = wind.beltId === 'trades' ? 9200 : 10800;
  // Upper troposphere jet layer (FL250–FL430) with soft taper
  const altDiff = Math.abs(altitudeM - targetAlt);
  const rawAltFactor = clamp(1 - (altDiff - 2200) / 4800, 0, 1);
  // Ground sheltering below 2,500m
  const effectiveAltFactor = altitudeM < 2500 ? (altitudeM / 2500) * 0.25 : rawAltFactor;

  const rawTailwind = wind.tailwindKmh;
  const inCore = wind.windSpeedKmh >= 95 && effectiveAltFactor >= 0.22;
  const boostKmh = Math.round(rawTailwind * effectiveAltFactor);
  const groundSpeedKmh = Math.max(120, Math.round(airspeedKmh + boostKmh));

  let mode: FlightJetBoost['mode'] = 'neutral';
  let fuelSavedPct = 0;
  let timeSavedMinEstimate = 0;
  let reason = '';

  if (inCore && boostKmh >= 24) {
    mode = 'tailwind_boost';
    fuelSavedPct = Math.min(32, Math.max(4, Math.round((boostKmh / groundSpeedKmh) * 100)));
    timeSavedMinEstimate = Math.max(12, Math.round((boostKmh / Math.max(200, groundSpeedKmh)) * 180));
    reason = `Airlines ride the ${wind.beltShort} eastbound for +${boostKmh} km/h free tailwind thrust, cutting ~${fuelSavedPct}% fuel burn and arriving up to ${timeSavedMinEstimate} min early.`;
  } else if (inCore && boostKmh <= -24) {
    mode = 'headwind_drag';
    const penaltyPct = Math.min(45, Math.max(5, Math.round((Math.abs(boostKmh) / Math.max(100, airspeedKmh)) * 100)));
    timeSavedMinEstimate = Math.max(15, Math.round((Math.abs(boostKmh) / Math.max(200, airspeedKmh)) * 180));
    reason = `Airlines detour around this ${wind.beltShort} corridor: fighting ${Math.abs(boostKmh)} km/h headwinds adds ~${penaltyPct}% fuel burn and delays flights by ~${timeSavedMinEstimate} min.`;
  } else if (inCore && Math.abs(rawTailwind) < 24 && wind.windSpeedKmh >= 95) {
    mode = 'crosswind';
    reason = `Crosswind corridor (${wind.windSpeedKmh} km/h): aircraft crab into the wind along the boundary of the ${wind.beltShort}.`;
  } else {
    mode = 'neutral';
    reason = 'Calm winds outside upper-troposphere jet stream cores.';
  }

  return {
    inBelt: inCore && (mode === 'tailwind_boost' || mode === 'headwind_drag'),
    beltId: wind.beltId,
    beltName: wind.beltName,
    beltShort: wind.beltShort,
    windSpeedKmh: wind.windSpeedKmh,
    tailwindKmh: rawTailwind,
    boostKmh,
    airspeedKmh: Math.round(airspeedKmh),
    groundSpeedKmh,
    altitudeM: Math.round(altitudeM),
    altitudeFactor: Number(effectiveAltFactor.toFixed(2)),
    mode,
    fuelSavedPct,
    timeSavedMinEstimate,
    reason,
    hex: mode === 'tailwind_boost' ? '#34d399' : mode === 'headwind_drag' ? '#f43f5e' : wind.hex,
  };
}

/** Exact spherical SLERP interpolation helper used for tracks. */
function slerpPoint(a: LatLon, b: LatLon, t: number): LatLon {
  const u = clamp(t, 0, 1);
  if (u <= 0) return { lat: a.lat, lon: a.lon };
  if (u >= 1) return { lat: b.lat, lon: b.lon };
  const ax = Math.cos(a.lat * RAD) * Math.sin(a.lon * RAD);
  const ay = Math.sin(a.lat * RAD);
  const az = Math.cos(a.lat * RAD) * Math.cos(a.lon * RAD);
  const bx = Math.cos(b.lat * RAD) * Math.sin(b.lon * RAD);
  const by = Math.sin(b.lat * RAD);
  const bz = Math.cos(b.lat * RAD) * Math.cos(b.lon * RAD);
  const omega = Math.acos(clamp(ax * bx + ay * by + az * bz, -1, 1));
  let x: number; let y: number; let z: number;
  if (omega < 1e-6) {
    x = ax + (bx - ax) * u;
    y = ay + (by - ay) * u;
    z = az + (bz - az) * u;
  } else {
    const s = Math.sin(omega);
    const wa = Math.sin((1 - u) * omega) / s;
    const wb = Math.sin(u * omega) / s;
    x = wa * ax + wb * bx;
    y = wa * ay + wb * by;
    z = wa * az + wb * bz;
  }
  const len = Math.hypot(x, y, z) || 1;
  return {
    lat: Math.asin(clamp(y / len, -1, 1)) * (180 / Math.PI),
    lon: Math.atan2(x, z) * (180 / Math.PI),
  };
}

function sampleArcWithBend(a: LatLon, b: LatLon, t: number, bendDeg: number): LatLon {
  const u = clamp(t, 0, 1);
  const base = slerpPoint(a, b, u);
  if (Math.abs(bendDeg) < 0.05) return base;
  const arch = Math.sin(Math.PI * u);
  return {
    lat: clamp(base.lat + bendDeg * arch, -84, 84),
    lon: base.lon,
  };
}

function evalBendHours(from: LatLon, to: LatLon, bendDeg: number, tasKmh: number, steps = 24): number {
  let hours = 0;
  let prev = sampleArcWithBend(from, to, 0, bendDeg);
  for (let i = 1; i <= steps; i++) {
    const p = sampleArcWithBend(from, to, i / steps, bendDeg);
    const segKm = greatCircleKm(prev, p);
    const hdg = bearingDeg(prev, p);
    const w = jetWindAt((prev.lat + p.lat) * 0.5, p.lon, hdg);
    const gs = clamp(tasKmh + w.tailwindKmh, 460, 1280);
    hours += segKm / gs;
    prev = p;
  }
  return hours;
}

const bendCache = new Map<string, number>();

/**
 * Compute optimal mid-route latitude shift (degrees, signed) via Minimum-Time-Track
 * search over candidate atmospheric arcs, picking the path that genuinely minimizes
 * total block time against the global jet stream field.
 */
export function computeJetLatBendDeg(a: LatLon, b: LatLon, tasKmh = 890): number {
  const distKm = greatCircleKm(a, b);
  if (distKm < 1600) return 0;
  const key = `${a.lat.toFixed(2)},${a.lon.toFixed(2)}>${b.lat.toFixed(2)},${b.lon.toFixed(2)}:${Math.round(tasKmh)}`;
  const cached = bendCache.get(key);
  if (cached !== undefined) return cached;

  const directH = evalBendHours(a, b, 0, tasKmh, 24);
  let bestBend = 0;
  let bestH = directH;
  for (let deg = -28; deg <= 28; deg += 2) {
    if (deg === 0) continue;
    const h = evalBendHours(a, b, deg, tasKmh, 24);
    if (h < bestH) {
      bestH = h;
      bestBend = deg;
    }
  }
  // Only adopt a curved jet detour if it saves at least 5 minutes over the direct great circle
  const result = (directH - bestH) * 60 >= 5 ? bestBend : 0;
  if (bendCache.size > 600) bendCache.clear();
  bendCache.set(key, result);
  return result;
}

/** Sample point at progress t ∈ [0,1] along the wind-optimized Jet Stream trajectory. */
export function sampleJetOptimizedPath(a: LatLon, b: LatLon, t: number): LatLon {
  const bendDeg = computeJetLatBendDeg(a, b);
  return sampleArcWithBend(a, b, t, bendDeg);
}

/** Build discrete polyline for the wind-optimized jet route. */
export function buildJetOptimizedTrack(a: LatLon, b: LatLon, segments = 72): LatLon[] {
  const bendDeg = computeJetLatBendDeg(a, b);
  const pts: LatLon[] = [];
  for (let i = 0; i <= segments; i++) pts.push(sampleArcWithBend(a, b, i / segments, bendDeg));
  return pts;
}

export interface JetRouteComparison {
  directKm: number;
  jetRouteKm: number;
  flatChordKm: number;
  extraDistanceKm: number;
  directTimeMin: number;
  jetTimeMin: number;
  /** Positive minutes saved by taking the longer wind-optimized route vs flying straight. */
  timeSavedMin: number;
  directGroundSpeedKmh: number;
  jetGroundSpeedKmh: number;
  avgDirectWindKmh: number;
  avgJetWindKmh: number;
  fuelSavedPct: number;
  bendDeg: number;
  directionMode: 'eastbound-tailwind' | 'westbound-headwind-avoidance' | 'balanced';
  strategyLabel: string;
  explanation: string;
  dominantBelt: string;
}

/**
 * Evaluate and compare Direct Great Circle vs Wind-Optimized Jet Stream route for any city pair.
 * Demonstrates mathematically why flying a longer curved path across Earth's jet streams
 * yields higher ground speed, shorter flight time, and lower fuel burn.
 */
export function compareJetRoute(from: LatLon, to: LatLon, tasKmh = 890): JetRouteComparison {
  const steps = 48;
  const directKm = greatCircleKm(from, to);
  const chordKm = flatChordKm(from, to);
  const bendDeg = computeJetLatBendDeg(from, to, tasKmh);

  let directHours = 0;
  let directWindSum = 0;
  let directPrev = slerpPoint(from, to, 0);

  let jetRouteKm = 0;
  let jetHours = 0;
  let jetWindSum = 0;
  let jetPrev = sampleArcWithBend(from, to, 0, bendDeg);
  const beltCounts = new Map<string, number>();

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const dp = slerpPoint(from, to, t);
    const dSegKm = greatCircleKm(directPrev, dp);
    const dHdg = bearingDeg(directPrev, dp);
    const dw = jetWindAt((directPrev.lat + dp.lat) * 0.5, dp.lon, dHdg);
    const dGs = clamp(tasKmh + dw.tailwindKmh, 460, 1280);
    directHours += dSegKm / dGs;
    directWindSum += dw.tailwindKmh;
    directPrev = dp;

    const jp = sampleArcWithBend(from, to, t, bendDeg);
    const jSegKm = greatCircleKm(jetPrev, jp);
    const jHdg = bearingDeg(jetPrev, jp);
    const jw = jetWindAt((jetPrev.lat + jp.lat) * 0.5, jp.lon, jHdg);
    const jGs = clamp(tasKmh + jw.tailwindKmh, 460, 1280);
    jetRouteKm += jSegKm;
    jetHours += jSegKm / jGs;
    jetWindSum += jw.tailwindKmh;
    beltCounts.set(jw.beltName, (beltCounts.get(jw.beltName) ?? 0) + 1);
    jetPrev = jp;
  }

  let dominantBelt = 'Global Jet Flow';
  let topC = 0;
  for (const [k, c] of beltCounts) {
    if (c > topC) { topC = c; dominantBelt = k; }
  }

  const overheadMin = 28; // taxi/climb/descent allowance
  const directTimeMin = Math.round(directHours * 60) + overheadMin;
  const jetTimeMin = Math.round(jetHours * 60) + overheadMin;
  const timeSavedMin = Math.max(0, directTimeMin - jetTimeMin);
  const extraDistanceKm = Math.round(jetRouteKm - directKm);
  const directGroundSpeedKmh = Math.round(directKm / Math.max(0.1, directHours));
  const jetGroundSpeedKmh = Math.round(jetRouteKm / Math.max(0.1, jetHours));
  const avgDirectWindKmh = Math.round(directWindSum / steps);
  const avgJetWindKmh = Math.round(jetWindSum / steps);
  const fuelSavedPct = timeSavedMin > 0 ? Number(((timeSavedMin / Math.max(1, directTimeMin)) * 100 * 1.12).toFixed(1)) : 0;

  const southHem = (from.lat + to.lat) * 0.5 < 0;
  const gainedTailwind = avgJetWindKmh >= 40 && avgJetWindKmh > avgDirectWindKmh;
  const directionMode: JetRouteComparison['directionMode'] =
    Math.abs(bendDeg) < 1.5
      ? 'balanced'
      : gainedTailwind
        ? 'eastbound-tailwind'
        : 'westbound-headwind-avoidance';

  const archWord = bendDeg >= 0 ? 'northward' : 'southward';
  let strategyLabel = 'Direct Great-Circle Track';
  let explanation = 'Low cross-wind shear along this corridor makes the pure spherical great circle optimal.';
  if (directionMode === 'eastbound-tailwind') {
    strategyLabel = southHem ? 'Southern Polar Jet Tailwind Ride (W → E)' : 'Polar Jet Tailwind Ride (W → E)';
    explanation = `Curving ${Math.abs(bendDeg).toFixed(0)}° ${archWord} into the fast W→E jet core adds ~${Math.max(0, extraDistanceKm)} km distance, yet boosts ground speed to ${jetGroundSpeedKmh} km/h (+${avgJetWindKmh} km/h tailwind), arriving ~${timeSavedMin} min faster and burning ~${fuelSavedPct}% less fuel.`;
  } else if (directionMode === 'westbound-headwind-avoidance') {
    strategyLabel = southHem ? 'Detour Around Furious Fifties Headwind Core' : 'Jet-Core Headwind Avoidance Track';
    explanation = `Flying straight through the W→E jet core faces ${avgDirectWindKmh} km/h headwinds. Arcing ${Math.abs(bendDeg).toFixed(0)}° ${archWord} adds ~${Math.max(0, extraDistanceKm)} km distance, cutting headwind drag to save ~${timeSavedMin} min and ~${fuelSavedPct}% fuel.`;
  }

  return {
    directKm: Math.round(directKm),
    jetRouteKm: Math.round(jetRouteKm),
    flatChordKm: Math.round(chordKm),
    extraDistanceKm,
    directTimeMin,
    jetTimeMin,
    timeSavedMin,
    directGroundSpeedKmh,
    jetGroundSpeedKmh,
    avgDirectWindKmh,
    avgJetWindKmh,
    fuelSavedPct,
    bendDeg: Number(bendDeg.toFixed(1)),
    directionMode,
    strategyLabel,
    explanation,
    dominantBelt,
  };
}

/** Generate smooth global flow stream-curves for rendering animated 3D jet stream ribbons. */
export function buildJetBeltRibbons(belt: JetBeltSpec, segs = 120): LatLon[][] {
  const offsets = [-belt.halfWidthDeg * 0.34, belt.halfWidthDeg * 0.34];
  return offsets.map((latOff, streamIdx) => {
    const pts: LatLon[] = [];
    const reverse = belt.windDirDeg > 180; // E→W for trades
    for (let i = 0; i <= segs; i++) {
      const frac = i / segs;
      const lon = reverse ? 180 - frac * 360 : -180 + frac * 360;
      const lat = clamp(jetBeltLatAt(belt, lon) + latOff + Math.sin((lon + streamIdx * 45) * 3 * RAD) * 1.1, -82, 82);
      pts.push({ lat, lon });
    }
    return pts;
  });
}
