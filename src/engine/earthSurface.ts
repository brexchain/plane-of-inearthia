/**
 * High-density 3D Earth terrain mesh with GPU morphing (plane <-> globe), 3×3 Sobel heightfield
 * normals, multi-directional Eduard Imhof / Swisstopo oblique relief shading, warm-vs-cool
 * aerial perspective, cross-blended hypsometric tinting, hand-engraved Swiss rock-cliff
 * hachures, dual major/minor contours, full ocean/lake draining, and vehicle-driven triangle LOD.
 */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial, Vector3, type Texture } from 'three';
import { TERRAIN_MODES, type MeshDensity, type ShadingStyle, type SharedUniforms, type TerrainMode } from '../types/earth';
import { PROJECTION_GLSL, KM_PER_UNIT } from './projection';
import { DEFAULT_FLIGHT_EXAG } from './flightRadarData';
import { shadingStyleIndex } from './reliefShading';

const VERT = /* glsl */ `
attribute vec2 ll;
uniform float uMorph, uExag, uDrain;
uniform sampler2D uRelief, uDay;
varying vec2 vLL;
varying vec2 vUv2;
varying float vDist;
varying float vElevM;
varying float vSeaFlag;
${PROJECTION_GLSL}

float decodeH(vec3 t, float drain){
  float seaFactor = mix(0.55, 0.92, drain);
  return t.r * t.r * 8849.0 - t.g * t.g * 10935.0 * seaFactor;
}

void main(){
  vLL = ll;
  vUv2 = vec2((ll.y + 180.0) / 360.0, (ll.x + 90.0) / 180.0);
  vec3 t = texture2D(uRelief, vUv2).rgb;
  float land = t.r * t.r;
  float sea = t.g * t.g;
  float hM = land * 8849.0 - sea * 10935.0;
  float hDisp = decodeH(t, uDrain);

  // Gently smooth spiky 1-pixel DEM seamounts on the seabed at high exaggeration while keeping land peaks crisp
  if (uDrain > 0.5 && sea > 0.0008) {
    float duV = 1.0 / 2048.0;
    float dvV = 1.0 / 1024.0;
    float hAvg = 0.25 * (
      decodeH(texture2D(uRelief, vUv2 + vec2(duV, 0.0)).rgb, uDrain) +
      decodeH(texture2D(uRelief, vUv2 - vec2(duV, 0.0)).rgb, uDrain) +
      decodeH(texture2D(uRelief, vUv2 + vec2(0.0, dvV)).rgb, uDrain) +
      decodeH(texture2D(uRelief, vUv2 - vec2(0.0, dvV)).rgb, uDrain)
    );
    float smoothMix = smoothstep(0.0008, 0.012, sea) * clamp(uExag * 220.0, 0.35, 0.68);
    hDisp = mix(hDisp, hAvg, smoothMix);
  }

  // Smoothly carve flat dark inland lake basins slightly below shore when drained
  if (uDrain > 0.5 && sea < 0.00045 && land > 0.00025) {
    vec3 dayLin = texture2D(uDay, vUv2).rgb;
    vec3 srgb = pow(max(dayLin, vec3(0.0)), vec3(0.4545));
    float mx = max(srgb.r, max(srgb.g, srgb.b));
    float flatSurf = 1.0 - smoothstep(0.055, 0.095, abs(t.b - 0.5));
    float darkLake = (1.0 - smoothstep(0.036, 0.068, mx)) * step(srgb.r - 0.02, srgb.b);
    float blueLake = (1.0 - smoothstep(0.22, 0.34, mx)) * smoothstep(srgb.r * 1.14, srgb.r * 1.30 + 0.005, srgb.b) * smoothstep(srgb.g * 1.02, srgb.g * 1.12 + 0.005, srgb.b);
    float lakeCarve = clamp(max(darkLake, blueLake) * flatSurf, 0.0, 1.0) * uDrain;
    hDisp -= lakeCarve * 140.0;
  }

  vElevM = hM;
  vSeaFlag = smoothstep(0.00025, 0.0012, sea);
  float dispU = hDisp * uExag;
  // Exact 1x–500x displacement on the flat plane; softly guard globe trenches against core inversion
  if (uMorph > 0.01 && dispU < -10.5) {
    float safeNeg = -10.5 - (1.0 - exp((dispU + 10.5) / 8.0)) * 5.5;
    dispU = mix(dispU, safeNeg, smoothstep(0.01, 0.45, uMorph));
  }
  vec4 mv = modelViewMatrix * vec4(earthProject(ll, dispU, uMorph), 1.0);
  vDist = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform sampler2D uRelief, uDay, uNight, uClouds;
uniform vec3 uSunDir, uNpc, uHazeCol;
uniform float uNightFloor, uHaze, uHorizon, uTime, uMorph, uExag, uDrain, uDetailBoost;
uniform float uShadingStyle, uContours, uHachures;
varying vec2 vLL;
varying vec2 vUv2;
varying float vDist;
varying float vElevM;
varying float vSeaFlag;
${PROJECTION_GLSL}

vec3 ramp(float t, vec3 a, vec3 b, vec3 c){
  return t < 0.5 ? mix(a, b, t * 2.0) : mix(b, c, t * 2.0 - 1.0);
}
vec3 ramp4(float t, vec3 a, vec3 b, vec3 c, vec3 d){
  return t < 0.333 ? mix(a, b, t * 3.0)
    : t < 0.666 ? mix(b, c, (t - 0.333) * 3.0)
    : mix(c, d, (t - 0.666) * 3.0);
}
vec3 ramp5(float t, vec3 a, vec3 b, vec3 c, vec3 d, vec3 e){
  return t < 0.25 ? mix(a, b, t * 4.0)
    : t < 0.50 ? mix(b, c, (t - 0.25) * 4.0)
    : t < 0.75 ? mix(c, d, (t - 0.50) * 4.0)
    : mix(d, e, (t - 0.75) * 4.0);
}
float hash(vec3 p){
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x){
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z
  );
}
float line(float v){
  float w = max(fwidth(v), 1e-5);
  float d = abs(fract(v - 0.5) - 0.5) / w;
  return (1.0 - min(d, 1.0)) * (1.0 - smoothstep(0.14, 0.38, w));
}
float lineThick(float v, float widthMul){
  float w = max(fwidth(v), 1e-5);
  float d = abs(fract(v - 0.5) - 0.5) / (w * widthMul);
  return (1.0 - min(d, 1.0)) * (1.0 - smoothstep(0.18, 0.45, w));
}
float reliefHeightM(vec2 uv, float drain){
  vec3 s = texture2D(uRelief, vec2(fract(uv.x), clamp(uv.y, 0.001, 0.999))).rgb;
  return s.r * s.r * 8849.0 - s.g * s.g * 10935.0 * mix(0.55, 0.92, drain);
}
float lakeMask(vec3 rawLin, float hillshade, float seaBlend){
  if (seaBlend > 0.55) return 0.0;
  vec3 srgb = pow(max(rawLin, vec3(0.0)), vec3(0.4545));
  float mx = max(srgb.r, max(srgb.g, srgb.b));
  float flatSurf = 1.0 - smoothstep(0.055, 0.095, abs(hillshade - 0.5));
  float darkLake = (1.0 - smoothstep(0.036, 0.068, mx)) * step(srgb.r - 0.02, srgb.b);
  float blueLake = (1.0 - smoothstep(0.22, 0.34, mx)) * smoothstep(srgb.r * 1.14, srgb.r * 1.30 + 0.005, srgb.b) * smoothstep(srgb.g * 1.02, srgb.g * 1.12 + 0.005, srgb.b);
  return clamp(max(darkLake, blueLake) * flatSurf * (1.0 - seaBlend), 0.0, 1.0);
}

// Compute multi-directional Eduard Imhof illumination in local East-North-Up tangent space
// so EVERY mountain range on Earth receives classic upper-left (NW) cartographic relief lighting
// regardless of longitude on the flat azimuthal disk.
vec3 applyImhofShading(
  vec3 baseCol,
  float shade,
  float diffKey,
  float diffRake,
  float ridgeFine,
  float slopeMag,
  float elevM,
  bool isLand,
  float drain,
  float styleId
){
  // Warm golden-ivory sunlit tint vs rich cool alpine slate-indigo shadow tint (never muddy grey or washed-out white!)
  vec3 warmSun = styleId > 0.5 && styleId < 1.5
    ? vec3(1.06, 0.96, 0.80)   // Eduard Warm: cream-amber parchment sunlight
    : vec3(1.05, 0.98, 0.84);  // Swiss Imhof / Patterson / Natural: warm golden-ivory sunlight
  vec3 coolShadow = styleId > 0.5 && styleId < 1.5
    ? vec3(0.28, 0.25, 0.36)   // Eduard Warm: rich archival plum-indigo shadow
    : vec3(0.26, 0.35, 0.56);  // Swiss Imhof: deep luminous alpine indigo-blue shadow

  float litMix = smoothstep(0.14, 0.86, shade);
  vec3 tintedLight = mix(coolShadow, warmSun, litMix);

  // Subtle boost on raking sunlit WSW flanks for N–S mountain chains (Andes, Rockies, Urals, Mid-Atlantic Ridge)
  float rakeGlow = smoothstep(0.45, 0.95, diffRake) * slopeMag;
  tintedLight += rakeGlow * vec3(0.07, 0.045, 0.01);

  // Imhof aerial (atmospheric) perspective: high peaks stay ultra-crisp, warm, high-contrast;
  // low plains and deep basins settle softly cooler so mountain ranges & shelves leap off the map.
  float minRef = drain > 0.5 ? -8400.0 : -400.0;
  float clarity = clamp((elevM - minRef) / (6000.0 - minRef), 0.0, 1.0);
  float contrast = mix(0.72, 1.18, clarity);
  vec3 litCol = baseCol * mix(vec3(0.90), tintedLight, contrast);

  // Restrained warm sunlit crest highlight ONLY on sharp convex ridge spines
  float crest = max(0.0, ridgeFine) * smoothstep(0.38, 0.88, diffKey);
  litCol += crest * (isLand ? vec3(0.12, 0.095, 0.055) : vec3(0.06, 0.055, 0.04)) * (0.40 + 0.60 * clarity);

  // Gentle depth veil (kept subtle & dark on seabed so trenches never wash out!)
  if (styleId < 2.5) {
    vec3 veilCol = styleId > 0.5 && styleId < 1.5
      ? (isLand ? vec3(0.56, 0.51, 0.44) : vec3(0.20, 0.19, 0.22))
      : isLand ? vec3(0.40, 0.46, 0.50) : vec3(0.12, 0.17, 0.29);
    float veilAmt = (1.0 - smoothstep(0.0, 0.50, clarity)) * (isLand ? 0.10 : 0.16);
    litCol = mix(litCol, veilCol * (0.68 + 0.44 * litMix), veilAmt);
  }
  return litCol;
}

void main(){
  vec3 r = texture2D(uRelief, vUv2).rgb;
  float land = r.r * r.r;
  float sea = r.g * r.g;
  float hM = land * 8849.0 - sea * 10935.0;
  float seaBlend = smoothstep(0.00012, 0.0018, sea);
  bool isLand = seaBlend < 0.5;
  bool under = !gl_FrontFacing;
  float sId = uShadingStyle; // 0=swissImhof, 1=eduardWarm, 2=pattersonAtlas, 3=satellite

  // High-precision 3×3 Sobel heightfield gradient (eliminates stair-stepping/jaggies on 2048×1024 DEM)
  float cosLat = max(0.22, cos(radians(vLL.x)));
  float du = (1.0 / 2048.0) / cosLat;
  float dv = 1.0 / 1024.0;
  float hC  = reliefHeightM(vUv2, uDrain);
  float hE  = reliefHeightM(vUv2 + vec2(du, 0.0), uDrain);
  float hW  = reliefHeightM(vUv2 - vec2(du, 0.0), uDrain);
  float hN  = reliefHeightM(vUv2 + vec2(0.0, dv), uDrain);
  float hS  = reliefHeightM(vUv2 - vec2(0.0, dv), uDrain);
  float hNE = reliefHeightM(vUv2 + vec2(du, dv), uDrain);
  float hNW = reliefHeightM(vUv2 + vec2(-du, dv), uDrain);
  float hSE = reliefHeightM(vUv2 + vec2(du, -dv), uDrain);
  float hSW = reliefHeightM(vUv2 + vec2(-du, -dv), uDrain);

  float dHdx = ((hNE + 2.0 * hE + hSE) - (hNW + 2.0 * hW + hSW)) * 0.125;
  float dHdy = ((hNW + 2.0 * hN + hNE) - (hSW + 2.0 * hS + hSE)) * 0.125;

  // Multi-scale curvature (fine knife ridges, mid massifs, macro continental/mid-ocean ridges)
  float avgFine = 0.25 * (hE + hW + hN + hS);
  float hE2 = reliefHeightM(vUv2 + vec2(du * 3.5, 0.0), uDrain);
  float hW2 = reliefHeightM(vUv2 - vec2(du * 3.5, 0.0), uDrain);
  float hN2 = reliefHeightM(vUv2 + vec2(0.0, dv * 3.5), uDrain);
  float hS2 = reliefHeightM(vUv2 - vec2(0.0, dv * 3.5), uDrain);
  float avgMid = 0.25 * (hE2 + hW2 + hN2 + hS2);
  float hE3 = reliefHeightM(vUv2 + vec2(du * 8.5, 0.0), uDrain);
  float hW3 = reliefHeightM(vUv2 - vec2(du * 8.5, 0.0), uDrain);
  float hN3 = reliefHeightM(vUv2 + vec2(0.0, dv * 8.5), uDrain);
  float hS3 = reliefHeightM(vUv2 - vec2(0.0, dv * 8.5), uDrain);
  float avgMacro = 0.25 * (hE3 + hW3 + hN3 + hS3);

  float ridgeFine  = clamp((hC - avgFine) / 210.0, -1.0, 1.0);
  float ridgeMid   = clamp((hC - avgMid) / 520.0, -1.0, 1.0);
  float ridgeMacro = clamp((hC - avgMacro) / 1150.0, -1.0, 1.0);

  // Deep crevice valley ambient occlusion + ridge convexity lift
  float valleyAO = clamp(0.84 + ridgeFine * 0.26 + ridgeMid * 0.19 + ridgeMacro * 0.12, 0.38, 1.24);
  float slopeLen = length(vec2(dHdx, dHdy));
  float slopeMag = clamp(slopeLen / 340.0, 0.0, 1.0);
  vec2 slopeDir = slopeLen > 1e-4 ? vec2(dHdx, dHdy) / slopeLen : vec2(0.0, 1.0);

  // Spherical unit vector for seamless 3D procedural strata/hachure noise (zero pole/seam swimming!)
  vec3 N_sphere = earthNormal(vLL, 1.0);
  vec2 sunLL = vec2(degrees(asin(clamp(uSunDir.y, -1.0, 1.0))), degrees(atan(uSunDir.x, uSunDir.z)));
  float czSphere = dot(N_sphere, uSunDir);
  float day = smoothstep(-0.14, 0.12, czSphere);
  float decl = sunLL.x;

  // Tangent-space normal aligned with real elevation exaggeration & vehicle LOD sharpness
  float nStrength = (isLand ? 0.0031 : 0.0040) * (0.72 + uDetailBoost * 0.48) * (1.0 + clamp(uExag * 0.38, 0.0, 1.95));
  vec3 N_tan = normalize(vec3(-dHdx * nStrength, -dHdy * nStrength, 1.0));

  // Optional procedural micro-bump & cotton-paper grain when zoomed in
  float microVal = 0.5;
  float microK = 0.0;
  #ifdef DETAIL
  if (vDist < 54.0) {
    microK = (1.0 - smoothstep(10.0, 54.0, vDist)) * clamp(uDetailBoost, 0.5, 1.5);
    float n1 = noise(N_sphere * 640.0);
    float n2 = noise(N_sphere * 1850.0);
    float n3 = noise(N_sphere * 5200.0);
    microVal = n1 * 0.50 + n2 * 0.30 + n3 * 0.20;
    float mx1 = noise(N_sphere * 1850.0 + vec3(0.37, 0.11, 0.23));
    float my1 = noise(N_sphere * 1850.0 + vec3(0.19, 0.41, 0.09));
    vec2 mGrad = vec2(mx1 - n2, my1 - n2) * (isLand ? 0.72 : 0.54) * microK;
    N_tan = normalize(N_tan + vec3(-mGrad.x, -mGrad.y, 0.0));
  }
  #endif

  // 4-direction Eduard Imhof multi-directional oblique hillshade rig in ENU tangent space:
  // NW main key (315°/36°), WSW warm rake (255°/22°), NNE cool skylight (15°/52°), zenith lift (82°)
  vec3 L_nw   = normalize(vec3(-0.572,  0.572, 0.588));
  vec3 L_wsw  = normalize(vec3(-0.896, -0.240, 0.375));
  vec3 L_nne  = normalize(vec3( 0.159,  0.595, 0.788));
  vec3 L_zen  = normalize(vec3( 0.000,  0.139, 0.990));

  float dNW  = max(0.0, dot(N_tan, L_nw));
  float dWSW = max(0.0, dot(N_tan, L_wsw));
  float dNNE = max(0.0, dot(N_tan, L_nne));
  float dZen = max(0.0, dot(N_tan, L_zen));

  // Blend multi-directional weights; slightly lean harder into NW for dramatic carved contrast
  float multiDiff = dNW * 0.58 + dWSW * 0.21 + dNNE * 0.13 + dZen * 0.08;
  // Blend with prebaked 2048px b channel lightly for crisp fine ridges without ugly grey wash
  float bCrisp = clamp(0.56 + (r.b - 0.5) * 1.45, 0.22, 1.25);
  float shade = clamp(mix(multiDiff, multiDiff * bCrisp * 1.04, 0.32) * valleyAO * 0.96, 0.08, 1.18);
  // Extra dramatic directional shadow carve on high-exaggeration mountain walls & trench scarps
  float relShade = clamp(0.22 + 0.92 * shade, 0.20, 1.32);

  vec3 raw = texture2D(uDay, vUv2).rgb;
  vec3 nat = 1.0 - exp(-raw * 1.78 * (0.52 + 0.80 * r.b));
  float lum = dot(nat, vec3(0.3, 0.59, 0.11));
  // Simple aridity index so deserts stay warm ochre/chamois while forests stay muted sage-olive
  float arid = smoothstep(0.015, 0.14, raw.r - raw.b);
  float isIce = smoothstep(0.54, 0.80, lum) * smoothstep(-0.02, 0.06, raw.b - raw.r + 0.03);
  float isLake = uDrain * lakeMask(raw, r.b, seaBlend);

  // ── 1) Swiss Imhof / Eduard Warm / Patterson Atlas / Natural 3D LAND palettes ──
  float landNorm = clamp(sqrt(land), 0.0, 1.0); // sqrt gives lush resolution across lowlands & foothills
  vec3 landSwiss = ramp5(
    landNorm,
    vec3(0.32, 0.45, 0.29),  // rich muted Swiss olive-emerald lowland
    vec3(0.57, 0.59, 0.37),  // warm chamois-olive foothills
    vec3(0.68, 0.50, 0.32),  // deep ochre-terracotta uplands
    vec3(0.56, 0.44, 0.42),  // alpine rose-granite slate
    vec3(0.92, 0.89, 0.83)   // warm ivory snow peaks
  );
  // Harmoniously cross-blend subtle NASA biome hue (deserts warm, forests olive, glaciers sculpted cool-ivory)
  landSwiss = mix(landSwiss, mix(landSwiss * 0.88, nat * 0.96, 0.48), 0.42);
  landSwiss = mix(landSwiss, vec3(0.74, 0.60, 0.38), arid * 0.42 * (1.0 - landNorm * 0.55));
  landSwiss = mix(landSwiss, vec3(0.78, 0.82, 0.88), isIce * 0.48);

  vec3 landEduard = ramp5(
    landNorm,
    vec3(0.74, 0.67, 0.55),  // warm archival vellum parchment plains
    vec3(0.68, 0.58, 0.44),  // pale sandstone foothills
    vec3(0.56, 0.43, 0.31),  // rich burnt-ochre uplands
    vec3(0.42, 0.33, 0.28),  // warm sepia alpine cliffs
    vec3(0.92, 0.87, 0.78)   // ivory-linen summit ridges
  );
  landEduard = mix(landEduard, landEduard * (0.82 + 0.28 * lum), 0.38);

  vec3 landPatterson = ramp5(
    landNorm,
    vec3(0.24, 0.44, 0.24),  // jewel emerald-sage coastal plains
    vec3(0.58, 0.63, 0.33),  // warm golden-olive valley floor
    vec3(0.72, 0.49, 0.26),  // rich sienna-amber highlands
    vec3(0.56, 0.39, 0.36),  // dusty rose-granite cordillera
    vec3(0.93, 0.92, 0.89)   // crisp porcelain-ivory snowcaps
  );
  landPatterson = mix(landPatterson, vec3(0.76, 0.63, 0.39), arid * 0.54 * (1.0 - landNorm * 0.50));
  landPatterson = mix(landPatterson, vec3(0.80, 0.84, 0.90), isIce * 0.52);

  vec3 landBase = sId < 0.5 ? landSwiss
    : sId < 1.5 ? landEduard
    : sId < 2.5 ? landPatterson
    : nat;

  // Steep alpine cliff scree exposure (reveals crisp carved rock along high-relief walls)
  vec3 rockCol = sId > 0.5 && sId < 1.5
    ? mix(vec3(0.32, 0.25, 0.22), vec3(0.56, 0.50, 0.45), smoothstep(1800.0, 5200.0, hM))
    : mix(vec3(0.34, 0.31, 0.32), vec3(0.62, 0.59, 0.57), smoothstep(1800.0, 5400.0, hM));
  landBase = mix(landBase, rockCol, smoothstep(0.24, 0.85, slopeMag) * smoothstep(200.0, 2200.0, hM) * 0.56);

  // ── 2) Drained SEABED archival bathymetric hypsometric palettes (deep & velvety, never icy white!) ──
  float depthNorm = clamp(-hM / 8400.0, 0.0, 1.0);
  vec3 seaSwiss = ramp4(
    depthNorm,
    vec3(0.64, 0.57, 0.44),  // warm archival sandstone continental shelf
    vec3(0.36, 0.38, 0.44),  // dusty Swiss taupe-slate continental slope
    vec3(0.15, 0.19, 0.30),  // rich velvety slate-indigo abyssal plain
    vec3(0.07, 0.06, 0.13)   // deep plum-obsidian oceanic trench floor
  );
  vec3 seaEduard = ramp4(
    depthNorm,
    vec3(0.58, 0.54, 0.46),  // archival sepia-parchment shelf
    vec3(0.40, 0.36, 0.32),  // smoky slate-sepia slope
    vec3(0.22, 0.20, 0.20),  // warm charcoal-umber abyss
    vec3(0.09, 0.07, 0.10)   // deep engraved ink trench
  );
  vec3 seaPatterson = ramp4(
    depthNorm,
    vec3(0.44, 0.60, 0.58),  // muted aqua-slate shallow shelf
    vec3(0.24, 0.36, 0.46),  // classic physical-atlas steel-blue slope
    vec3(0.11, 0.19, 0.34),  // deep Prussian-indigo abyssal basin
    vec3(0.06, 0.05, 0.16)   // dramatic midnight-indigo trench
  );
  vec3 seaNat = ramp4(
    depthNorm,
    vec3(0.66, 0.55, 0.38),
    vec3(0.44, 0.32, 0.22),
    vec3(0.22, 0.18, 0.17),
    vec3(0.08, 0.06, 0.10)
  );
  vec3 seabedDry = sId < 0.5 ? seaSwiss
    : sId < 1.5 ? seaEduard
    : sId < 2.5 ? seaPatterson
    : seaNat;

  // Mid-ocean ridges, seamounts & fracture zones catch restrained warm sandstone relief
  float ridgeGlow = smoothstep(0.04, 0.58, ridgeMacro) * smoothstep(-6200.0, -500.0, hM);
  vec3 morTint = sId > 0.5 && sId < 1.5 ? vec3(0.60, 0.52, 0.42) : vec3(0.54, 0.48, 0.38);
  seabedDry = mix(seabedDry, morTint, ridgeGlow * 0.42);
  // Crisp canyon wall highlights along steep continental margins
  seabedDry = mix(seabedDry, mix(seabedDry, vec3(0.46, 0.40, 0.34), 0.42), slopeMag * 0.34);
  // Deep trench clarity accent (Mariana, Tonga, Peru-Chile, Puerto Rico)
  if (hM < -6000.0) {
    vec3 trenchAccent = sId < 1.5 ? vec3(0.22, 0.11, 0.18) : vec3(0.26, 0.12, 0.22);
    seabedDry = mix(seabedDry, trenchAccent, smoothstep(6000.0, 10200.0, -hM) * 0.58);
  }
  // Smooth coastal shoreline bevel
  float shoreBevel = smoothstep(-260.0, -4.0, hM) * (1.0 - smoothstep(-4.0, 14.0, hM));
  seabedDry = mix(seabedDry, vec3(0.76, 0.68, 0.52), shoreBevel * 0.42);

  // ── 3) Drained inland lakebed color ──
  vec3 lakeBedCol = sId > 0.5 && sId < 1.5
    ? vec3(0.62, 0.56, 0.47)
    : mix(vec3(0.54, 0.47, 0.37), vec3(0.68, 0.60, 0.47), clamp(microVal + 0.18, 0.0, 1.0));
  if (hM > 1000.0) lakeBedCol = mix(lakeBedCol, vec3(0.64, 0.59, 0.52), 0.32);
  lakeBedCol *= mix(0.82, 1.0, smoothstep(0.15, 0.85, isLake));

  // ── 4) Surprise Hand-Engraved Swiss Rock-Cliff Hachures & Strata ──
  float hachureFade = 1.0 - smoothstep(26.0, 155.0, vDist);
  if (uHachures > 0.5 && !under && hachureFade > 0.01) {
    float steepMask = smoothstep(0.22, 0.70, slopeMag);
    if (steepMask > 0.01) {
      // Exact unit-sphere ENU tangents so rock hachures align cleanly with real slope faces everywhere
      float lRad = radians(vLL.y);
      float phiRad = radians(90.0 - vLL.x);
      vec3 spEast = vec3(cos(lRad), 0.0, -sin(lRad));
      vec3 spNorth = vec3(-cos(phiRad) * sin(lRad), sin(phiRad), -cos(phiRad) * cos(lRad));
      vec3 slopeWorld = normalize(spEast * slopeDir.x + spNorth * slopeDir.y + vec3(1e-5));
      vec3 crossDir = normalize(cross(N_sphere, slopeWorld) + vec3(1e-5));
      float hachPhase = dot(N_sphere, crossDir) * 540.0 + noise(N_sphere * 260.0) * 3.8;
      float strataPhase = (hM / 280.0) + noise(N_sphere * 180.0) * 1.4;
      float stroke = pow(abs(sin(hachPhase)), 3.0);
      float strata = pow(abs(sin(strataPhase * 3.14159)), 4.5);
      float engMask = clamp((stroke * 0.72 + strata * 0.44) * steepMask * hachureFade, 0.0, 1.0);
      float inkStrength = (sId > 0.5 && sId < 1.5 ? 0.42 : 0.30) * (isLand ? 1.0 : 0.58);
      // Shaded cliffs receive fine slate-indigo ink hatching; sunlit cliffs catch delicate chalk striations on land only
      vec3 shadowInk = sId > 0.5 && sId < 1.5 ? vec3(0.14, 0.11, 0.12) : vec3(0.12, 0.16, 0.28);
      vec3 lightChalk = isLand ? vec3(0.92, 0.88, 0.78) : vec3(0.62, 0.60, 0.54);
      float sunSide = smoothstep(0.48, 0.85, dNW);
      vec3 strokeCol = mix(shadowInk, lightChalk, sunSide * (isLand ? 0.55 : 0.22));
      if (isLand) landBase = mix(landBase, strokeCol, engMask * inkStrength);
      else seabedDry = mix(seabedDry, strokeCol, engMask * inkStrength * 0.85);
    }
  }

  // ── 5) Dual Major / Minor Anti-Aliased Cartographic Contour Lines ──
  if (uContours > 0.5 && !under) {
    float cFadeNear = 1.0 - smoothstep(14.0, 74.0, vDist);
    float cFadeMid = 1.0 - smoothstep(40.0, 190.0, vDist);
    vec3 landInk = sId > 0.5 && sId < 1.5 ? vec3(0.26, 0.19, 0.15) : vec3(0.24, 0.20, 0.18);
    vec3 seaInk = sId < 1.5 ? vec3(0.68, 0.64, 0.56) : vec3(0.56, 0.68, 0.76);
    float minorL = line(hM / 500.0) * cFadeNear;
    float majorL = lineThick(hM / 2000.0, 1.45) * cFadeMid;
    landBase = mix(landBase, landInk, clamp(minorL * 0.16 + majorL * 0.28, 0.0, 0.42));

    float minorS = line(hM / 1000.0) * cFadeNear;
    float majorS = lineThick(hM / 2500.0, 1.4) * cFadeMid;
    seabedDry = mix(seabedDry, seaInk, clamp(minorS * 0.12 + majorS * 0.22, 0.0, 0.34));
  }

  // ── 6) Combine Surface Mode ──
  vec3 col = nat;
  bool lit = true;

  if (uMode == 3 || under) {
    lit = false;
    if (under && uDrain > 0.5) {
      col = mix(vec3(0.14, 0.12, 0.11), vec3(0.26, 0.21, 0.18), clamp(r.b, 0.0, 1.0)) * (0.55 + 0.55 * relShade);
    } else if (uDrain > 0.5 && !under) {
      vec3 base = isLand ? mix(landBase * 0.86, lakeBedCol, isLake) : seabedDry;
      col = applyImhofShading(base, shade, dNW, dWSW, ridgeFine, slopeMag, hM, isLand, uDrain, sId);
    } else {
      col = isLand
        ? applyImhofShading(vec3(0.42, 0.39, 0.34), shade, dNW, dWSW, ridgeFine, slopeMag, hM, true, 0.0, sId)
        : ramp(clamp(sqrt(sea) * 1.02, 0.0, 1.0), vec3(0.42, 0.86, 0.80), vec3(0.03, 0.28, 0.60), vec3(0.10, 0.01, 0.22)) * (0.42 + 0.9 * relShade);
      if (!isLand) {
        float c = line(hM / 1000.0);
        col += c * vec3(0.10, 0.22, 0.28) * 0.65;
        if (hM < -6500.0) col = mix(col, vec3(0.95, 0.15, 0.45), smoothstep(6500.0, 9500.0, -hM) * 0.75);
      }
    }
  } else if (uMode == 0) {
    // Primary Earth view powered by full Eduard Imhof / Shaded Relief Archive illumination!
    if (uDrain > 0.5) {
      vec3 dryLandMix = mix(landBase, lakeBedCol, isLake);
      vec3 combined = mix(dryLandMix, seabedDry, seaBlend);
      col = applyImhofShading(combined, shade, dNW, dWSW, ridgeFine, slopeMag, hM, isLand, uDrain, sId);
    } else {
      vec3 landLit = applyImhofShading(landBase, shade, dNW, dWSW, ridgeFine, slopeMag, hM, true, 0.0, sId);
      vec3 seaCol = sId < 2.5
        ? ramp(clamp(sqrt(sea) * 1.05, 0.0, 1.0), vec3(0.44, 0.66, 0.72), vec3(0.18, 0.34, 0.50), vec3(0.08, 0.14, 0.26)) * (0.86 + 0.24 * shade)
        : nat * mix(1.0, relShade, 0.22);
      col = mix(landLit, seaCol, seaBlend);
    }
    // Silky specular highlight on snow ridges (dry land) or ocean water (when water is on)
    float spec = pow(max(0.0, dot(N_tan, normalize(L_nw + vec3(0.0, 0.0, 1.0)))), 22.0);
    if (isLand && hM > 2800.0 && isLake < 0.2) col += spec * 0.08 * vec3(1.0, 0.95, 0.84);
    else if (seaBlend > 0.5 && uDrain < 0.5) col += spec * 0.16 * vec3(0.78, 0.90, 1.0);
  } else if (uMode == 1) {
    float s = cos(radians(vLL.x - decl));
    float t = s * 46.0 - 20.0 - land * 46.0;
    float w = noise(N_sphere * 40.0) * 6.0;
    float snow = smoothstep(1.0, -7.0, t + w - 3.0);
    vec3 veg = lum < 0.12 && !isLand ? nat : mix(vec3(0.42, 0.29, 0.12), vec3(0.09, 0.24, 0.06), smoothstep(2.0, 17.0, t + w));
    vec3 baseLand = mix(mix(veg, nat, arid * 0.75), vec3(0.93, 0.96, 1.0), snow);
    vec3 base = isLand
      ? mix(baseLand, lakeBedCol, isLake * uDrain)
      : (uDrain > 0.5 ? seabedDry : mix(nat + vec3(0.0, 0.02, 0.05), vec3(0.75, 0.86, 0.95), smoothstep(-4.0, -12.0, t + w)));
    col = applyImhofShading(base, shade, dNW, dWSW, ridgeFine, slopeMag, hM, isLand, uDrain, sId);
  } else if (uMode == 2) {
    lit = false;
    float slope = clamp(length(vec2(dFdx(r.b), dFdy(r.b))) * 9.0 + slopeMag * 0.55, 0.0, 1.0);
    vec3 g = isLand
      ? ramp(sqrt(land), vec3(0.0, 0.22, 0.26), vec3(0.0, 0.85, 0.72), vec3(0.95, 1.0, 0.85))
      : ramp(clamp(sqrt(sea), 0.0, 1.0), vec3(0.0, 0.16, 0.24), vec3(0.02, 0.42, 0.56), vec3(0.0, 0.04, 0.09));
    col = g * (0.28 + 1.05 * relShade) + slope * vec3(0.35, 1.0, 0.85) * (isLand || uDrain > 0.5 ? 0.65 : 0.12);
    col *= 1.0 - 0.22 * (0.5 - 0.5 * sin(vLL.x * 18.0)) * (1.0 - smoothstep(0.5, 2.0, fwidth(vLL.x * 18.0)));
  } else if (uMode == 4) {
    // Relief & slope: dramatic Imhof warm/cool physical elevation & gradient map
    lit = false;
    if (isLand) {
      vec3 hypso = ramp4(sqrt(land), vec3(0.24, 0.46, 0.30), vec3(0.76, 0.68, 0.38), vec3(0.72, 0.46, 0.34), vec3(0.97, 0.95, 0.91));
      vec3 base = mix(hypso, vec3(0.84, 0.24, 0.14), slopeMag * 0.58);
      col = applyImhofShading(base, shade, dNW, dWSW, ridgeFine, slopeMag, hM, true, uDrain, 0.0);
    } else if (uDrain > 0.5) {
      vec3 base = mix(seabedDry, vec3(0.82, 0.42, 0.22), slopeMag * 0.38);
      col = applyImhofShading(base, shade, dNW, dWSW, ridgeFine, slopeMag, hM, false, uDrain, 0.0);
    } else {
      col = vec3(0.03, 0.08, 0.16) * (0.5 + r.b);
    }
  } else if (uMode == 5) {
    lit = false;
    float t = cos(radians(vLL.x - decl * 0.7)) * 48.0 - 20.0 - land * 52.0 + (isLand ? day * 12.0 - 5.0 : 0.0) + (isLand ? 0.0 : 2.0);
    float q = clamp((t + 45.0) / 85.0, 0.0, 1.0);
    col = q < 0.33 ? mix(vec3(0.05, 0.0, 0.22), vec3(0.45, 0.02, 0.55), q * 3.0)
      : q < 0.66 ? mix(vec3(0.45, 0.02, 0.55), vec3(0.98, 0.35, 0.08), q * 3.0 - 1.0)
      : mix(vec3(0.98, 0.35, 0.08), vec3(1.0, 0.97, 0.6), q * 3.0 - 2.0);
    col *= 0.48 + 0.72 * relShade;
  } else if (uMode == 6) {
    float a = acos(clamp(dot(N_sphere, uNpc), -1.0, 1.0));
    float in1 = 1.0 - smoothstep(uHorizon * 0.98, uHorizon * 1.02, a);
    float ring = 1.0 - smoothstep(0.0, 0.006 + uHorizon * 0.03, abs(a - uHorizon));
    vec3 base = uDrain > 0.5 && !isLand ? seabedDry : (isLand ? mix(landBase, lakeBedCol, isLake) : nat);
    col = mix(vec3(dot(base, vec3(0.3, 0.59, 0.11))) * vec3(0.24, 0.27, 0.34), base * 1.08, in1) * relShade + ring * vec3(1.0, 0.75, 0.2);
    float w = line(degrees(a) / 10.0);
    col += w * vec3(0.12, 0.16, 0.22) * (1.0 - in1);
  } else if (uMode == 7) {
    lit = false;
    col = isLand ? vec3(0.11, 0.13, 0.18) * relShade : (uDrain > 0.5 ? vec3(0.08, 0.075, 0.095) * relShade : vec3(0.02, 0.03, 0.06) * (0.6 + r.b));
  } else if (uMode == 8) {
    float t = cos(radians(vLL.x - decl * 0.7)) * 50.0 - 20.0 - land * 50.0;
    vec3 band = ramp(clamp((t + 25.0) / 55.0, 0.0, 1.0), vec3(0.25, 0.45, 0.95), vec3(0.3, 0.75, 0.6), vec3(0.95, 0.55, 0.2));
    vec3 base = uDrain > 0.5 && !isLand ? seabedDry : nat;
    col = mix(vec3(dot(base, vec3(0.3, 0.59, 0.11))), band, 0.45) * relShade;
    float c = line(t / 10.0);
    col = mix(col, vec3(1.0), c * 0.35);
  } else if (uMode == 9) {
    lit = false;
    float a = degrees(asin(clamp(czSphere, -1.0, 1.0)));
    vec3 z = a > -0.833 ? vec3(1.0, 0.93, 0.72) : a > -6.0 ? vec3(1.0, 0.52, 0.22) : a > -12.0 ? vec3(0.62, 0.22, 0.55) : a > -18.0 ? vec3(0.22, 0.16, 0.55) : vec3(0.05, 0.06, 0.18);
    col = mix(z, vec3(lum), 0.28) * (0.42 + 0.65 * lum + 0.35 * relShade);
    float c = max(max(line((a + 0.833) / 200.0), line((a + 6.0) / 200.0)), max(line((a + 12.0) / 200.0), line((a + 18.0) / 200.0)));
    col = mix(col, vec3(1.0), c * 0.8);
    if (a < -18.0) col += texture2D(uNight, vUv2).rgb * 0.5;
  }

  // Tactile embossed archival paper/rock micro-tooth when zoomed in close
  #ifdef DETAIL
  if (microK > 0.01 && !under) {
    float tooth = (microVal - 0.5) * (sId > 0.5 && sId < 1.5 ? 0.19 : 0.23) * microK;
    col *= 1.0 + tooth;
  }
  #endif

  if (lit) {
    vec3 n = texture2D(uNight, vUv2).rgb;
    float l = smoothstep(0.02, 0.35, dot(n, vec3(0.33)));
    // Keep relief artistry vivid across the entire plate on archival styles while showing golden city lights on the night side
    bool archivalStyle = sId < 2.5;
    float floorBoost = max(uNightFloor, archivalStyle ? 0.74 : (uDrain > 0.5 ? 0.56 : 0.0));
    vec3 nightTint = archivalStyle ? vec3(0.84, 0.88, 1.0) : vec3(0.64, 0.72, 0.96);
    float cityGlow = archivalStyle ? 0.38 : (floorBoost * 0.50 + 0.48);
    vec3 dark = col * nightTint * floorBoost + l * vec3(1.35, 0.92, 0.42) * cityGlow;
    col = mix(dark, col * 1.04, day);
  }

  #ifdef GRATICULE
  {
    vec2 g = abs(fract(vLL / 15.0 - 0.5) - 0.5) / fwidth(vLL / 15.0);
    float eq = 1.0 - min(abs(vLL.x) / fwidth(vLL.x) / 1.5, 1.0);
    col = mix(col, vec3(0.7, 0.85, 1.0), 0.35 * (1.0 - min(min(g.x, g.y), 1.0)));
    col = mix(col, vec3(1.0, 0.75, 0.3), eq * 0.7);
  }
  #endif

  if (uHaze > 0.0) col = mix(uHazeCol, col, exp(-vDist * uHaze));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

function grid(nx: number): BufferGeometry {
  const ny = nx / 2;
  const ll = new Float32Array((nx + 1) * (ny + 1) * 2);
  const idx = new Uint32Array(nx * ny * 6);
  for (let y = 0, i = 0; y <= ny; y++) {
    for (let x = 0; x <= nx; x++) {
      ll[i++] = 90 - (y / ny) * 180;
      ll[i++] = -180 + (x / nx) * 360;
    }
  }
  for (let y = 0, i = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      const a = y * (nx + 1) + x;
      const b = a + nx + 1;
      idx[i++] = a; idx[i++] = b; idx[i++] = a + 1;
      idx[i++] = b; idx[i++] = b + 1; idx[i++] = a + 1;
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('ll', new BufferAttribute(ll, 2));
  geo.setIndex(new BufferAttribute(idx, 1));
  return geo;
}

export function createEarthSurface(
  tex: { relief: Texture; day: Texture; night: Texture; clouds?: Texture },
  shared: SharedUniforms,
  mobile: boolean,
  softwareGl = false,
) {
  // Desktop hardware GPUs scale up to 1,048,576 triangles (1024×512×2); mobile/SwiftShader use safe tiers.
  const segs: Record<MeshDensity, number> = softwareGl
    ? { standard: 280, fine: 384, ultra: 480 }
    : mobile
      ? { standard: 320, fine: 480, ultra: 640 }
      : { standard: 512, fine: 768, ultra: 1024 };

  const geos: Partial<Record<MeshDensity, BufferGeometry>> = {
    standard: grid(segs.standard),
  };
  const ensureGeo = (d: MeshDensity): BufferGeometry => {
    let g = geos[d];
    if (!g) {
      g = grid(segs[d]);
      geos[d] = g;
    }
    return g;
  };

  const u = {
    ...shared,
    uRelief: { value: tex.relief },
    uDay: { value: tex.day },
    uNight: { value: tex.night },
    uClouds: { value: tex.clouds ?? tex.relief },
    uExag: { value: DEFAULT_FLIGHT_EXAG / 1000 / KM_PER_UNIT },
    uDrain: { value: 1.0 },
    uDetailBoost: { value: 1.0 },
    uShadingStyle: { value: 0.0 },
    uContours: { value: 1.0 },
    uHachures: { value: 1.0 },
    uNightFloor: { value: 0.45 },
    uHaze: { value: 0 },
    uHazeCol: { value: new Color(0.5, 0.65, 0.85) },
    uNpc: { value: new Vector3(0, 1, 0) },
    uHorizon: { value: 0.05 },
  };

  const cache = new Map<number, ShaderMaterial>();
  let mode = 0;
  let grat = false;
  let detail = false;
  let currentDensity: MeshDensity = 'standard';

  const variant = (): ShaderMaterial => {
    const key = mode * 4 + (grat ? 2 : 0) + (detail ? 1 : 0);
    let m = cache.get(key);
    if (!m) {
      const defines: Record<string, number> = { uMode: mode };
      if (grat) defines['GRATICULE'] = 1;
      if (detail) defines['DETAIL'] = 1;
      m = new ShaderMaterial({ side: DoubleSide, uniforms: u, defines, vertexShader: VERT, fragmentShader: FRAG });
      cache.set(key, m);
    }
    return m;
  };

  const mesh = new Mesh(geos.standard!, variant());
  mesh.frustumCulled = false;
  mesh.name = 'earth';

  return {
    mesh,
    uniforms: u,
    triangleCount(): number {
      const n = segs[currentDensity];
      return n * (n / 2) * 2;
    },
    setMode(m: TerrainMode) {
      mode = Math.max(0, TERRAIN_MODES.indexOf(m));
      mesh.material = variant();
    },
    setGraticule(on: boolean) {
      grat = on;
      mesh.material = variant();
    },
    setExaggeration(exag: number) {
      u.uExag.value = exag / 1000 / KM_PER_UNIT;
    },
    setDrainWater(on: boolean) {
      u.uDrain.value = on ? 1.0 : 0.0;
    },
    setDetailBoost(boost: number) {
      u.uDetailBoost.value = boost;
    },
    /** Zero-recompile switch between Swiss Imhof, Eduard Warm, Patterson Atlas, and Natural 3D. */
    setShadingStyle(style: ShadingStyle) {
      u.uShadingStyle.value = shadingStyleIndex(style);
    },
    setContours(on: boolean) {
      u.uContours.value = on ? 1.0 : 0.0;
    },
    setHachures(on: boolean) {
      u.uHachures.value = on ? 1.0 : 0.0;
    },
    setMeshDensity(density: MeshDensity) {
      if (density === currentDensity) return;
      currentDensity = density;
      mesh.geometry = ensureGeo(density);
    },
    /** Close-up procedural micro-detail & normal bump */
    setDetail(on: boolean) {
      if (on !== detail) {
        detail = on;
        mesh.material = variant();
      }
    },
    dispose() {
      for (const g of Object.values(geos)) g?.dispose();
      for (const m of cache.values()) m.dispose();
    },
  };
}
