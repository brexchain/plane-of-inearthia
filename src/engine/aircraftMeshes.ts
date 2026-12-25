/**
 * Procedural aircraft rigs shared by the flight simulator and the racing game.
 * Unit length ≈ 1, nose towards -Z, +Y up. Matcap shaded, so they need no scene lights.
 */
import {
  AdditiveBlending, BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry, DataTexture, DoubleSide, ExtrudeGeometry, Group, LatheGeometry,
  type Material, Mesh, MeshBasicMaterial, MeshMatcapMaterial, RGBAFormat, Shape, SphereGeometry, SRGBColorSpace, Vector2, CircleGeometry,
} from 'three';
import type { AircraftId } from '../types/earth';

export interface AircraftRig { group: Group; update(dt: number, throttle: number, boost: boolean): void; dispose(): void }

function createMatcap(): DataTexture {
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x / (n - 1)) * 2 - 1, v = (y / (n - 1)) * 2 - 1, r2 = Math.min(1, u * u + v * v), z = Math.sqrt(1 - r2);
    const key = Math.max(0, -u * 0.35 + v * 0.75 + z * 0.55), spec = Math.pow(Math.max(0, -u * 0.25 + v * 0.55 + z * 0.8), 28);
    const rim = Math.pow(1 - z, 3) * 0.22, l = Math.min(1, 0.3 + key * 0.68 + rim + spec * 0.35), i = (y * n + x) * 4;
    d[i] = l * 250; d[i + 1] = l * 252; d[i + 2] = Math.min(1, l * 1.04) * 255; d[i + 3] = 255;
  }
  const t = new DataTexture(d, n, n, RGBAFormat); t.colorSpace = SRGBColorSpace; t.needsUpdate = true; return t;
}

type Pt = readonly [number, number];

