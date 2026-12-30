import * as THREE from 'three';
import type { ManJoints } from '../creature3d/kit';
import type { Act } from '../creature3d/people';
import { surfaceMaterial } from '../sculpt/material';
import { Sculpt, type V3 } from '../sculpt/sculpt';

/**
 * What people hold while they work. Each is made about the place it's gripped: +X runs out past the thumb, -Y the way
 * the fingers point, in the people's own units (1.954 to the metre). In a left hand it's mirrored.
 */
type Where = 'right' | 'left' | 'both';
export interface Tool {
  where: Where;
  make: (k: Sculpt) => void;
}
const STEEL = '#8d959e', DARK = '#22252a', WOOD = '#7a5230', RED = '#b8301c', BRASS = '#c8a04a';
/** A handle lies across the palm at a slant, toward the fingers. */
const A = -0.61, along = (d: number, off = 0): V3 => [Math.cos(A) * d - Math.sin(A) * off, Math.sin(A) * d + Math.cos(A) * off, 0];

const TOOLS: Record<string, Tool> = {
  hammer: { where: 'right', make: (k) => void k.rod(0, along(-0.1), along(0.5), 0.022, 0.018, WOOD, 'wood', 9).block(0, along(0.5, -0.01), [0.045, 0.125, 0.042], DARK, 'metal', [0, 0, A]).rod(0, along(0.5, -0.13), along(0.5, -0.17), 0.045, 0.045, STEEL, 'chrome', 12) },
  spanner: { where: 'right', make: (k) => void k.block(0, [0.17, 0, 0], [0.27, 0.022, 0.012], STEEL, 'chrome').ring(0, [0.48, 0, 0], 0.045, 0.017, [0, 0, 1], STEEL, 'chrome').ring(0, [-0.12, 0, 0], 0.036, 0.013, [0, 0, 1], STEEL, 'chrome') },
  torch: { where: 'right', make: (k) => void k.rod(0, along(-0.14), along(0.12), 0.027, 0.027, DARK, 'rubber', 10).tube(0, [along(0.12), along(0.24, 0.01), along(0.32, -0.06)], 0.014, 0.01, BRASS, 'gold', 8).ball(0, along(0.335, -0.09), [0.014, 0.03, 0.014], '#a8e8ff', 'glow', 8).tube(0, [along(-0.14), along(-0.3, -0.05), [-0.42, 0.02, 0]], 0.013, 0.013, RED, 'rubber', 7) },
  board: {
    where: 'left', make: (k) => {
      // On the palm (which faces -Z here), the clip end past the thumb.
      k.block(0, [0.04, -0.06, -0.03], [0.2, 0.27, 0.008], '#5a4028', 'wood', undefined, 0.02).block(0, [0.04, -0.07, -0.041], [0.175, 0.23, 0.002], '#ded8c6', 'smooth', undefined, 0).block(0, [0.04, 0.185, -0.045], [0.07, 0.02, 0.01], STEEL, 'chrome');
      for (let i = 0; i < 7; i++) k.block(0, [0.03 - (i % 3) * 0.02, 0.1 - i * 0.048, -0.0435], [0.12 - (i % 3) * 0.02, 0.005, 0.001], '#4a5058', 'smooth', undefined, 0);
    },
  },
  pen: { where: 'right', make: (k) => void k.rod(0, [0.1, 0.05, -0.02], [-0.02, -0.12, -0.03], 0.0085, 0.0085, '#2a4a8a', 'paint', 7).rod(0, [-0.02, -0.12, -0.03], [-0.035, -0.14, -0.031], 0.007, 0.002, STEEL, 'chrome', 6) },
  spoon: { where: 'right', make: (k) => void k.rod(0, [-0.09, 0.07, -0.01], [0.05, -0.11, -0.02], 0.007, 0.006, STEEL, 'chrome', 6).ball(0, [0.085, -0.155, -0.022], [0.026, 0.036, 0.01], STEEL, 'chrome', 10) },
  ladle: { where: 'right', make: (k) => void k.rod(0, [0.16, 0, 0], [-0.5, 0, 0], 0.011, 0.011, STEEL, 'chrome', 8).ball(0, [-0.54, 0, 0.02], [0.05, 0.075, 0.075], STEEL, 'chrome', 12) },
  drill: { where: 'right', make: (k) => void k.block(0, [-0.03, 0.0, 0], [0.13, 0.04, 0.035], DARK, 'rubber').block(0, [0.13, -0.14, 0], [0.07, 0.24, 0.065], '#d8a020', 'paint', undefined, 0.12).rod(0, [0.13, -0.38, 0], [0.13, -0.48, 0], 0.05, 0.035, DARK, 'metal', 12).rod(0, [0.13, -0.48, 0], [0.13, -0.82, 0], 0.016, 0.01, STEEL, 'chrome', 8).block(0, [-0.18, -0.02, 0], [0.04, 0.08, 0.055], DARK, 'rubber') },
  nozzle: { where: 'left', make: (k) => void k.rod(0, [0, 0.14, 0], [0, -0.2, 0], 0.033, 0.036, DARK, 'rubber', 12).turned(0, [0, -0.2, 0], [0, -0.46, 0], [[0.04, 0], [0.05, 0.08], [0.095, 0.26]], '#1a1c1e', 'rubber', 16) },
  bottle: { where: 'right', make: (k) => void k.rod(0, [-0.12, -0.02, 0], [-0.62, -0.02, 0], 0.13, 0.13, RED, 'paint', 20).ball(0, [-0.12, -0.02, 0], [0.09, 0.13, 0.13], RED, 'paint', 16).rod(0, [-0.62, -0.02, 0], [-0.65, -0.02, 0], 0.13, 0.12, DARK, 'rubber', 20).rod(0, [-0.06, -0.02, 0], [0.02, -0.02, 0], 0.04, 0.035, BRASS, 'gold', 10).tube(0, [[0.02, 0.12, 0], [0.0, 0, 0], [0.03, -0.16, 0]], 0.018, 0.016, DARK, 'metal', 7).block(0, [-0.38, -0.02, 0.129], [0.12, 0.07, 0.004], '#e8dcc0', 'smooth') },
  dumbbell: {
    where: 'both', make: (k) => {
      k.rod(0, [-0.13, 0, 0], [0.13, 0, 0], 0.02, 0.02, STEEL, 'chrome', 10);
      for (const s of [-1, 1]) k.rod(0, [s * 0.12, 0, 0], [s * 0.22, 0, 0], 0.095, 0.095, DARK, 'rubber', 16).rod(0, [s * 0.22, 0, 0], [s * 0.24, 0, 0], 0.06, 0.06, RED, 'paint', 14);
    },
  },
};
/** The crate they carry between two hands, and the pump's handle, stand on their own. */
const LOOSE: Record<string, (k: Sculpt) => void> = {
  crate: (k) => {
    k.block(0, [0, 0, 0], [0.33, 0.24, 0.36], '#6a5a38', 'paint', undefined, 0.05);
    for (const y of [-1, 1]) for (const s of [-1, 1]) k.block(0, [0, y * 0.225, s * 0.35], [0.345, 0.025, 0.02], '#3a3428', 'metal').block(0, [s * 0.325, y * 0.225, 0], [0.02, 0.025, 0.37], '#3a3428', 'metal');
    k.block(0, [-0.335, 0.03, 0], [0.004, 0.07, 0.13], '#d8c8a0', 'smooth');
    for (const s of [-1, 1]) k.block(0, [0, 0, s * 0.37], [0.09, 0.02, 0.015], DARK, 'rubber');
  },
  lever: (k) => void k.rod(0, [0, 0, 0], [-0.14, 0.3, 0], 0.018, 0.016, STEEL, 'chrome', 10).rod(0, [-0.14, 0.3, -0.21], [-0.14, 0.3, 0.21], 0.02, 0.02, '#8a2a1c', 'rubber', 10).ball(0, [0, 0, 0], 0.035, DARK, 'metal', 10),
};

