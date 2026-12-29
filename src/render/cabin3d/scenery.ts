import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Sculpt, tint, type V3 } from '../sculpt/sculpt';
import { surfaceMaterial } from '../sculpt/material';

/** What stands about the wasteland, sculpted in metres: weathered stone, ribbed cactus, wrecks sunk in sand, bones, trees in leaf. */

const rnd = (i: number, s = 1): number => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function rock(v: number): THREE.BufferGeometry {
  // A weathered block about two metres across: a few lumps run together, split by the wind along its bedding.
  const k = new Sculpt({ cell: 0.11, q: 1 }), w = '#ffffff', o = { k: 0.16, s: 'rock' as const, n: 0.13, f: 1.7 };
  k.slab(0, [0, 0.12, 0], [0.72, 0.42, 0.6], 0.22, w, o);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + v * 2.1;
    k.slab(0, [Math.cos(a) * 0.5, 0.05 + rnd(i, v) * 0.45, Math.sin(a) * 0.42], [0.28 + rnd(i, v + 2) * 0.3, 0.2 + rnd(i, v + 3) * 0.3, 0.26 + rnd(i, v + 4) * 0.22], 0.1, tint(w, -0.08 - rnd(i, v + 5) * 0.12), { ...o, r: [rnd(i, 7) * 0.5, a, rnd(i, 8) * 0.5 - 0.25] });
  }
  return k.geometry();
}

function cactus(v: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], k = new Sculpt({ cell: 0.09, q: 1 });
  /** A ribbed limb along a path, rounded off at its tip. */
  const arm = (pts: V3[], r: number): void => {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), rings = 16, seg = 36, pos: number[] = [], col: number[] = [], sf: number[] = [], idx: number[] = [];
    const f = c.computeFrenetFrames(rings, false);
    for (let i = 0; i <= rings; i++) {
      const t = i / rings, p = c.getPointAt(t), cap = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2)), R = r * (0.86 + 0.14 * Math.sin(t * 7)) * Math.max(0.02, cap);
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2, rib = Math.abs(Math.cos(a * 6)), q = R * (0.8 + 0.2 * rib);
        pos.push(p.x + (f.normals[i].x * Math.cos(a) + f.binormals[i].x * Math.sin(a)) * q, p.y + (f.normals[i].y * Math.cos(a) + f.binormals[i].y * Math.sin(a)) * q, p.z + (f.normals[i].z * Math.cos(a) + f.binormals[i].z * Math.sin(a)) * q);
        const l = Math.sqrt((0.32 + 0.68 * rib) * (0.75 + 0.25 * t));
        col.push(l, l, l);
        sf.push(0.78, 0, 0, 0);
        if (i < rings && j < seg) {
          const n = i * (seg + 1) + j;
          idx.push(n, n + 1, n + seg + 1, n + 1, n + seg + 2, n + seg + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('surf', new THREE.Float32BufferAttribute(sf, 4));
    g.setIndex(idx);
    g.computeVertexNormals();
    parts.push(g);
  };
  const H = 3 + v * 0.7;
  arm([[0, -0.2, 0], [0.03, H * 0.5, 0.02], [0, H, 0]], 0.3);
  if (v !== 1) arm([[0.1, 1.3, 0], [0.62, 1.36, 0.05], [0.78, 1.8, 0.05], [0.74, 2.5, 0]], 0.17);
  arm([[-0.1, 1.7, 0], [-0.55, 1.75, -0.1], [-0.68, 2.1, -0.1], [-0.66, 2.7 + v * 0.2, -0.06]], 0.15);
  void k;
  return mergeGeometries(parts)!;
}

