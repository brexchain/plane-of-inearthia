/** The five naked-eye planets ("wandering stars"): in the sky at their computed positions and, in the map view, over their sub-points. */
import { AdditiveBlending, Object3D, Sprite, SpriteMaterial, Vector3, type CanvasTexture } from 'three';
import type { EngineModule, LatLon } from '../types/earth';
import { PLANETS, subPlanet } from './astronomy';
import { normalAt } from './projection';
import { SkyLabels } from './skyLabels';
import { bodyHeight, glowTexture } from './skyBodies';
export function createWanderingStars(): EngineModule {
  const sky: Sprite[] = [], map: Sprite[] = [], at: LatLon[] = PLANETS.map(() => ({ lat: 0, lon: 0 })), d = new Vector3(); let on = false, cel: Object3D | undefined, labels: SkyLabels, mapLabels: SkyLabels, last = 0, tex: CanvasTexture | null = null;
  const show = (v: boolean): void => { for (const s of [...sky, ...map]) s.visible = v; };
  return {
    id: 'wanderingStars',
    init(ctx) { cel = ctx.scene.getObjectByName('celestial'); labels = new SkyLabels(ctx); mapLabels = new SkyLabels(ctx); },
    onSettings(s, ctx) {
      on = s.showWanderingStars; last = 0;
      if (on && !tex) { tex = glowTexture([[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,255,255,.95)'], [0.4, 'rgba(255,255,255,.22)'], [1, 'rgba(255,255,255,0)']]);
        for (const p of PLANETS) { for (const [arr, dt] of [[sky, false], [map, true]] as const) { const sp = new Sprite(new SpriteMaterial({ map: tex, color: p.color, blending: AdditiveBlending, depthWrite: false, transparent: true })); arr.push(sp); if (dt) ctx.world.add(sp); else { sp.scale.setScalar(p.size * 0.0042); sp.renderOrder = -27; cel?.add(sp); } } const css = `#${p.color.toString(16).padStart(6, '0')}`; labels.add(p.name, css); mapLabels.add(p.name, css); } }
      if (!on) { show(false); labels.showAll(false); mapLabels.showAll(false); labels.update('scene'); mapLabels.update('world'); }
    },
    update(_dt, ctx) {
      if (!on || !cel) return; const t = ctx.timeMs(), inside = ctx.mode() !== 'explore' || ctx.settings().viewMode === 'eye';
      if (Math.abs(t - last) > 20000) { last = t; PLANETS.forEach((p, i) => { at[i] = subPlanet(p.id, t); }); }
      const f = (cel.userData['starFade'] as number | undefined) ?? 1;
      for (let i = 0; i < PLANETS.length; i++) {
        const a = at[i]!, s = sky[i]!, m = map[i]!; normalAt(a.lat, a.lon, 1, s.position); s.visible = inside; m.visible = !inside; (s.material as SpriteMaterial).opacity = Math.max(0.12, f);
        const L = labels.items[i]!, M = mapLabels.items[i]!; if (inside) { d.copy(s.position).applyQuaternion(cel.quaternion); L.visible = d.dot(ctx.camera.up) > 0; L.pos.copy(d).multiplyScalar(cel.scale.x).add(cel.position); L.pos.addScaledVector(ctx.camera.up, cel.scale.x * 0.03); M.visible = false; }
        else { L.visible = false; ctx.project(a.lat, a.lon, bodyHeight(ctx.morph()) * 0.8 + i * 2, m.position); m.scale.setScalar(PLANETS[i]!.size * 0.75); M.visible = true; M.pos.copy(m.position); M.pos.y += 3.4; }
      }
      labels.update('scene'); mapLabels.update('world');
    },
    dispose() { labels?.dispose(); mapLabels?.dispose(); tex?.dispose(); for (const s of [...sky, ...map]) { s.removeFromParent(); s.material.dispose(); } },
  };
}