/** What each job takes in hand. */
export const TOOLS_FOR: Partial<Record<Act, string[]>> = { hammer: ['hammer'], wrench: ['spanner'], weld: ['torch'], clip: ['board', 'pen'], write: ['pen'], eat: ['spoon'], cook: ['ladle'], drill: ['drill'], hose: ['bottle', 'nozzle'], curl: ['dumbbell'], carry: ['crate'], lift: ['crate'] };

const geo = new Map<string, THREE.BufferGeometry>();
function shape(name: string): THREE.BufferGeometry {
  let g = geo.get(name);
  if (!g) {
    const k = new Sculpt({ cell: 0.05, q: 0.9 });
    (TOOLS[name]?.make ?? LOOSE[name])(k);
    geo.set(name, (g = k.geometry()));
  }
  return g;
}
let mat: THREE.Material | null = null;
/** Something to hold (or a crate, or the pump's handle), at its own size. */
export function tool(name: string): THREE.Mesh {
  const m = new THREE.Mesh(shape(name), (mat ??= surfaceMaterial({ scale: 1.5, bump: 0.7, glow: 1.7, dirt: 0.25 })));
  m.receiveShadow = true;
  m.name = name;
  return m;
}
/** Every tool made ready, one at a time: false while there's more to make. */
export function toolsReady(): boolean {
  for (const n of [...Object.keys(TOOLS), ...Object.keys(LOOSE)]) if (!geo.has(n)) return shape(n), false;
  return true;
}

/** Puts what a job needs into someone's hands (`null`: empties them). Gives back what they now hold. */
export function equip(m: ManJoints, joints: THREE.Object3D[], had: THREE.Mesh[], names: readonly string[]): THREE.Mesh[] {
  for (const o of had) o.removeFromParent();
  const out: THREE.Mesh[] = [];
  for (const n of names) {
    const w = TOOLS[n]?.where;
    for (const i of w === 'both' ? [0, 1] : w === 'left' ? [0] : w === 'right' ? [1] : [-1]) {
      const o = tool(n);
      if (i < 0) joints[0].add(o);
      else {
        // Across the palm; a left hand has it the other way about.
        o.position.set(0.012, -0.165, i ? -0.05 : 0.05);
        o.scale.z = i ? 1 : -1;
        joints[m.arms[i].ha].add(o);
      }
      out.push(o);
    }
  }
  return out;
}