function car(v: number): THREE.BufferGeometry {
  // Burnt out and half swallowed: nose down, glass gone, doors rusted through.
  const k = new Sculpt({ cell: 0.09, q: 1 }), c = '#ffffff', dk = '#1a1512', o = { k: 0.05, s: 'paint' as const, n: 0.02, f: 2 };
  k.slab(0, [0, 0.5, 0], [2.1, 0.24, 0.84], 0.12, c, o).slab(0, [1.35, 0.68, 0], [0.75, 0.14, 0.76], 0.1, c, o).slab(0, [-1.62, 0.7, 0], [0.5, 0.15, 0.76], 0.1, c, o).slab(0, [-0.25, 1.28, 0], [0.75, 0.07, 0.64], 0.06, tint(c, -0.1), o);
  for (const s of [-1, 1]) {
    k.limb(0, [0.95, 0.76, s * 0.72], [0.42, 1.26, s * 0.62], 0.055, 0.05, c, o).limb(0, [-0.35, 0.72, s * 0.74], [-0.35, 1.26, s * 0.62], 0.05, 0.05, c, o).limb(0, [-1.35, 0.74, s * 0.72], [-0.95, 1.26, s * 0.6], 0.06, 0.05, c, o);
    for (const x of [1.35, -1.35]) {
      k.ell(0, [x, 0.36, s * 0.86], [0.46, 0.44, 0.22], dk, { ...o, cut: true });
      if (rnd(x + s, v) > 0.25) k.rod(0, [x, 0.3, s * 0.62], [x, 0.3, s * 0.86], 0.34, 0.34, '#2a2622', 'rubber', 18).rod(0, [x, 0.3, s * 0.85], [x, 0.3, s * 0.88], 0.19, 0.17, '#6a5a4c', 'metal', 12);
    }
    k.ball(0, [2.06, 0.62, s * 0.56], [0.05, 0.12, 0.14], '#3a3632', 'glass', 10);
  }
  k.block(0, [0.3, 0.72, 0], [1.1, 0.05, 0.62], dk).block(0, [0.1, 0.92, 0.32], [0.09, 0.24, 0.2], '#3a2a20', 'leather').block(0, [0.1, 0.92, -0.32], [0.09, 0.24, 0.2], '#3a2a20', 'leather').block(0, [-0.75, 0.9, 0], [0.09, 0.22, 0.56], '#3a2a20', 'leather').ring(0, [0.55, 0.98, 0.32], 0.16, 0.014, [1, 0.5, 0], '#17181a', 'rubber');
  k.block(0, [2.1, 0.42, 0], [0.06, 0.07, 0.8], '#8a7a6a').block(0, [-2.1, 0.42, 0], [0.06, 0.07, 0.8], '#8a7a6a');
  for (let i = 0; i < 6; i++) k.block(0, [2.09, 0.62, (i - 2.5) * 0.13], [0.02, 0.09, 0.02], '#4a4038');
  const g = k.geometry();
  g.rotateZ(-0.05 - v * 0.03).rotateX(v * 0.05).translate(0, -0.12 - v * 0.05, 0);
  return g;
}

function bones(): THREE.BufferGeometry {
  // The ribs and spine of something big, arching out of the sand.
  const k = new Sculpt({ cell: 0.1, q: 1 }), c = '#ffffff';
  for (let i = 0; i < 9; i++) {
    const x = -1.5 + i * 0.36, r = 0.95 - Math.abs(i - 3.6) * 0.09;
    k.ball(0, [x, r + 0.08, 0], [0.15, 0.13, 0.12], c, 'bone', 9).horn(0, [x, r + 0.14, 0], [x - 0.1, r + 0.42, 0], 0.05, c, [0, 0, 0], 'bone', 2);
    if (i > 0 && i < 8) for (const s of [-1, 1]) if (rnd(i, s + 3) > 0.12) {
      const cut = rnd(i, s + 5) > 0.7 ? 0.5 : 1, pts: V3[] = [];
      for (let q = 0; q <= 5; q++) {
        const a = (q / 5) * 1.9 * cut;
        pts.push([x + q * 0.02, r + 0.05 - (1 - Math.cos(a)) * r * 0.82, s * Math.sin(a) * r * 0.95]);
      }
      k.tube(0, pts, 0.055, 0.022, tint(c, -0.05 * rnd(i, 9)), 'bone', 7);
    }
  }
  return k.geometry();
}

