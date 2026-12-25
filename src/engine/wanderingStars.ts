/** The five naked-eye planets ("wandering stars"): in the sky at their computed positions and, in the map view, over their sub-points. */
import { AdditiveBlending, Object3D, Sprite, SpriteMaterial, Vector3, type CanvasTexture } from 'three';
import type { EngineModule, LatLon } from '../types/earth';
import { PLANETS, subPlanet } from './astronomy';
import { terrainHeightUnits } from './flightRadarData';
import { normalAt } from './projection';
import { SkyLabels } from './skyLabels';
import { glowTexture } from './skyBodies';
export function createWanderingStars(): EngineModule {
  const sky: Sprite[] = [], map: Sprite[] = [], at: LatLon[] = PLANETS.map(() => ({ lat: 0, lon: 0 })), d = new Vector3(); let on = false, cel: Object3D | undefined, labels: SkyLabels, mapLabels: SkyLabels, last = 0, tex: CanvasTexture | null = null;
  const show = (v: boolean): void => { for (const s of [...sky, ...map]) s.visible = v; };
  return {
    id: 'wanderingStars',
    init(ctx) { cel = ctx.scene.getObjectByName('celestial'); labels = new SkyLabels(ctx); mapLabels = new SkyLabels(ctx); },
    onSettings(s, ctx) {
      on = s.showWanderingStars; last = 0;
      if (on && !tex) { tex = glowTexture([[0, 'rgba(255,255,255,1)'], [0.22, 'rgba(255,255,255,.95)'], [0.46, 'rgba(255,255,255,.28)'], [1, 'rgba(255,255,255,0)']]);
        for (const p of PLANETS) { for (const [arr, dt] of [[sky, false], [map, true]] as const) { const sp = new Sprite(new SpriteMaterial({ map: tex, color: p.color, blending: AdditiveBlending, depthWrite: false, transparent: true })); arr.push(sp); if (dt) ctx.world.add(sp); else { sp.scale.setScalar(p.size * 0.0042); sp.renderOrder = -27; cel?.add(sp); } } const css = `#${p.color.toString(16).padStart(6, '0')}`; labels.add(p.name, css); mapLabels.add(p.name, css); } }
      if (!on) { show(false); labels.showAll(false); mapLabels.showAll(false); labels.update('scene'); mapLabels.update('world'); }
    },
    update(_dt, ctx) {
      if (!on || !cel) return; const t = ctx.timeMs(), st = ctx.settings(), inside = ctx.mode() !== 'explore' || st.viewMode === 'eye';
      if (Math.abs(t - last) > 20000) { last = t; PLANETS.forEach((p, i) => { at[i] = subPlanet(p.id, t); }); }
      const f = (cel.userData['starFade'] as number | undefined) ?? 1;
      const m = ctx.morph(), reliefMaxU = terrainHeightUnits(7000, st.drainWater, st.flightExag);
      for (let i = 0; i < PLANETS.length; i++) {
        const a = at[i]!, s = sky[i]!, mp = map[i]!; normalAt(a.lat, a.lon, 1, s.position); s.visible = inside; mp.visible = !inside; (s.material as SpriteMaterial).opacity = Math.max(0.18, f);
        const L = labels.items[i]!, M = mapLabels.items[i]!; if (inside) { d.copy(s.position).applyQuaternion(cel.quaternion); L.visible = d.dot(ctx.camera.up) > 0; L.pos.copy(d).multiplyScalar(cel.scale.x).add(cel.position); L.pos.addScaledVector(ctx.camera.up, cel.scale.x * 0.03); M.visible = false; }
        else {
          L.visible = false;
          const alt = m > 0.5 ? Math.max(10.5, reliefMaxU + 3.2) + i * 1.9 : 16 + i * 2.4;
          ctx.project(a.lat, a.lon, alt, mp.position);
          mp.scale.setScalar(PLANETS[i]!.size * 1.25);
          M.visible = true;
          ctx.project(a.lat, a.lon, alt + 2.4, M.pos);
        }
      }
      labels.update('scene'); mapLabels.update('world');
    },
    dispose() { labels?.dispose(); mapLabels?.dispose(); tex?.dispose(); for (const s of [...sky, ...map]) { s.removeFromParent(); s.material.dispose(); } },
  };
}