export function createAircraft(id: AircraftId): AircraftRig {
  const group = new Group(); group.name = `aircraft-${id}`;
  const geos: BufferGeometry[] = [], mats: Material[] = [], matcap = createMatcap();
  const spinners: { obj: Group; axis: 'y' | 'z'; rate: number }[] = [], flames: Mesh[] = [];
  let time = 0;

  const paint = (color: number): MeshMatcapMaterial => { const m = new MeshMatcapMaterial({ color, matcap, side: DoubleSide }); mats.push(m); return m; };
  const add = (g: BufferGeometry, m: Material, x = 0, y = 0, z = 0, parent: Group = group): Mesh => { geos.push(g); const o = new Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
  /** Body of revolution; points are (radius, forward) */
  const lathe = (pts: Pt[], m: Material, x = 0, y = 0, z = 0): Mesh => { const g = new LatheGeometry(pts.map(([r, f]) => new Vector2(r, f)), 20); g.rotateX(-Math.PI / 2); return add(g, m, x, y, z); };
  /** Flat panel; points are (right, forward) */
  const panel = (pts: Pt[], thick: number, m: Material, x = 0, y = 0, z = 0): Mesh => {
    const g = new ExtrudeGeometry(new Shape(pts.map(([a, b]) => new Vector2(a, b))), { depth: thick, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return add(g, m, x, y, z);
  };
  const wings = (pts: Pt[], thick: number, m: Material, y: number, dihedral = 0): void => {
    const r = panel(pts, thick, m, 0, y), l = panel(pts.map(([a, b]) => [-a, b] as const), thick, m, 0, y); r.rotation.z = dihedral; l.rotation.z = -dihedral;
  };
  /** Vertical fin; points are (up, forward) */
  const fin = (pts: Pt[], thick: number, m: Material, x: number, y: number, cant = 0): void => { const f = panel(pts, thick, m, x, y); f.rotation.z = Math.PI / 2 + cant; };
  const blades = (count: number, len: number, chord: number, axis: 'y' | 'z', x: number, y: number, z: number, m: Material, rate: number): void => {
    const hub = new Group(); hub.position.set(x, y, z);
    for (let i = 0; i < count; i++) {
      const pivot = new Group(); if (axis === 'y') pivot.rotation.y = (i / count) * Math.PI * 2; else pivot.rotation.z = (i / count) * Math.PI * 2;
      add(new BoxGeometry(len, axis === 'y' ? 0.006 : chord, axis === 'y' ? chord : 0.006), m, len / 2, 0, 0, pivot); hub.add(pivot);
    }
    const blur = new MeshBasicMaterial({ color: 0xbfd4ea, transparent: true, opacity: 0.13, depthWrite: false, side: DoubleSide }); mats.push(blur);
    const g = new CircleGeometry(len, 28); if (axis === 'y') g.rotateX(-Math.PI / 2); add(g, blur, 0, 0, 0, hub);
    group.add(hub); spinners.push({ obj: hub, axis, rate });
  };
  const flame = (radius: number, len: number, color: number, x: number, y: number, z: number): void => {
    const m = new MeshBasicMaterial({ color, transparent: true, opacity: 0.8, blending: AdditiveBlending, depthWrite: false }); mats.push(m);
    const g = new ConeGeometry(radius, len, 14, 1, true); g.translate(0, len / 2, 0); g.rotateX(Math.PI / 2); flames.push(add(g, m, x, y, z));
  };

  const white = paint(0xf4f7fb), glass = paint(0x17324d), dark = paint(0x2a313c), steel = paint(0x9aa7b5);
  switch (id) {
    case 'cessna': {
      const red = paint(0xe0412f);
      lathe([[0, 0.44], [0.055, 0.42], [0.075, 0.34], [0.095, 0.2], [0.1, 0.02], [0.07, -0.18], [0.03, -0.44], [0, -0.46]], white);
      const cabin = add(new SphereGeometry(0.1, 16, 12), glass, 0, 0.055, -0.08); cabin.scale.set(0.9, 0.85, 1.6);
      wings([[0, 0.2], [0.34, 0.2], [0.68, 0.17], [0.7, 0.05], [0, 0.02]], 0.022, white, 0.125, 0.03);
      wings([[0.52, 0.19], [0.68, 0.175], [0.705, 0.05], [0.52, 0.035]], 0.026, red, 0.123, 0.03);
      wings([[0, -0.34], [0.2, -0.36], [0.21, -0.45], [0, -0.46]], 0.014, red, 0.02);
      fin([[0, -0.3], [0.2, -0.42], [0.2, -0.49], [0, -0.47]], 0.016, red, 0.008, 0.02);
      const stripe = add(new BoxGeometry(0.202, 0.016, 0.5), red, 0, -0.005, -0.06); stripe.scale.x = 0.97;
      for (const s of [-1, 1]) {
        const strut = add(new CylinderGeometry(0.007, 0.007, 0.3, 6), steel, s * 0.19, 0.045, -0.11); strut.rotation.z = -s * 1.05;
        const leg = add(new CylinderGeometry(0.007, 0.007, 0.13, 6), steel, s * 0.1, -0.12, -0.02); leg.rotation.z = s * 0.6;
        const w = add(new CylinderGeometry(0.036, 0.036, 0.028, 12), dark, s * 0.14, -0.17, -0.02); w.rotation.z = Math.PI / 2;
      }
      const nose = add(new CylinderGeometry(0.032, 0.032, 0.024, 12), dark, 0, -0.17, -0.32); nose.rotation.z = Math.PI / 2; add(new CylinderGeometry(0.006, 0.006, 0.12, 6), steel, 0, -0.11, -0.32);
      blades(2, 0.16, 0.026, 'z', 0, 0, -0.455, dark, 38); break;
    }
    case 'airliner': {
      const blue = paint(0x1c5fd1);
      lathe([[0, 0.5], [0.025, 0.49], [0.052, 0.44], [0.06, 0.36], [0.06, -0.2], [0.045, -0.34], [0.014, -0.5], [0, -0.505]], white);
      const cock = add(new SphereGeometry(0.05, 14, 10), glass, 0, 0.02, -0.435); cock.scale.set(0.82, 0.55, 0.62);
      const cab = add(new BoxGeometry(0.1215, 0.008, 0.6), dark, 0, 0.016, -0.06); cab.scale.x = 0.985;
      wings([[0.03, 0.14], [0.46, -0.14], [0.47, -0.19], [0.17, -0.09], [0.03, -0.09]], 0.012, steel, -0.03, 0.09);
      wings([[0.02, -0.36], [0.17, -0.46], [0.175, -0.49], [0.02, -0.46]], 0.009, steel, 0.015, 0.08);
      fin([[0, -0.3], [0.17, -0.45], [0.17, -0.5], [0, -0.45]], 0.012, blue, 0.006, 0.035);
      for (const s of [-1, 1]) {
        const tip = panel([[0, 0], [0.05, -0.03], [0.05, -0.055], [0, -0.05]], 0.006, blue, s * 0.465, 0.012, 0.14); tip.rotation.z = Math.PI / 2 - s * 0.2;
        lathe([[0.022, 0.07], [0.029, 0.05], [0.028, -0.02], [0.016, -0.08]], blue, s * 0.18, -0.055, -0.05);
        add(new CylinderGeometry(0.023, 0.023, 0.01, 14), dark, s * 0.18, -0.055, -0.11).rotation.x = Math.PI / 2;
      } break;
    }
    case 'fighter': {
      const grey = paint(0x7f8c9b), accent = paint(0xf2a516);
      lathe([[0, 0.52], [0.016, 0.45], [0.042, 0.3], [0.058, 0.1], [0.066, -0.2], [0.058, -0.42], [0.04, -0.44]], grey);
      const can = add(new SphereGeometry(0.045, 16, 12), glass, 0, 0.05, -0.2); can.scale.set(0.75, 0.8, 2.3);
      wings([[0.03, 0.12], [0.36, -0.22], [0.36, -0.31], [0.03, -0.3]], 0.012, grey, -0.005);
      wings([[0.345, -0.2], [0.375, -0.2], [0.375, -0.34], [0.345, -0.34]], 0.016, accent, -0.007);
      wings([[0.04, -0.34], [0.2, -0.46], [0.2, -0.51], [0.04, -0.47]], 0.01, grey, -0.005);
      for (const s of [-1, 1]) {
        fin([[0, -0.24], [0.17, -0.4], [0.17, -0.47], [0, -0.43]], 0.01, grey, s * 0.055, 0.03, -s * 0.24);
        add(new BoxGeometry(0.05, 0.06, 0.34), dark, s * 0.065, -0.02, 0.04);
        lathe([[0.03, 0.08], [0.036, 0], [0.026, -0.05]], dark, s * 0.036, 0, 0.43); flame(0.024, 0.3, 0xff8a2b, s * 0.036, 0, 0.47); flame(0.012, 0.2, 0x9fd6ff, s * 0.036, 0, 0.47);
      } break;
    }
    case 'helicopter': {
      const orange = paint(0xff7a1a);
      const body = add(new SphereGeometry(0.14, 22, 16), orange, 0, 0, -0.14); body.scale.set(0.85, 0.95, 1.45);
      const front = add(new SphereGeometry(0.135, 20, 14), glass, 0, 0.012, -0.2); front.scale.set(0.84, 0.86, 1.2);
      lathe([[0.075, 0.06], [0.04, -0.12], [0.018, -0.48], [0, -0.49]], orange, 0, 0.03, 0);
      fin([[-0.06, -0.42], [0.14, -0.47], [0.14, -0.54], [-0.06, -0.5]], 0.014, white, 0.007, 0.03);
      wings([[0, -0.36], [0.11, -0.37], [0.11, -0.42], [0, -0.42]], 0.01, white, 0.03);
      add(new BoxGeometry(0.1, 0.06, 0.2), dark, 0, 0.14, -0.08); add(new CylinderGeometry(0.012, 0.016, 0.09, 8), steel, 0, 0.2, -0.1);
      blades(4, 0.5, 0.034, 'y', 0, 0.24, -0.1, dark, 26);
      const tail = new Group(); tail.position.set(0.03, 0.14, 0.5); group.add(tail);
      for (let i = 0; i < 2; i++) { const b = add(new BoxGeometry(0.006, 0.18, 0.02), dark, 0, 0, 0, tail); b.rotation.x = (i * Math.PI) / 2; }
      spinners.push({ obj: tail, axis: 'z', rate: 0 });
      for (const s of [-1, 1]) {
        const skid = add(new CylinderGeometry(0.009, 0.009, 0.44, 8), steel, s * 0.11, -0.19, -0.13); skid.rotation.x = Math.PI / 2;
        for (const z of [-0.24, -0.03]) { const l = add(new CylinderGeometry(0.007, 0.007, 0.11, 6), steel, s * 0.09, -0.145, z); l.rotation.z = s * 0.4; }
      } break;
    }
    case 'shuttle': {
      const tile = paint(0x23272e);
      lathe([[0, 0.48], [0.04, 0.45], [0.07, 0.38], [0.085, 0.28], [0.088, -0.38], [0.075, -0.42]], white);
      const belly = add(new BoxGeometry(0.168, 0.05, 0.72), tile, 0, -0.068, 0.02); belly.scale.z = 0.98;
      const win = add(new SphereGeometry(0.055, 14, 10), glass, 0, 0.045, -0.36); win.scale.set(1, 0.6, 0.8);
      wings([[0.06, 0.2], [0.13, 0.02], [0.37, -0.28], [0.37, -0.38], [0.06, -0.39]], 0.016, white, -0.078);
      wings([[0.06, 0.21], [0.135, 0.025], [0.38, -0.28], [0.38, -0.385], [0.06, -0.395]], 0.008, tile, -0.086);
      fin([[0, -0.2], [0.24, -0.42], [0.24, -0.5], [0, -0.4]], 0.018, white, 0.009, 0.075);
      for (const [x, y, r] of [[0, 0.045, 0.036], [-0.042, -0.025, 0.036], [0.042, -0.025, 0.036]] as const) {
        lathe([[r * 0.6, 0.06], [r, -0.03]], dark, x, y, 0.43); flame(r * 0.85, 0.5, 0x7fc4ff, x, y, 0.46);
      }
      for (const s of [-1, 1]) lathe([[0, 0.1], [0.032, 0.05], [0.036, -0.08], [0.02, -0.1]], white, s * 0.066, 0.075, 0.35);
      break;
    }
  }
  return {
    group,
    update(dt, throttle, boost) {
      time += dt; const t = Math.max(0, throttle);
      for (const s of spinners) { if (s.rate === 0) s.obj.rotation.x += dt * 45; else s.obj.rotation[s.axis] += dt * s.rate * (0.45 + t * 0.55) * (boost ? 1.25 : 1); }
      for (let i = 0; i < flames.length; i++) { const f = flames[i]!; f.visible = t > 0.05; f.scale.set(1, 1, (0.25 + t * 0.6 + (boost ? 0.9 : 0)) * (0.92 + 0.12 * Math.sin(time * 47 + i * 2.1))); }
    },
    dispose() { group.removeFromParent(); for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); matcap.dispose(); },
  };
}