function skull(): THREE.BufferGeometry {
  const k = new Sculpt({ cell: 0.07, q: 1 }), c = '#ffffff', d = '#1a130e', o = { k: 0.09, s: 'bone' as const, n: 0.012, f: 5 };
  k.ell(0, [-0.35, 0.5, 0], [0.62, 0.46, 0.5], c, o).ell(0, [0.35, 0.32, 0], [0.75, 0.24, 0.3], c, o);
  for (const s of [-1, 1]) k.ell(0, [0.06, 0.56, s * 0.36], [0.19, 0.15, 0.13], d, { ...o, k: 0.03, cut: true }).limb(0, [0.2, 0.72, s * 0.3], [-0.2, 0.74, s * 0.42], 0.08, 0.06, c, o).ell(0, [0.96, 0.42, s * 0.1], [0.12, 0.06, 0.06], d, { ...o, k: 0.02, cut: true }).horn(0, [-0.45, 0.72, s * 0.4], [-0.35, 1.5, s * 1.25], 0.15, '#d8c8a0', [-0.35, 0.05, s * 0.3], 'bone', 8);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.horn(0, [0.45 + i * 0.1, 0.16, s * (0.23 - i * 0.018)], [0.46 + i * 0.1, -0.02, s * (0.23 - i * 0.018)], 0.034, '#e8dfc4', [0, 0, 0], 'bone', 2);
  return k.geometry();
}

