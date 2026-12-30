import type * as THREE from 'three';
import { blend, Sculpt, tint, type Kind, type V3 } from '../sculpt/sculpt';
import { surfaceMaterial, type SurfaceMaterial } from '../sculpt/material';
import type { Spec } from './rigs';

/** What the sculpted creatures share: a finished model, its pose, and the parts more than one of them grows. */

export interface Built {
  root: THREE.Group;
  pose: (phase: number, atk: number) => void;
  /** The one mesh it's made of, and what it was sculpted with (its joints). */
  sculpt: Sculpt;
  mesh: THREE.SkinnedMesh;
  /** A two-legged one's joints, by name. */
  man?: ManJoints;
  /** Works on the mesh for about so many milliseconds; true once it's ready to be seen. */
  grow: (ms: number) => boolean;
}

export interface ManJoints {
  /** The muzzle flash of what's in their hands (0 none). */
  flash: number;
  pel: number;
  chest: number;
  head: number;
  jaw: number;
  /** (Collarbone, the turn of the forearm, and the fingers, thumb first, on those who have them.) */
  arms: { sh: number; el: number; ha: number; cl?: number; tw?: number; fing?: number[][] }[];
  legs: { hip: number; kn: number; ft: number; toe?: number }[];
  hipY: number;
  /** A whole skeleton (see human.ts), posed by motion.ts. */
  body?: { spine: number; neck: number };
}

/** Fineness: 0 far off, 1 as usual, 2 close up. */
export type Lod = 0 | 1 | 2;

export const TAU = Math.PI * 2;
let mat: SurfaceMaterial | null = null;
export const creatureMaterial = (): SurfaceMaterial => (mat ??= surfaceMaterial({ scale: 1.5, bump: 1.1, glow: 1.7, dirt: 0.4 }));

export function finish(k: Sculpt, pose: Built['pose']): Built {
  const mesh = k.build(creatureMaterial());
  pose(0, 0);
  return { root: k.root, pose, sculpt: k, mesh, grow: (ms) => k.grow(ms) };
}

export const HORN = '#cbb98f', TOOTH = '#e9dfc2', BONE = '#d6c9a6', GORE = '#6e130f', STEEL = '#8d959e', IRON = '#454a50', RUST = '#7a4a2c', LEATHER = '#3f2b1c', RUBBER = '#17181a';

/** Both sides at once. */
export const SIDES = [-1, 1] as const;

/** A swing up then hard down: 0 at rest, 1 at the top, back through 0 at the blow. */
export const windup = (a: number): number => (a <= 0 ? 0 : a < 0.45 ? Math.sin((a / 0.45) * Math.PI * 0.5) : Math.cos(((a - 0.45) / 0.55) * Math.PI * 0.5));
export const thrust = (a: number): number => Math.sin(Math.min(1, a) * Math.PI);

/** A row of teeth along an arc: `at(u)` gives each root for u from -1 to 1, `dir` which way they point. */
export function teeth(k: Sculpt, b: number, n: number, at: (u: number) => V3, dir: V3, r: number, col = TOOTH): void {
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, p = at(u);
    const l = i === 0 || i === n - 1 ? 1.5 : 0.75 + ((i * 7) % 3) * 0.18;
    k.horn(b, p, [p[0] + dir[0] * l, p[1] + dir[1] * l, p[2] + dir[2] * l], r, col, [0, 0, 0], 'bone', 2);
  }
}

/** Fingers (or claws) off a hand: `n` spread across z, reaching down and curling forward. */
export function claws(k: Sculpt, b: number, c: V3, n: number, len: number, r: number, spread: number, col: string, fwd = 0.5): void {
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) - 0.5 : 0;
    k.horn(b, [c[0], c[1], c[2] + u * spread], [c[0] + len * fwd, c[1] - len * 0.85, c[2] + u * spread * 1.35], r, col, [-len * 0.18, -len * 0.05, 0], 'bone', 3);
  }
}

export const cellFor = (lod: Lod, base: number): number => (lod === 0 ? base * 2.3 : lod === 2 ? base * 0.68 : base);
export const qFor = (lod: Lod): number => (lod === 0 ? 0.45 : lod === 2 ? 1.4 : 1);

/** Skin and gear colours the bodies are painted from. */
export function palette(s: Spec): { skin: string; body: string; dark: string; acc: string; shadow: string } {
  return { skin: s.skin, body: s.body, dark: s.dark, acc: s.accent, shadow: blend(s.dark, '#000000', 0.45) };
}
export { blend, tint, Sculpt, type Kind, type V3 };
