/**
 * Global volcanoes, calderas, supervolcanoes, and the ~40,000 km Pacific Ring of Fire
 * rendered as animated magma ribbons, pulsing caldera beacons, and clickable labels.
 * All geometry drapes live over uReliefExag / uDrain terrain height on Globe & Plane.
 */
import { ConeGeometry, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Color, Vector3, type Raycaster } from 'three';
import { VOLCANIC_BELTS, VOLCANOES, type VolcanoStatus } from '../data/volcanoes';
import type { EngineContext, EngineModule, Selection } from '../types/earth';
import { anchor } from './geoLabels';
import { LabelSet, createDots, createRibbons, pickNearest, smoothPath, type Dots, type Ribbons } from './layerKit';
import { clamp, normalAt } from './projection';

const UP = new Vector3(0, 1, 0);
const pos = new Vector3();
const nrm = new Vector3();
const wpos = new Vector3();
const scl = new Vector3();
const q = new Quaternion();
const mat = new Matrix4();

const DOT_COLOR: Record<VolcanoStatus, [number, number, number]> = {
  active: [1.0, 0.28, 0.08],
  dormant: [1.0, 0.68, 0.2],
  supervolcano: [1.0, 0.16, 0.55],
};

function makeConeMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { c: { value: new Color(0x4a2016) }, ember: { value: new Color(0xff5218) } },
    vertexShader: `varying vec3 vN; varying float vY;
      void main() {
        vY = clamp(position.y / 1.25, 0.0, 1.0);
        vec4 p = vec4(position, 1.0);
        mat3 m = mat3(modelViewMatrix);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          m = m * mat3(instanceMatrix);
        #endif
        vN = normalize(m * normal);
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: `uniform vec3 c; uniform vec3 ember; varying vec3 vN; varying float vY;
      void main() {
        float l = 0.42 + 0.65 * max(0.0, dot(normalize(vN), normalize(vec3(-0.5, 0.7, 0.6))));
        float glow = smoothstep(0.68, 1.0, vY);
        vec3 col = mix(c * l, ember * 1.25, glow * 0.85);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export function createVolcanoes(): EngineModule {
  let primaryRib: Ribbons | null = null;
  let secondaryRib: Ribbons | null = null;
  let dots: Dots | null = null;
  let cones: InstancedMesh | null = null;
  let coneMat: ShaderMaterial | null = null;
  let labels: LabelSet | null = null;
  let beltLabels: LabelSet | null = null;
  let on = false;

  const pickPts = VOLCANOES.map((v) => ({
    id: v.id,
    label: v.name,
    lat: v.lat,
    lon: v.lon,
    alt: 0.45,
  }));

  const pickVolcano = (ctx: EngineContext, id: string): void => {
    const v = VOLCANOES.find((x) => x.id === id);
    if (v) ctx.select({ kind: 'volcano', id: v.id, label: v.name, lat: v.lat, lon: v.lon });
  };

  const build = (ctx: EngineContext): void => {
    const primaryBelts = VOLCANIC_BELTS.filter((b) => b.primary);
    const secondaryBelts = VOLCANIC_BELTS.filter((b) => !b.primary);

    primaryRib = createRibbons(
      primaryBelts.map((b, i) => ({
        points: smoothPath(b.points, 7),
        alt: 0.34,
        color: b.color,
        phase: i * 0.37,
      })),
      ctx.uniforms,
      {
        widthPx: 6.5,
        opacity: 0.92,
        pulses: 6,
        pulseSpeed: 0.045,
        pulseLen: 0.09,
        relief: ctx.textures.relief,
      },
    );
    primaryRib.mesh.renderOrder = 5;

    secondaryRib = createRibbons(
      secondaryBelts.map((b, i) => ({
        points: smoothPath(b.points, 6),
        alt: 0.28,
        color: b.color,
        phase: i * 0.29,
      })),
      ctx.uniforms,
      {
        widthPx: 3.4,
        opacity: 0.65,
        dash: 22,
        pulses: 3,
        pulseSpeed: 0.035,
        pulseLen: 0.1,
        relief: ctx.textures.relief,
      },
    );
    secondaryRib.mesh.renderOrder = 4;

    dots = createDots(
      VOLCANOES.map((v) => ({
        lat: v.lat,
        lon: v.lon,
        alt: 0.55,
        color: DOT_COLOR[v.status],
        px: v.status === 'supervolcano' ? 12 : v.status === 'active' ? 10 : 8,
      })),
      ctx.uniforms,
      true,
      ctx.textures.relief,
    );
    dots.mesh.renderOrder = 7;

    const coneGeo = new ConeGeometry(0.6, 1.25, 6);
    coneGeo.translate(0, 0.625, 0);
    coneMat = makeConeMaterial();
    cones = new InstancedMesh(coneGeo, coneMat, VOLCANOES.length);
    cones.frustumCulled = false;
    cones.renderOrder = 6;

    ctx.world.add(secondaryRib.mesh, primaryRib.mesh, cones, dots.mesh);

    beltLabels = new LabelSet(
      ctx,
      'volcano-belt',
      [
        {
          id: 'ring-of-fire-n',
          lat: 51.0,
          lon: -168.0,
          alt: 0.6,
          text: '🔥 Pacific Ring of Fire (Aleutian Arc)',
          className: 'border-orange-400/70 bg-red-950/92 text-orange-100 font-semibold italic',
          priority: 15000,
        },
        {
          id: 'ring-of-fire-w',
          lat: 21.0,
          lon: 127.0,
          alt: 0.6,
          text: '🔥 Pacific Ring of Fire',
          className: 'border-orange-400/70 bg-red-950/92 text-orange-100 font-semibold italic',
          priority: 14900,
        },
        {
          id: 'ring-of-fire-e',
          lat: -20.0,
          lon: -70.5,
          alt: 0.6,
          text: '🔥 Andean Volcanic Arc',
          className: 'border-orange-400/60 bg-red-950/90 text-orange-100 italic',
          priority: 13000,
        },
      ],
      () => {
        ctx.select({
          kind: 'volcano',
          id: 'fuji',
          label: 'Mount Fuji (Pacific Ring of Fire)',
          lat: 35.3606,
          lon: 138.7274,
        });
      },
    );

    labels = new LabelSet(
      ctx,
      'volcano',
      VOLCANOES.map((v) => ({
        id: v.id,
        lat: v.lat,
        lon: v.lon,
        alt: 0.65,
        text: `${v.status === 'supervolcano' ? '💥' : '🌋'} ${v.name}`,
        className:
          v.status === 'supervolcano'
            ? 'border-fuchsia-400/50 bg-fuchsia-950/85 text-fuchsia-100'
            : v.status === 'active'
              ? 'border-orange-400/50 bg-orange-950/85 text-orange-100'
              : 'border-amber-300/40 bg-slate-950/80 text-amber-100',
        priority: v.status === 'supervolcano' ? 12000 : v.ringOfFire ? 8500 + v.elevationM * 0.25 : 6500 + v.elevationM * 0.2,
      })),
      (l) => pickVolcano(ctx, l.id),
    );
  };

  return {
    id: 'volcanoes',
    init() {},
    onSettings(s, ctx) {
      const next = s.showVolcanoes;
      if (next === on) return;
      on = next;
      if (on && !primaryRib) build(ctx);
      if (primaryRib) primaryRib.mesh.visible = on;
      if (secondaryRib) secondaryRib.mesh.visible = on;
      if (dots) dots.mesh.visible = on;
      if (cones) cones.visible = on;
      if (!on) {
        labels?.hideAll();
        beltLabels?.hideAll();
      }
    },
    update(dt, ctx) {
      if (!on) return;
      const mode = ctx.mode();
      const s = ctx.settings();
      const eye = mode === 'explore' && s.viewMode === 'eye';
      const show3d = !eye && (mode === 'explore' || mode === 'flight');
      if (primaryRib) primaryRib.mesh.visible = show3d;
      if (secondaryRib) secondaryRib.mesh.visible = show3d;
      if (dots) dots.mesh.visible = show3d;
      if (cones) {
        cones.visible = show3d;
        if (show3d) {
          const morph = ctx.morph();
          for (let i = 0; i < VOLCANOES.length; i++) {
            const v = VOLCANOES[i]!;
            const vis = anchor(ctx, v.lat, v.lon, 0, pos);
            q.setFromUnitVectors(UP, normalAt(v.lat, v.lon, morph, nrm));
            wpos.copy(pos).applyMatrix4(ctx.world.matrixWorld);
            const size = clamp(wpos.distanceTo(ctx.camera.position) * 0.011, 0.03, 2.8) * (v.status === 'supervolcano' ? 1.25 : 0.95);
            scl.setScalar(vis ? size : 0);
            cones.setMatrixAt(i, mat.compose(pos, q, scl));
          }
          cones.instanceMatrix.needsUpdate = true;
        }
      }
      if (mode === 'explore' && !eye) {
        labels?.update(dt, ctx);
        beltLabels?.update(dt, ctx);
      } else {
        labels?.hideAll();
        beltLabels?.hideAll();
      }
    },
    pick(ray: Raycaster, ctx: EngineContext): (Selection & { distance: number }) | null {
      if (!on || ctx.settings().viewMode === 'eye') return null;
      return pickNearest(ray, ctx, 'volcano', pickPts, 0.022);
    },
    dispose() {
      primaryRib?.dispose();
      secondaryRib?.dispose();
      primaryRib?.mesh.removeFromParent();
      secondaryRib?.mesh.removeFromParent();
      dots?.dispose();
      dots?.mesh.removeFromParent();
      if (cones) {
        cones.geometry.dispose();
        cones.removeFromParent();
      }
      coneMat?.dispose();
      labels?.dispose();
      beltLabels?.dispose();
    },
  };
}