function small(kind: string): THREE.BufferGeometry {
  const k = new Sculpt({ cell: 0.08, q: 1 }), c = '#ffffff';
  switch (kind) {
    case 'barrel':
      k.rod(0, [0, 0, 0], [0, 0.92, 0], 0.33, 0.33, c, 'paint', 24);
      for (const y of [0.02, 0.31, 0.61, 0.9]) k.ring(0, [0, y, 0], 0.335, 0.016, [0, 1, 0], tint(c, -0.15), 'paint');
      k.rod(0, [0, 0.9, 0], [0, 0.925, 0], 0.3, 0.3, tint(c, -0.3), 'metal', 20).rod(0, [0.16, 0.92, 0], [0.16, 0.95, 0], 0.045, 0.045, '#8a8278', 'metal', 8);
      break;
    case 'crate':
      k.block(0, [0, 0.45, 0], [0.45, 0.42, 0.45], tint(c, -0.2), 'wood');
      for (const s of [-1, 1]) for (const y of [0.06, 0.84]) k.block(0, [0, y, s * 0.46], [0.5, 0.06, 0.03], c, 'wood').block(0, [s * 0.46, y, 0], [0.03, 0.06, 0.5], c, 'wood');
      for (const x of [-1, 1]) for (const z of [-1, 1]) k.block(0, [x * 0.45, 0.45, z * 0.46], [0.05, 0.44, 0.03], c, 'wood');
      break;
    case 'sign':
      k.rod(0, [0, 0, 0], [0.12, 2.6, 0.05], 0.05, 0.045, '#8a8278', 'metal', 8).block(0, [0.13, 2.15, 0.08], [0.72, 0.42, 0.02], c, 'paint', [0, 0, 0.06]).block(0, [0.13, 2.15, 0.105], [0.64, 0.34, 0.004], tint(c, 0.4), 'paint', [0, 0, 0.06]);
      for (let i = 0; i < 3; i++) k.block(0, [0.13 - i * 0.04, 2.3 - i * 0.14, 0.112], [0.45 - i * 0.09, 0.025, 0.003], '#2a2420', 'paint', [0, 0, 0.06]);
      break;
    case 'pipe':
      k.rod(0, [-3, 0.42, 0], [3, 0.42, 0], 0.42, 0.42, c, 'metal', 26);
      for (const x of [-2.9, -0.1, 0.1, 2.9]) k.rod(0, [x - 0.05, 0.42, 0], [x + 0.05, 0.42, 0], 0.53, 0.53, tint(c, -0.15), 'metal', 26);
      for (const x of [-3.01, 3.01]) k.rod(0, [x, 0.42, 0], [x * 1.001, 0.42, 0], 0.36, 0.36, '#0c0a08', 'metal', 20);
      for (let i = 0; i < 10; i++) k.ball(0, [0.16, 0.42 + Math.sin(i * 0.628) * 0.47, Math.cos(i * 0.628) * 0.47], 0.035, '#8a8278', 'metal', 6);
      break;
    case 'spike':
      k.horn(0, [0, -0.1, 0], [0.4, 2.8, 0.1], 0.42, c, [-0.3, 0, 0], 'rock', 7).horn(0, [0.35, -0.1, 0.3], [0.9, 1.4, 0.5], 0.24, c, [-0.1, 0, 0], 'rock', 5);
      break;
    case 'antenna':
      for (let i = 0; i < 3; i++) k.rod(0, [Math.cos(i * 2.09) * 0.8, 0, Math.sin(i * 2.09) * 0.8], [0, 6.5, 0], 0.045, 0.035, c, 'metal', 7);
      for (let y = 1; y < 6; y += 1.1) k.ring(0, [0, y, 0], 0.8 * (1 - y / 6.5), 0.022, [0, 1, 0], c, 'metal');
      k.ell(0, [0.4, 5, 0], [0.16, 0.85, 0.85], c, { k: 0.02, s: 'paint' }).ell(0, [0.56, 5, 0], [0.16, 0.8, 0.8], tint(c, -0.2), { k: 0.02, s: 'paint', cut: true }).rod(0, [0.4, 5, 0], [1, 5, 0], 0.02, 0.02, '#5a5650', 'metal', 5).ball(0, [0, 6.6, 0], 0.08, '#ff4020', 'glow', 8);
      break;
    default: {
      // A dead tree: bark twisting up into bare broken limbs.
      const o = { k: 0.12, s: 'wood' as const, n: 0.05, f: 4 };
      k.limb(0, [0, -0.2, 0], [0.12, 1.7, 0.05], 0.27, 0.17, c, o).limb(0, [0.12, 1.7, 0.05], [-0.1, 3.3, -0.1], 0.17, 0.09, c, o);
      for (let i = 0; i < 5; i++) k.limb(0, [0, 0.1, 0], [Math.cos(i * 1.26) * 0.55, -0.12, Math.sin(i * 1.26) * 0.55], 0.13, 0.05, c, o);
      for (let i = 0; i < 6; i++) {
        const a = i * 2.4, y = 1.5 + i * 0.34, l = 1.25 - i * 0.13, p: V3 = [Math.cos(a) * l * 0.6, y + 0.35, Math.sin(a) * l * 0.6];
        k.tube(0, [[0.05, y, 0], p, [Math.cos(a + 0.3) * l, y + 0.8, Math.sin(a + 0.3) * l]], 0.07, 0.02, c, 'wood', 7).tube(0, [p, [p[0] * 1.35, p[1] + 0.15, p[2] * 1.5]], 0.035, 0.01, c, 'wood', 5);
      }
    }
  }
  return k.geometry();
}

/** Leaves: hundreds of little blades over the outside of a few blobs, lighter toward the top and the light. */
function leaves(blobs: [number, number, number, number][], n: number, size: number, seed: number, droop = 0): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], p = new THREE.Vector3(), d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  let i = 0;
  for (const [bx, by, bz, br] of blobs) for (let q = 0; q < Math.round(n * br * br * 2); q++) {
    i++;
    const u = rnd(i, seed) * 2 - 1, t = rnd(i, seed + 1) * Math.PI * 2, s = Math.sqrt(1 - u * u), r = br * (0.72 + rnd(i, seed + 2) * 0.36);
    d.set(s * Math.cos(t), u, s * Math.sin(t));
    p.set(bx, by, bz).addScaledVector(d, r);
    a.set(rnd(i, seed + 3) - 0.5, rnd(i, seed + 4) - 0.5 - droop, rnd(i, seed + 5) - 0.5).normalize().multiplyScalar(size * (0.7 + rnd(i, seed + 6) * 0.7));
    b.crossVectors(a, d).normalize().multiplyScalar(size * 0.55);
    // Dark inside the crown and beneath it.
    const l = (0.5 + 0.5 * Math.max(0, d.y * 0.6 + 0.5)) * (0.55 + 0.45 * ((r / br - 0.72) / 0.36)) * (0.85 + rnd(i, seed + 7) * 0.3);
    for (const [ka, kb] of [[-1, 0], [0, 1], [1, 0], [-1, 0], [1, 0], [0, -1]]) {
      pos.push(p.x + a.x * ka + b.x * kb, p.y + a.y * ka + b.y * kb, p.z + a.z * ka + b.z * kb);
      nor.push(d.x, d.y * 0.7 + 0.3, d.z);
      col.push(l, l, l * 0.92);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Tree crowns, unit sized: a broadleaf's, a pine's (one metre tall), a bush's. */
export const CROWNS = {
  broadleaf: () => leaves([[0, 0.25, 0, 0.62], [0.42, 0, 0.1, 0.5], [-0.3, 0.02, 0.36, 0.5], [-0.2, -0.04, -0.4, 0.48], [0.12, 0.55, -0.05, 0.38]], 620, 0.075, 3),
  bush: () => leaves([[0, 0, 0, 0.7], [0.45, -0.15, 0.2, 0.5], [-0.35, -0.1, -0.3, 0.5]], 420, 0.09, 13),
  pine: () => leaves(Array.from({ length: 7 }, (_, i): [number, number, number, number] => [Math.sin(i * 2) * 0.03, 0.12 + i * 0.13, Math.cos(i * 2) * 0.03, 0.5 - i * 0.062]).map((b) => b), 620, 0.05, 23, 0.8).scale(1, 0.8, 1).translate(0, 0.1, 0),
};

const cache = new Map<string, THREE.BufferGeometry>();
/** A piece of scenery (one of a few designs of it), sculpted the first time it's wanted. */
export function scenery(kind: string, v: number): THREE.BufferGeometry {
  const n = kind === 'rock' || kind === 'cactus' ? 3 : kind === 'wreckcar' ? 2 : 1, key = kind + (v % n);
  let g = cache.get(key);
  if (!g) cache.set(key, (g = kind === 'rock' ? rock(v % n) : kind === 'cactus' ? cactus(v % n) : kind === 'wreckcar' ? car(v % n) : kind === 'bones' ? bones() : kind === 'skull' ? skull() : small(kind)));
  return g;
}
export const isScenery = (g: THREE.BufferGeometry): boolean => [...cache.values()].includes(g);
/** The colour each is tinted, and which are common. */
export const SCENERY: Record<string, { c: string; share: number; s: number }> = {
  barrel: { c: '#a8583a', share: 0.35, s: 1.1 }, crate: { c: '#8a6a44', share: 0.35, s: 1.1 }, sign: { c: '#a89468', share: 0.4, s: 1.1 }, wreckcar: { c: '#8a5a40', share: 0.22, s: 1.15 }, bones: { c: '#d0c4a4', share: 0.3, s: 1.4 },
  skull: { c: '#d8ccb0', share: 0.18, s: 1.2 }, pipe: { c: '#7c7a76', share: 0.25, s: 1 }, spike: { c: '#4a4042', share: 0.5, s: 1.2 }, cactus: { c: '#5c7448', share: 0.3, s: 1.2 }, antenna: { c: '#8a8882', share: 0.3, s: 1 }, deadtree: { c: '#6a5442', share: 0.5, s: 1.3 },
};
export const sceneryMaterial = (): THREE.Material => surfaceMaterial({ scale: 0.75, bump: 1.6, glow: 1.6, dirt: 0.75, dirtColor: '#9a7a54' });
