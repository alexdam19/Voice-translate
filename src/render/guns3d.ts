import * as THREE from 'three';
import { homeRarity } from '../shared/turrets';
import { RARITIES, type Rarity } from '../shared/rarity';
import { WEAPONS } from '../shared/weapons';
import { surfaceMaterial } from './sculpt/material';
import { tint, type Sculpt, type V3 } from './sculpt/sculpt';
import { Kit } from './walk3d/kit';

/**
 * Every turret as a model of its own, about two metres long, aimed along +x and standing on y = 0. They all sit on the
 * same ring and yoke, sized to the mount they need; what's in the yoke belongs to that gun alone.
 */

const STEEL = '#8a929a', DARK = '#2a2e33', IRON = '#474d54', BRASS = '#b08a48', COPPER = '#b0683c', RUBBER = '#17181a', BONE = '#d6c9a6', WHITE = '#fff6e0';
const S = [-1, 1] as const, TAU = Math.PI * 2;

/** Points round the barrel line at x, y: angle from the top. */
const round = (x: number, y: number, r: number, a: number): V3 => [x, y + Math.cos(a) * r, Math.sin(a) * r];
/** A barrel with a sleeve, bands and a muzzle, along +x. */
const barrel = (k: Sculpt, x: number, y: number, z: number, len: number, r: number, o: { col?: string; brake?: boolean; bands?: number; bell?: number } = {}): void => {
  const c = o.col ?? STEEL, e = x + len;
  k.turned(0, [x, y, z], [e, y, z], [[0, r * 1.6], [0.22, r * 1.6], [0.25, r * 1.15], [0.93, r], [0.95, r * (o.bell ?? 1.25)], [1, r * (o.bell ?? 1.25)]], c, 'metal', 20).rod(0, [e - 0.02, y, z], [e + 0.004, y, z], r * 0.78, r * 0.78, '#050505', 'smooth', 16);
  for (let i = 0; i < (o.bands ?? 0); i++) k.ring(0, [x + len * (0.32 + i * 0.11), y, z], r * 1.16, r * 0.16, [1, 0, 0], IRON);
  if (o.brake) {
    k.block(0, [e - r * 1.6, y, z], [r * 1.7, r * 1.35, r * 1.6], IRON);
    for (const s of S) for (let i = 0; i < 2; i++) k.block(0, [e - r * (0.8 + i * 1.5), y, z + s * r * 1.6], [r * 0.45, r * 0.85, 0.004], '#050505', 'smooth');
  }
};
/** Coils round a barrel, lit. */
const coils = (k: Sculpt, x0: number, x1: number, y: number, r: number, n: number, col: string, t = 0.018): void => {
  for (let i = 0; i < n; i++) k.ring(0, [x0 + ((x1 - x0) * i) / Math.max(1, n - 1), y, 0], r, t, [1, 0, 0], col, 'glow');
};
/** A tank of something, lying along x or standing. */
const tank = (k: Sculpt, a: V3, b: V3, r: number, col: string, lit?: string): void => {
  k.rod(0, a, b, r, r, col, 'paint', 18).ball(0, a, r, col, 'paint').ball(0, b, r, col, 'paint');
  for (const t of [0.2, 0.8]) k.ring(0, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], r * 1.02, r * 0.1, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], BRASS, 'gold');
  if (lit) k.ring(0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r * 1.01, r * 0.16, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], lit, 'glow');
};
/** A rack of rocket tubes. */
const rack = (k: Sculpt, x: number, y: number, z: number, rows: number, cols: number, r: number, body: string, tip: string, len = 0.7): void => {
  const h = rows * r * 1.25, w = cols * r * 1.25;
  k.block(0, [x, y, z], [len / 2, h + 0.03, w + 0.03], body, 'paint', undefined, 0.08);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const yy = y + (i - (rows - 1) / 2) * r * 2.5, zz = z + (j - (cols - 1) / 2) * r * 2.5;
    k.rod(0, [x + len / 2 - 0.01, yy, zz], [x + len / 2 + 0.03, yy, zz], r * 1.1, r * 1.1, IRON, 'metal', 14).turned(0, [x + len / 2 + 0.01, yy, zz], [x + len / 2 + 0.03 + r * 1.6, yy, zz], [[0, r * 0.9], [0.4, r * 0.8], [0.8, r * 0.4], [1, 0.002]], tip, 'paint', 12);
  }
};
const crystal = (k: Sculpt, c: V3, h: number, r: number, col: string, tilt: V3 = [0, 0, 0]): void => {
  const top: V3 = [c[0] + tilt[0], c[1] + h, c[2] + tilt[2]];
  k.rod(0, c, [(c[0] * 0.35 + top[0] * 0.65), c[1] + h * 0.65, (c[2] * 0.35 + top[2] * 0.65)], r * 0.7, r, col, 'glow', 6).rod(0, [(c[0] * 0.35 + top[0] * 0.65), c[1] + h * 0.65, (c[2] * 0.35 + top[2] * 0.65)], top, r, 0.004, tint(col, 0.3), 'glow', 6);
};
const hose = (k: Sculpt, pts: V3[], r = 0.03, col = RUBBER): void => void k.tube(0, pts, r, r, col, 'rubber', 9);
/** A dish: rings opening forward. */
const dish = (k: Sculpt, x: number, y: number, r: number, depth: number, col: string, lit: string): void => {
  k.turned(0, [x, y, 0], [x + depth, y, 0], [[0, r * 0.2], [0.35, r * 0.6], [0.8, r * 0.95], [1, r], [0.98, r * 0.93], [0.4, r * 0.5], [0.12, 0.02]], col, 'metal', 28).ring(0, [x + depth, y, 0], r, 0.022, [1, 0, 0], BRASS, 'gold').ring(0, [x + depth * 0.75, y, 0], r * 0.72, 0.012, [1, 0, 0], lit, 'glow');
};

interface Look { body: string; lit: string; y: number; w: number }
type Gun = (k: Sculpt, o: Look) => void;

const GUNS: Record<string, Gun> = {
  autocannon: (k, { y }) => {
    for (const s of S) barrel(k, 0.3, y, s * 0.12, 1.15, 0.042, { bands: 2 });
    k.block(0, [0.05, y + 0.3, 0], [0.18, 0.12, 0.13], '#5a6242', 'paint').tube(0, [[0.05, y + 0.18, 0.2], [0.1, y + 0.02, 0.3], [0.2, y, 0.2]], 0.035, 0.035, BRASS, 'gold', 8);
  },
  gatling: (k, { y }) => {
    for (let i = 0; i < 6; i++) {
      const p = round(0.35, y, 0.105, (i / 6) * TAU);
      k.rod(0, p, [1.45, p[1], p[2]], 0.032, 0.032, STEEL, 'metal', 12).rod(0, [1.43, p[1], p[2]], [1.456, p[1], p[2]], 0.02, 0.02, '#050505', 'smooth', 8);
    }
    for (const x of [0.5, 0.95, 1.36]) k.rod(0, [x, y, 0], [x + 0.05, y, 0], 0.155, 0.155, x === 0.95 ? BRASS : IRON, x === 0.95 ? 'gold' : 'metal', 24);
    k.rod(0, [-0.35, y, 0], [0.36, y, 0], 0.19, 0.19, IRON, 'metal', 24).rod(0, [-0.1, y - 0.12, 0.36], [-0.1, y - 0.12, 0.62], 0.21, 0.21, '#5a6242', 'paint', 22);
    k.tube(0, [[-0.1, y + 0.08, 0.5], [0.05, y + 0.26, 0.36], [0.12, y + 0.1, 0.16]], 0.05, 0.05, BRASS, 'gold', 8);
  },
  scattergun: (k, { y }) => {
    for (const s of S) barrel(k, 0.28, y + 0.02, s * 0.12, 0.72, 0.09, { bell: 1.4 });
    k.block(0, [0.62, y - 0.11, 0], [0.24, 0.05, 0.17], '#7a4e2c', 'wood').block(0, [0.0, y + 0.22, 0], [0.28, 0.05, 0.2], BRASS, 'gold');
    for (let i = 0; i < 7; i++) k.rod(0, [-0.25 + i * 0.08, y + 0.05, 0.33], [-0.25 + i * 0.08, y + 0.2, 0.33], 0.03, 0.03, i % 2 ? '#b03020' : '#c8982c', 'paint', 10);
  },
  grenade_launcher: (k, { y }) => {
    barrel(k, 0.42, y + 0.06, 0, 0.62, 0.095, { bell: 1.2, bands: 1 });
    k.rod(0, [0.02, y, 0], [0.42, y, 0], 0.27, 0.27, '#5a6242', 'paint', 26);
    for (let i = 0; i < 6; i++) k.ball(0, round(0.43, y, 0.18, (i / 6) * TAU), 0.062, i ? '#8aa060' : '#050505', 'paint', 12);
    k.ring(0, [0.22, y, 0], 0.275, 0.018, [1, 0, 0], BRASS, 'gold');
  },
  flamethrower: (k, { y, lit }) => {
    k.turned(0, [0.3, y, 0], [1.25, y, 0], [[0, 0.08], [0.6, 0.07], [0.7, 0.13], [1, 0.15]], STEEL, 'metal', 22).ring(0, [1.25, y, 0], 0.15, 0.02, [1, 0, 0], '#3a2a20').ball(0, [1.24, y, 0], [0.04, 0.12, 0.12], lit, 'glow');
    for (let i = 0; i < 5; i++) k.ring(0, [1 + i * 0.05, y, 0], 0.155, 0.012, [1, 0, 0], COPPER, 'gold');
    for (const s of S) {
      tank(k, [-0.55, y + 0.1, s * 0.17], [0, y + 0.1, s * 0.17], 0.15, '#a83224');
      hose(k, [[0.1, y + 0.1, s * 0.17], [0.3, y + 0.22, s * 0.14], [0.55, y + 0.05, s * 0.06]]);
    }
    k.rod(0, [1.12, y - 0.24, 0], [1.24, y - 0.16, 0], 0.03, 0.02, BRASS, 'gold', 10).ball(0, [1.26, y - 0.14, 0], 0.028, WHITE, 'glow');
  },
  mortar: (k, { y }) => {
    k.turned(0, [-0.12, y - 0.24, 0], [0.62, y + 0.85, 0], [[0, 0.2], [0.05, 0.25], [0.22, 0.25], [0.26, 0.2], [0.88, 0.18], [0.92, 0.23], [1, 0.23]], IRON, 'metal', 28).rod(0, [0.6, y + 0.825, 0], [0.625, y + 0.86, 0], 0.165, 0.165, '#050505', 'smooth', 24);
    for (const s of S) k.rod(0, [0.6, y - 0.25, s * 0.28], [0.36, y + 0.42, s * 0.16], 0.03, 0.03, STEEL, 'chrome', 12);
    for (let i = 0; i < 3; i++) k.turned(0, [-0.5, y - 0.28, -0.24 + i * 0.24], [-0.5, y + 0.12, -0.24 + i * 0.24], [[0, 0.05], [0.15, 0.09], [0.6, 0.09], [1, 0.004]], '#6a7046', 'paint', 14);
  },
  main_battery: (k, { y, body }) => {
    k.block(0, [0.05, y, 0], [0.5, 0.26, 0.44], body, 'paint', undefined, 0.3);
    for (const s of S) barrel(k, 0.45, y + 0.02, s * 0.19, 1.5, 0.075, { brake: true, bands: 3 });
    k.block(0, [0.55, y, 0], [0.09, 0.2, 0.36], IRON).rod(0, [-0.2, y + 0.26, -0.2], [-0.2, y + 0.36, -0.2], 0.12, 0.1, IRON, 'metal', 16);
  },
  flak: (k, { y }) => {
    for (const s of S) for (const v of S) barrel(k, 0.25, y + 0.05 + v * 0.1, s * 0.19, 1.2, 0.036, { bell: 1.9 });
    for (const s of S) k.rod(0, [0.0, y + 0.05, s * 0.3], [0.0, y + 0.05, s * 0.44], 0.17, 0.17, '#5a6242', 'paint', 20);
    k.ring(0, [0.5, y + 0.36, 0], 0.12, 0.01, [1, 0, 0], BRASS, 'gold').ring(0, [0.5, y + 0.36, 0], 0.06, 0.007, [1, 0, 0], BRASS, 'gold').rod(0, [0.5, y + 0.15, 0], [0.5, y + 0.3, 0], 0.012, 0.012, BRASS, 'gold', 8);
  },
  point_defense: (k, { y, lit }) => {
    k.turned(0, [0, y + 0.1, 0], [0, y + 0.72, 0], [[0, 0.26], [0.55, 0.26], [0.8, 0.2], [0.95, 0.09], [1, 0.01]], '#dfe2dc', 'paint', 28).ring(0, [0, y + 0.42, 0], 0.262, 0.014, [0, 1, 0], lit, 'glow');
    for (let i = 0; i < 5; i++) {
      const p = round(0.25, y - 0.02, 0.055, (i / 5) * TAU);
      k.rod(0, p, [1.15, p[1], p[2]], 0.02, 0.02, STEEL, 'metal', 10);
    }
    k.rod(0, [0.2, y - 0.02, 0], [0.5, y - 0.02, 0], 0.11, 0.1, IRON, 'metal', 20).rod(0, [0.9, y - 0.02, 0], [0.94, y - 0.02, 0], 0.09, 0.09, IRON, 'metal', 20);
  },
  laser: (k, { y, lit }) => {
    k.block(0, [0.5, y, 0], [0.55, 0.1, 0.12], '#d8d4c4', 'paint', undefined, 0.3).rod(0, [1.02, y, 0], [1.16, y, 0], 0.13, 0.15, IRON, 'metal', 24).rod(0, [1.15, y, 0], [1.168, y, 0], 0.12, 0.12, lit, 'glow', 24).rod(0, [1.168, y, 0], [1.172, y, 0], 0.05, 0.05, WHITE, 'glow', 16);
    for (let i = 0; i < 8; i++) k.block(0, [0.12 + i * 0.09, y + 0.13, 0], [0.012, 0.07, 0.13], STEEL);
    for (const s of S) k.rod(0, [0.0, y - 0.03, s * 0.13], [0.95, y - 0.03, s * 0.13], 0.014, 0.014, lit, 'glow', 8);
  },
  acid_launcher: (k, { y, lit }) => {
    barrel(k, 0.35, y + 0.08, 0, 0.72, 0.1, { col: '#6a7a4a', bell: 1.45 });
    k.ball(0, [-0.12, y + 0.3, 0], 0.27, lit, 'glow', 22).ring(0, [-0.12, y + 0.3, 0], 0.28, 0.028, [0, 1, 0], IRON).ring(0, [-0.12, y + 0.3, 0], 0.28, 0.028, [0, 0, 1], IRON).ring(0, [-0.12, y + 0.3, 0], 0.28, 0.028, [1, 0, 0], IRON);
    hose(k, [[0.05, y + 0.1, 0.2], [0.3, y - 0.1, 0.24], [0.55, y + 0.02, 0.1]], 0.04, '#3a4a22');
    for (let i = 0; i < 3; i++) k.horn(0, [1.02 - i * 0.12, y - 0.02, 0.03 - i * 0.03], [1.02 - i * 0.12, y - 0.14 - i * 0.03, 0.03 - i * 0.03], 0.02, lit, [0, 0, 0], 'glow', 3);
  },
  missile_pod: (k, { y }) => {
    for (const s of S) rack(k, 0.15, y + 0.1, s * 0.36, 2, 2, 0.1, '#6a7046', '#b83a24', 0.95);
    k.block(0, [0.05, y + 0.36, 0], [0.12, 0.1, 0.1], IRON).ball(0, [0.17, y + 0.36, 0], 0.06, '#ff5a3a', 'glow');
  },
  howitzer: (k, { y, body }) => {
    k.block(0, [-0.05, y, 0], [0.42, 0.24, 0.34], body, 'paint', undefined, 0.25).turned(0, [0.2, y + 0.02, 0], [1.7, y + 0.8, 0], [[0, 0.2], [0.3, 0.19], [0.33, 0.135], [0.86, 0.115], [0.88, 0.17], [1, 0.18]], IRON, 'metal', 26).rod(0, [1.68, y + 0.79, 0], [1.705, y + 0.803, 0], 0.13, 0.13, '#050505', 'smooth', 22);
    for (const s of S) k.rod(0, [0.0, y + 0.18, s * 0.14], [0.85, y + 0.6, s * 0.14], 0.045, 0.045, STEEL, 'chrome', 14).rod(0, [-0.4, y - 0.1, s * 0.34], [-0.95, y - 0.5, s * 0.52], 0.06, 0.04, IRON);
  },
  raygun: (k, { y, lit }) => {
    k.ball(0, [0.0, y + 0.02, 0], [0.42, 0.26, 0.26], '#b03a2c', 'paint', 26).turned(0, [0.35, y + 0.02, 0], [1.1, y + 0.02, 0], [[0, 0.13], [0.5, 0.05], [1, 0.03]], STEEL, 'chrome', 20).ball(0, [1.14, y + 0.02, 0], 0.075, lit, 'glow', 18);
    for (let i = 0; i < 4; i++) k.rod(0, [0.5 + i * 0.13, y + 0.02, 0], [0.515 + i * 0.13, y + 0.02, 0], 0.23 - i * 0.04, 0.23 - i * 0.04, BRASS, 'gold', 28);
    k.plate(0, [[-0.4, y + 0.1, 0], [-0.1, y + 0.24, 0], [-0.3, y + 0.55, 0], [-0.55, y + 0.5, 0]], 0.02, '#e8c860', 'gold');
  },
  cryo_blaster: (k, { y, lit }) => {
    k.turned(0, [0.25, y, 0], [1.2, y, 0], [[0, 0.14], [0.3, 0.1], [0.8, 0.08], [0.85, 0.13], [1, 0.1]], '#c8d4da', 'paint', 22).ball(0, [1.19, y, 0], [0.03, 0.08, 0.08], lit, 'glow');
    for (let i = 0; i < 6; i++) k.horn(0, round(1.08, y, 0.09, i * 1.05), round(1.36, y, 0.17, i * 1.05), 0.03, tint(lit, 0.4), [0, 0, 0], 'glass', 3);
    for (const s of S) tank(k, [-0.45, y + 0.16, s * 0.2], [0.1, y + 0.16, s * 0.2], 0.12, '#dfe8ec', lit);
    coils(k, 0.5, 0.85, y, 0.115, 4, lit, 0.014);
  },
  swarm_hive: (k, { y, lit }) => {
    k.rod(0, [-0.2, y + 0.18, 0], [0.5, y + 0.18, 0], 0.44, 0.44, '#c8982c', 'paint', 6).rod(0, [0.48, y + 0.18, 0], [0.53, y + 0.18, 0], 0.42, 0.42, DARK, 'metal', 6);
    for (const [q, r] of [[0, 0], ...Array.from({ length: 6 }, (_, i) => [i, 0.15]), ...Array.from({ length: 12 }, (_, i) => [i / 2, 0.29])]) {
      const p = round(0.52, y + 0.18, r, (q / 6) * TAU);
      k.rod(0, p, [0.56, p[1], p[2]], 0.06, 0.06, '#8a6a1c', 'metal', 6).turned(0, [0.53, p[1], p[2]], [0.64, p[1], p[2]], [[0, 0.04], [0.5, 0.03], [1, 0.003]], lit, 'glow', 8);
    }
  },
  tesla: (k, { y, lit }) => {
    k.turned(0, [0, y - 0.15, 0], [0, y + 1.0, 0], [[0, 0.3], [0.1, 0.3], [0.14, 0.13], [1, 0.1]], '#5a3a2a', 'paint', 24);
    for (let i = 0; i < 16; i++) k.ring(0, [0, y + 0.06 + i * 0.052, 0], 0.14 - i * 0.0018, 0.022, [0, 1, 0], COPPER, 'gold');
    k.ring(0, [0, y + 1.02, 0], 0.27, 0.095, [0, 1, 0], STEEL, 'chrome').ball(0, [0, y + 1.1, 0], 0.13, lit, 'glow', 18);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + 0.3, d = (r: number, h: number, t = 0): V3 => [Math.cos(a + t) * r, y + h, Math.sin(a + t) * r];
      k.tube(0, [d(0.33, 1.02), d(0.44, 1.12, 0.12), d(0.5, 1.0, -0.06), d(0.64, 1.1, 0.1)], 0.012, 0.004, tint(lit, 0.4), 'glow', 5);
    }
  },
  sonic_cannon: (k, { y, lit }) => {
    dish(k, 0.4, y + 0.1, 0.46, 0.42, '#b8b4a4', lit);
    dish(k, 0.55, y + 0.1, 0.25, 0.32, BRASS, lit);
    k.rod(0, [-0.35, y + 0.1, 0], [0.5, y + 0.1, 0], 0.2, 0.17, IRON, 'metal', 24).ball(0, [0.84, y + 0.1, 0], 0.07, lit, 'glow');
    for (let i = 0; i < 5; i++) k.ring(0, [-0.3 + i * 0.13, y + 0.1, 0], 0.205, 0.02, [1, 0, 0], RUBBER, 'rubber');
  },
  plasma_launcher: (k, { y, lit }) => {
    k.ball(0, [0.05, y + 0.12, 0], 0.27, lit, 'glow', 24);
    for (let i = 0; i < 8; i++) k.tube(0, [round(-0.22, y + 0.12, 0.12, i * 0.785), round(0.05, y + 0.12, 0.31, i * 0.785), round(0.36, y + 0.12, 0.17, i * 0.785)], 0.022, 0.022, STEEL, 'chrome', 8);
    for (let i = 0; i < 4; i++) k.tube(0, [round(0.36, y + 0.12, 0.17, i * 1.571 + 0.785), round(0.8, y + 0.12, 0.21, i * 1.571 + 0.785), round(1.2, y + 0.12, 0.11, i * 1.571 + 0.785)], 0.045, 0.02, IRON, 'metal', 10);
    k.rod(0, [0.36, y + 0.12, 0], [1.05, y + 0.12, 0], 0.045, 0.06, tint(lit, 0.45), 'glow', 14).ring(0, [0.38, y + 0.12, 0], 0.19, 0.035, [1, 0, 0], BRASS, 'gold');
  },
  rail_cannon: (k, { y, lit, body }) => {
    k.block(0, [-0.1, y, 0], [0.38, 0.22, 0.28], body, 'paint', undefined, 0.3);
    for (const s of S) k.block(0, [1.05, y + s * 0.1, 0], [0.95, 0.045, 0.07], '#3a4048', 'metal', undefined, 0.3).block(0, [1.05, y + s * 0.052, 0], [0.94, 0.006, 0.04], lit, 'glow');
    for (let i = 0; i < 6; i++) for (const s of S) k.block(0, [0.4 + i * 0.27, y, s * 0.1], [0.045, 0.16, 0.03], BRASS, 'gold');
    for (const s of S) k.rod(0, [-0.4, y + 0.16, s * 0.2], [0.2, y + 0.16, s * 0.2], 0.07, 0.07, COPPER, 'gold', 16);
  },
  soul_reaper: (k, { y, lit }) => {
    k.ball(0, [0.42, y + 0.14, 0], [0.25, 0.24, 0.2], BONE, 'bone', 24).block(0, [0.55, y - 0.08, 0], [0.13, 0.06, 0.12], BONE, 'bone', undefined, 0.3);
    for (const s of S) k.ball(0, [0.6, y + 0.15, s * 0.085], [0.05, 0.065, 0.055], '#0a0610', 'smooth').ball(0, [0.63, y + 0.15, s * 0.085], 0.03, lit, 'glow').horn(0, [0.32, y + 0.28, s * 0.15], [0.05, y + 0.68, s * 0.42], 0.06, '#3a3040', [-0.1, 0.05, 0.1], 'bone', 7);
    for (let i = 0; i < 5; i++) k.block(0, [0.66, y - 0.02, -0.08 + i * 0.04], [0.012, 0.035, 0.013], BONE, 'bone');
    k.rod(0, [0.5, y - 0.03, 0], [0.98, y - 0.03, 0], 0.035, 0.05, '#2a2430', 'metal', 14).ball(0, [0.98, y - 0.03, 0], 0.045, lit, 'glow');
    k.plate(0, [[-0.45, y + 0.5, 0], [0.1, y + 0.78, 0], [0.7, y + 0.62, 0], [0.12, y + 0.66, 0], [-0.4, y + 0.4, 0]], 0.02, STEEL, 'chrome').rod(0, [-0.42, y - 0.3, 0], [-0.42, y + 0.52, 0], 0.025, 0.025, '#3a2a20', 'wood', 10);
  },
  hornet_nest: (k, { y, body }) => {
    k.block(0, [0.35, y - 0.08, 0], [1.0, 0.05, 0.3], IRON).block(0, [0.35, y - 0.025, 0], [0.98, 0.008, 0.05], '#e8c860', 'paint');
    const jet = (x: number, yy: number, z: number, s: number): void => {
      k.turned(0, [x - 0.3 * s, yy, z], [x + 0.42 * s, yy, z], [[0, 0.06 * s], [0.4, 0.075 * s], [0.75, 0.05 * s], [1, 0.004]], '#c8982c', 'paint', 14).ball(0, [x + 0.12 * s, yy + 0.06 * s, z], [0.1 * s, 0.045 * s, 0.04 * s], '#1a2a38', 'glass').ball(0, [x - 0.3 * s, yy, z], 0.05 * s, '#ff8a2a', 'glow');
      for (const q of S) k.plate(0, [[x + 0.1 * s, yy, z + q * 0.05 * s], [x - 0.22 * s, yy, z + q * 0.36 * s], [x - 0.3 * s, yy, z + q * 0.36 * s], [x - 0.2 * s, yy, z + q * 0.05 * s]], 0.014, '#2a2620', 'paint').plate(0, [[x - 0.16 * s, yy + 0.05 * s, z + q * 0.05 * s], [x - 0.3 * s, yy + 0.24 * s, z + q * 0.1 * s], [x - 0.36 * s, yy + 0.24 * s, z + q * 0.1 * s], [x - 0.3 * s, yy + 0.04 * s, z + q * 0.05 * s]], 0.012, '#2a2620', 'paint');
    };
    jet(0.85, y + 0.08, 0, 1);
    k.block(0, [-0.35, y + 0.2, 0], [0.24, 0.24, 0.4], body, 'paint', undefined, 0.2);
    for (const s of S) jet(-0.02, y + 0.26, s * 0.24, 0.55);
  },
  dragons_breath: (k, { y, lit }) => {
    const c = '#8a2a1c';
    k.turned(0, [-0.2, y + 0.05, 0], [0.7, y + 0.12, 0], [[0, 0.16], [0.5, 0.19], [1, 0.17]], c, 'scale', 22).block(0, [0.92, y + 0.22, 0], [0.32, 0.07, 0.14], c, 'scale', [0, 0, 0.12], 0.4).block(0, [0.88, y - 0.06, 0], [0.28, 0.045, 0.12], tint(c, -0.3), 'scale', [0, 0, -0.22], 0.4).ball(0, [0.72, y + 0.08, 0], [0.16, 0.1, 0.1], lit, 'glow');
    for (const s of S) {
      k.ball(0, [0.84, y + 0.31, s * 0.1], 0.04, '#ffd23f', 'glow').horn(0, [0.62, y + 0.28, s * 0.1], [0.1, y + 0.6, s * 0.26], 0.06, BONE, [-0.06, 0.12, 0.04], 'bone', 8).ball(0, [1.2, y + 0.32, s * 0.05], 0.022, '#1a0a08', 'smooth');
      for (let i = 0; i < 5; i++) k.horn(0, [1.2 - i * 0.1, y + 0.18, s * 0.12], [1.21 - i * 0.1, y + 0.08, s * 0.12], 0.016, WHITE, [0, 0, 0], 'bone', 3);
    }
    for (let i = 0; i < 5; i++) k.horn(0, [0.5 - i * 0.15, y + 0.27 - i * 0.012, 0], [0.38 - i * 0.15, y + 0.42 - i * 0.02, 0], 0.045, '#3a1410', [0, 0, 0], 'bone', 4);
    tank(k, [-0.5, y + 0.05, -0.2], [-0.5, y + 0.05, 0.2], 0.16, '#3a2a28', lit);
  },
  kraken: (k, { y, lit }) => {
    const c = '#3c3466';
    barrel(k, 0.2, y + 0.1, 0, 0.78, 0.15, { col: '#4a4660', bell: 1.35 });
    k.ball(0, [-0.12, y + 0.24, 0], [0.34, 0.3, 0.28], c, 'skin', 26);
    for (const s of S) k.ball(0, [0.1, y + 0.34, s * 0.2], 0.065, '#ffd23f', 'glow').ball(0, [0.15, y + 0.34, s * 0.215], [0.02, 0.045, 0.015], '#050505', 'smooth');
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9, p = (x: number, r: number, t = 0): V3 => round(x, y + 0.1, r, a + t);
      k.tube(0, [p(0.05, 0.22), p(0.4, 0.25, 0.4), p(0.75, 0.22, 0.9), p(1.02, 0.3, 1.2), p(1.12, 0.4, 1.0)], 0.055, 0.012, tint(c, i % 2 ? 0.1 : -0.1), 'skin', 9).ball(0, p(0.75, 0.265, 0.9), 0.022, lit, 'glow', 8);
    }
  },
  ray_rail: (k, { y, lit, body }) => {
    k.block(0, [-0.1, y + 0.04, 0], [0.4, 0.26, 0.38], body, 'paint', undefined, 0.3);
    for (const s of S) k.block(0, [1.0, y + 0.04 + s * 0.08, 0.2], [0.85, 0.036, 0.055], '#3a4048', 'metal', undefined, 0.3);
    k.block(0, [1.0, y + 0.04, 0.2], [0.84, 0.014, 0.02], lit, 'glow').turned(0, [0.25, y + 0.04, -0.2], [1.35, y + 0.04, -0.2], [[0, 0.12], [0.5, 0.055], [1, 0.035]], STEEL, 'chrome', 18).ball(0, [1.4, y + 0.04, -0.2], 0.07, '#69f0ae', 'glow', 16);
    for (let i = 0; i < 4; i++) k.rod(0, [0.55 + i * 0.16, y + 0.04, -0.2], [0.565 + i * 0.16, y + 0.04, -0.2], 0.17 - i * 0.025, 0.17 - i * 0.025, '#69f0ae', 'glow', 22).block(0, [0.4 + i * 0.36, y + 0.04, 0.28], [0.04, 0.13, 0.025], BRASS, 'gold');
  },
  storm_spire: (k, { y, lit }) => {
    for (let i = 0; i < 4; i++) {
      const a = i * 1.571 + 0.785, p = (r: number, h: number): V3 => [Math.cos(a) * r, y + h, Math.sin(a) * r];
      k.rod(0, p(0.42, -0.2), p(0.08, 1.35), 0.04, 0.022, IRON, 'metal', 10);
      for (let j = 0; j < 4; j++) k.rod(0, p(0.42 - j * 0.085, -0.2 + j * 0.39), [Math.cos(a + 1.571) * (0.42 - (j + 1) * 0.085), y - 0.2 + (j + 1) * 0.39, Math.sin(a + 1.571) * (0.42 - (j + 1) * 0.085)], 0.014, 0.014, STEEL, 'metal', 6);
    }
    for (let i = 0; i < 4; i++) k.ring(0, [0, y + 0.25 + i * 0.3, 0], 0.3 - i * 0.05, 0.024, [0, 1, 0], lit, 'glow');
    k.rod(0, [0, y + 1.3, 0], [0, y + 1.75, 0], 0.03, 0.004, BRASS, 'gold', 10).ball(0, [0, y + 1.4, 0], 0.1, lit, 'glow', 18);
  },
  maw: (k, { y }) => {
    k.turned(0, [0.15, y, 0], [0.85, y, 0], [[0, 0.22], [0.6, 0.32], [1, 0.4], [0.98, 0.34], [0.5, 0.22]], '#6a3a30', 'paint', 26).rod(0, [0.5, y, 0], [0.52, y, 0], 0.3, 0.3, '#1a0806', 'smooth', 24);
    for (const [r, n, x] of [[0.35, 12, 0.84], [0.25, 9, 0.7]] as const) for (let i = 0; i < n; i++) k.horn(0, round(x, y, r, (i / n) * TAU), round(x + 0.16, y, r * 0.55, (i / n) * TAU), 0.05, BONE, [0, 0, 0], 'bone', 4);
    k.ball(0, [0.6, y, 0], 0.1, '#ff5a2a', 'glow');
    for (let i = 0; i < 6; i++) k.rod(0, round(-0.2, y, 0.17, i * 1.047), round(0.3, y, 0.26, i * 1.047), 0.035, 0.035, STEEL, 'chrome', 10);
  },
  hydra: (k, { y, lit }) => {
    k.ball(0, [-0.05, y + 0.08, 0], [0.34, 0.26, 0.34], '#3a5240', 'scale', 24);
    for (let i = 0; i < 8; i++) {
      const u = (i % 4) - 1.5, v = i < 4 ? 0 : 1, z = u * 0.24, h = v * 0.36 + 0.02 + Math.abs(u) * 0.03, e: V3 = [0.92 - v * 0.2 - Math.abs(u) * 0.06, y + h, z * 1.35];
      k.tube(0, [[0.05, y + 0.1 + v * 0.12, z * 0.5], [0.4, y + h + 0.1, z], [e[0] - 0.1, e[1] + 0.02, e[2]]], 0.07, 0.055, '#46644c', 'scale', 10).rod(0, [e[0] - 0.12, e[1], e[2]], [e[0] + 0.12, e[1], e[2]], 0.082, 0.09, '#2c3e30', 'paint', 14).turned(0, [e[0] + 0.1, e[1], e[2]], [e[0] + 0.26, e[1], e[2]], [[0, 0.068], [0.5, 0.05], [1, 0.004]], '#c83a20', 'paint', 12);
      for (const s of S) k.ball(0, [e[0] + 0.02, e[1] + 0.07, e[2] + s * 0.05], 0.02, lit, 'glow', 8);
    }
  },
  thunderhead: (k, { y, lit }) => {
    k.block(0, [0, y + 0.2, 0], [0.34, 0.4, 0.34], '#2c3644', 'paint', undefined, 0.12);
    for (const s of S) k.block(0, [0, y + 0.2, s * 0.342], [0.24, 0.3, 0.006], tint(lit, -0.55), 'glow').tube(0, [[-0.1, y + 0.46, s * 0.352], [0.05, y + 0.28, s * 0.352], [-0.04, y + 0.22, s * 0.352], [0.1, y - 0.04, s * 0.352]], 0.014, 0.008, WHITE, 'glow', 5);
    for (const x of S) for (const z of S) {
      k.rod(0, [x * 0.24, y + 0.6, z * 0.24], [x * 0.3, y + 0.95, z * 0.3], 0.05, 0.035, COPPER, 'gold', 14).ball(0, [x * 0.31, y + 1.0, z * 0.31], 0.085, lit, 'glow', 16);
      for (let i = 0; i < 4; i++) k.ring(0, [x * (0.25 + i * 0.014), y + 0.66 + i * 0.07, z * (0.25 + i * 0.014)], 0.06, 0.013, [0, 1, 0], IRON);
      k.tube(0, [[x * 0.31, y + 1.0, z * 0.31], [x * 0.1, y + 1.12, z * 0.2], [x * 0.12, y + 0.98, z * 0.05], [0, y + 1.08, 0]], 0.014, 0.01, WHITE, 'glow', 5);
    }
  },
  chrono_cannon: (k, { y, lit }) => {
    barrel(k, 0.25, y + 0.06, 0, 0.95, 0.085, { col: BRASS, bands: 3, bell: 1.6 });
    k.rod(0, [0.1, y + 0.06, 0], [0.16, y + 0.06, 0], 0.42, 0.42, BRASS, 'gold', 36).rod(0, [0.155, y + 0.06, 0], [0.17, y + 0.06, 0], 0.36, 0.36, '#e8dcc0', 'smooth', 36);
    for (let i = 0; i < 12; i++) k.block(0, round(0.172, y + 0.06, 0.31, i * 0.5236), [0.004, i % 3 ? 0.02 : 0.04, 0.01], '#1a1a1a', 'smooth', [i * 0.5236, 0, 0], 0);
    k.block(0, [0.18, y + 0.19, 0.0], [0.004, 0.13, 0.012], lit, 'glow').block(0, [0.18, y + 0.06, 0.12], [0.004, 0.012, 0.12], lit, 'glow');
    for (let i = 0; i < 16; i++) k.block(0, round(0.05, y + 0.06, 0.45, i * 0.3927), [0.03, 0.04, 0.03], '#8a6a34', 'gold', [i * 0.3927, 0, 0]);
    k.rod(0, [-0.02, y + 0.06, 0], [0.08, y + 0.06, 0], 0.42, 0.42, '#7a5c2c', 'gold', 32).ring(0, [0.7, y + 0.06, 0], 0.24, 0.016, [1, 0.35, 0], lit, 'glow').ring(0, [0.85, y + 0.06, 0], 0.2, 0.014, [1, -0.3, 0.3], lit, 'glow');
  },
  arcane_orb: (k, { y, lit }) => {
    k.ball(0, [0.25, y + 0.55, 0], 0.26, lit, 'glow', 26).ring(0, [0.25, y + 0.55, 0], 0.38, 0.02, [0, 1, 0.3], BRASS, 'gold').ring(0, [0.25, y + 0.55, 0], 0.43, 0.018, [1, 0.3, 0], BRASS, 'gold').ring(0, [0.25, y + 0.55, 0], 0.48, 0.016, [0.3, 0.4, 1], BRASS, 'gold');
    for (let i = 0; i < 4; i++) {
      const a = i * 1.571 + 0.785, p = (r: number, h: number): V3 => [0.25 + Math.cos(a) * r, y + h, Math.sin(a) * r];
      k.horn(0, p(0.2, -0.15), p(0.36, 0.42), 0.075, '#3a2c50', [Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16], 'bone', 8);
      crystal(k, p(0.42, -0.12), 0.26, 0.045, tint(lit, -0.15));
    }
  },
  gravity_cannon: (k, { y, lit }) => {
    k.block(0, [-0.15, y + 0.05, 0], [0.32, 0.26, 0.34], '#2a2434', 'paint', undefined, 0.3);
    for (let i = 0; i < 3; i++) k.ring(0, [0.45 + i * 0.32, y + 0.05, 0], 0.34 - i * 0.06, 0.05, [1, 0, 0], '#4a4456').ring(0, [0.45 + i * 0.32, y + 0.05, 0], 0.285 - i * 0.06, 0.016, [1, 0, 0], lit, 'glow');
    for (let i = 0; i < 4; i++) k.rod(0, round(0.1, y + 0.05, 0.34, i * 1.571 + 0.785), round(1.2, y + 0.05, 0.22, i * 1.571 + 0.785), 0.035, 0.025, STEEL, 'metal', 12);
    k.ball(0, [0.77, y + 0.05, 0], 0.13, '#08020c', 'smooth', 24).ring(0, [0.77, y + 0.05, 0], 0.17, 0.014, [0.3, 1, 0.2], tint(lit, 0.4), 'glow').ring(0, [0.77, y + 0.05, 0], 0.21, 0.008, [0.3, 1, 0.2], lit, 'glow');
  },
  phoenix_launcher: (k, { y, lit }) => {
    k.turned(0, [-0.2, y + 0.1, 0], [0.75, y + 0.3, 0], [[0, 0.1], [0.4, 0.22], [0.75, 0.13], [1, 0.1]], '#b8641c', 'gold', 22).ball(0, [0.86, y + 0.36, 0], [0.16, 0.12, 0.1], '#c8781c', 'gold', 18).horn(0, [0.97, y + 0.37, 0], [1.2, y + 0.28, 0], 0.06, '#ffd23f', [0, 0.06, 0], 'gold', 6);
    for (const s of S) {
      k.ball(0, [0.93, y + 0.4, s * 0.075], 0.026, WHITE, 'glow');
      for (let i = 0; i < 7; i++) k.plate(0, [[0.35 - i * 0.05, y + 0.22, s * 0.16], [0.25 - i * 0.12, y + 0.95 - i * 0.12, s * (0.4 + i * 0.07)], [0.12 - i * 0.12, y + 0.93 - i * 0.12, s * (0.42 + i * 0.07)], [0.2 - i * 0.06, y + 0.2, s * 0.16]], 0.016, i % 2 ? lit : '#ffb02a', i % 2 ? 'glow' : 'gold');
    }
    for (let i = 0; i < 5; i++) k.horn(0, [-0.18, y + 0.1, (i - 2) * 0.04], [-0.75, y + 0.05 + (i % 2) * 0.16, (i - 2) * 0.17], 0.04, i % 2 ? '#ffd23f' : lit, [0, 0.1, 0], 'glow', 6);
    for (let i = 0; i < 3; i++) k.horn(0, [0.82 - i * 0.05, y + 0.45, 0], [0.62 - i * 0.1, y + 0.66 - i * 0.04, 0], 0.025, lit, [0, 0, 0], 'glow', 4);
  },
  sunspear: (k, { y, lit }) => {
    k.rod(0, [0.1, y + 0.08, 0], [1.6, y + 0.08, 0], 0.05, 0.035, '#e8c050', 'gold', 18).turned(0, [1.5, y + 0.08, 0], [2.0, y + 0.08, 0], [[0, 0.04], [0.25, 0.1], [1, 0.003]], tint(lit, 0.3), 'glow', 8);
    k.rod(0, [0.2, y + 0.08, 0], [0.26, y + 0.08, 0], 0.27, 0.27, '#e8c050', 'gold', 32).ball(0, [0.27, y + 0.08, 0], [0.05, 0.2, 0.2], lit, 'glow', 24);
    for (let i = 0; i < 16; i++) k.horn(0, round(0.22, y + 0.08, 0.26, i * 0.3927), round(0.3, y + 0.08, i % 2 ? 0.44 : 0.62, i * 0.3927), 0.045, i % 2 ? lit : '#e8c050', [0, 0, 0], i % 2 ? 'glow' : 'gold', 4);
    coils(k, 0.6, 1.35, y + 0.08, 0.085, 5, lit, 0.016);
  },
  stormcaller: (k, { y, lit }) => {
    k.rod(0, [-0.05, y - 0.2, 0], [-0.05, y + 1.05, 0], 0.055, 0.055, '#5a3a24', 'wood', 14).block(0, [0.02, y + 1.2, 0], [0.5, 0.2, 0.22], '#8a94a0', 'metal', undefined, 0.35);
    for (const s of S) k.block(0, [0.02 + s * 0.44, y + 1.2, 0], [0.09, 0.225, 0.245], BRASS, 'gold', undefined, 0.3).block(0, [0.02, y + 1.2, s * 0.222], [0.3, 0.1, 0.006], lit, 'glow');
    for (let i = 0; i < 6; i++) k.ring(0, [-0.05, y + 0.05 + i * 0.13, 0], 0.062, 0.014, [0, 1, 0], i % 2 ? lit : BRASS, i % 2 ? 'glow' : 'gold');
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047, p = (r: number, h: number): V3 => [Math.cos(a) * r, y + h, Math.sin(a) * r];
      k.tube(0, [p(0.3, 1.05), p(0.5, 0.8), p(0.42, 0.6), p(0.62, 0.3), p(0.54, 0.12)], 0.018, 0.005, tint(lit, 0.45), 'glow', 5);
    }
  },
  oblivion: (k, { y, lit }) => {
    k.turned(0, [-0.15, y - 0.25, 0], [0.62, y + 0.85, 0], [[0, 0.3], [0.12, 0.36], [0.4, 0.34], [0.8, 0.28], [0.86, 0.38], [1, 0.4]], '#1c1824', 'metal', 30).rod(0, [0.6, y + 0.82, 0], [0.625, y + 0.857, 0], 0.3, 0.3, lit, 'glow', 28).rod(0, [0.622, y + 0.853, 0], [0.63, y + 0.863, 0], 0.16, 0.16, WHITE, 'glow', 22);
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785, ax: V3 = [0.573, 0.819, 0], u = (r: number, t: number): V3 => [-0.15 + 0.77 * t - Math.cos(a) * r * ax[1], y - 0.25 + 1.1 * t + Math.cos(a) * r * ax[0], Math.sin(a) * r];
      k.horn(0, u(0.36, 0.9), u(0.52, 1.18), 0.06, '#0c0a10', [0, 0, 0], 'bone', 5).tube(0, [u(0.36, 0.15), u(0.35, 0.45), u(0.3, 0.78)], 0.014, 0.014, lit, 'glow', 6);
    }
  },
  starfall: (k, { y, lit }) => {
    dish(k, 0.05, y + 0.4, 0.62, 0.32, '#2c3458', lit);
    k.rod(0, [0.1, y + 0.4, 0], [0.78, y + 0.4, 0], 0.03, 0.02, BRASS, 'gold', 12).ball(0, [0.82, y + 0.4, 0], 0.13, lit, 'glow', 20);
    for (let i = 0; i < 5; i++) k.horn(0, round(0.82, y + 0.4, 0.1, i * 1.257), round(0.82, y + 0.4, 0.3, i * 1.257), 0.05, WHITE, [0, 0, 0], 'glow', 3).rod(0, round(0.36, y + 0.4, 0.6, i * 1.257 + 0.6), round(0.8, y + 0.4, 0.06, i * 1.257 + 0.6), 0.012, 0.012, BRASS, 'gold', 6);
    for (let i = 0; i < 26; i++) {
      const r = 0.15 + 0.42 * ((i * 0.618) % 1);
      k.ball(0, round(0.09 + r * r * 0.7, y + 0.4, r, i * 2.4), 0.011 + 0.008 * (i % 3), i % 4 ? WHITE : lit, 'glow', 6);
    }
  },
  void_lance: (k, { y, lit }) => {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094;
      k.tube(0, [round(-0.1, y + 0.08, 0.16, a), round(0.35, y + 0.08, 0.3, a + 0.2), round(1.1, y + 0.08, 0.15, a + 0.5), round(1.95, y + 0.08, 0.03, a + 0.8)], 0.08, 0.008, '#120e1c', 'chitin', 12).tube(0, [round(0.0, y + 0.08, 0.27, a), round(0.35, y + 0.08, 0.375, a + 0.2), round(1.05, y + 0.08, 0.2, a + 0.5)], 0.012, 0.006, lit, 'glow', 6);
    }
    k.rod(0, [0.2, y + 0.08, 0], [1.9, y + 0.08, 0], 0.045, 0.006, tint(lit, 0.35), 'glow', 12).ball(0, [0.3, y + 0.08, 0], 0.15, '#04020a', 'smooth', 24);
    for (const r of [0.19, 0.23]) k.ring(0, [0.3, y + 0.08, 0], r, 0.01, [0.6, 1, r * 2], tint(lit, 0.4), 'glow');
    for (let i = 0; i < 4; i++) crystal(k, [-0.3 + i * 0.05, y + 0.12, -0.24 + i * 0.16], 0.3 + (i % 2) * 0.14, 0.05, tint(lit, 0.05), [-0.12, 0, (i - 1.5) * 0.06]);
  },
};

const PAINT: Record<string, string> = { ballistic: '#6a7048', artillery: '#75684c', missile: '#6a7048', energy: '#5a646c', defense: '#5c6e78', chemical: '#7a5a34', arcane: '#4a3c5c' };

function make(key: string): THREE.BufferGeometry {
  const d = WEAPONS[key], r = homeRarity(key), k = new Kit({ cell: 0.055, q: 1 });
  const w = d.size === 'heavy' ? 0.62 : d.size === 'medium' ? 0.54 : 0.44, body = PAINT[d.family], trim = RARITIES[r].color, y = 0.72;
  // The ring it turns on, bolted down; the yoke that holds it; its tier in light round the collar.
  k.rod(0, [0, 0, 0], [0, 0.1, 0], w + 0.1, w + 0.06, IRON, 'metal', 40).rod(0, [0, 0.1, 0], [0, 0.17, 0], w, w * 0.96, DARK, 'metal', 40).ring(0, [0, 0.135, 0], w + 0.005, 0.016, [0, 1, 0], trim, 'glow').turned(0, [0, 0.17, 0], [0, 0.36, 0], [[0, w * 0.86], [0.35, w * 0.8], [1, w * 0.52]], body, 'paint', 32);
  for (let i = 0; i < 12; i++) k.rod(0, [Math.cos(i * 0.5236) * (w + 0.05), 0.09, Math.sin(i * 0.5236) * (w + 0.05)], [Math.cos(i * 0.5236) * (w + 0.05), 0.125, Math.sin(i * 0.5236) * (w + 0.05)], 0.022, 0.02, STEEL, 'metal', 6);
  for (const s of S) k.block(0, [-0.05, 0.52, s * w * 0.78], [w * 0.4, 0.22, 0.045], body, 'paint', [0, 0, 0.1], 0.35).rod(0, [-0.02, y - 0.06, s * w * 0.68], [-0.02, y - 0.06, s * (w * 0.78 + 0.09)], 0.09, 0.09, r >= 3 ? BRASS : STEEL, r >= 3 ? 'gold' : 'metal', 20);
  k.rod(0, [-0.02, 0.34, 0], [-0.02, y - 0.1, 0], w * 0.42, w * 0.32, IRON, 'metal', 24).block(0, [-0.06, y - 0.07, 0], [w * 0.55, 0.13, w * 0.6], body, 'paint', undefined, 0.3);
  // Finer guns are finished finer: brass beading, then a crown of lights.
  if (r >= 2) k.ring(0, [0, 0.37, 0], w * 0.53, 0.018, [0, 1, 0], BRASS, 'gold');
  if (r >= 4) for (let i = 0; i < 8; i++) k.horn(0, [Math.cos(i * 0.785 + 0.39) * w * 0.9, 0.16, Math.sin(i * 0.785 + 0.39) * w * 0.9], [Math.cos(i * 0.785 + 0.39) * (w + 0.02), 0.36, Math.sin(i * 0.785 + 0.39) * (w + 0.02)], 0.035, r === 5 ? trim : BRASS, [0, 0, 0], r === 5 ? 'glow' : 'gold', 4);
  GUNS[key](k, { body, lit: d.color, y, w });
  return k.geometry();
}

export const hasGun = (key: string): boolean => key in GUNS;
const geos = new Map<string, THREE.BufferGeometry>();
export function gunGeometry(key: string): THREE.BufferGeometry {
  let g = geos.get(key);
  if (!g) geos.set(key, (g = make(key)));
  return g;
}
export const gunMaterial = (): THREE.Material => surfaceMaterial({ scale: 1.4, bump: 0.8, glow: 0.95, dirt: 0.14 });

/** A small studio for turrets on their own: the reveal's turning model, and the pictures in the collection. */
export class GunStudio {
  readonly canvas = document.createElement('canvas');
  private r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
  private rim = new THREE.PointLight('#ffffff', 0, 9, 1.4);
  private gun: THREE.Mesh;

  constructor() {
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.15;
    this.r.shadowMap.enabled = true;
    const box = new THREE.Scene(), lamp = (c: string, i: number, x: number, y: number, z: number, s: number): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) }));
      m.position.set(x, y, z);
      box.add(m);
    };
    box.background = new THREE.Color('#1a1c22');
    lamp('#ffd8a0', 9, 5, 6, 5, 5);
    lamp('#90b8ff', 5, -7, 3, -4, 5);
    lamp('#ffffff', 5, 0, 9, 0, 6);
    lamp('#ffe8d0', 3, 0, 1, 9, 5);
    const pm = new THREE.PMREMGenerator(this.r);
    this.scene.environment = pm.fromScene(box, 0.04).texture;
    pm.dispose();
    const key = new THREE.DirectionalLight('#ffe0b0', 2.6);
    key.position.set(3, 5, 3.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0015;
    key.shadow.normalBias = 0.02;
    Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 1, far: 12 });
    this.rim.position.set(-2.2, 1.8, -2.4);
    this.gun = new THREE.Mesh(new THREE.BufferGeometry(), gunMaterial());
    this.gun.castShadow = this.gun.receiveShadow = true;
    this.scene.add(key, this.rim, this.gun);
  }

  /** Draws one at an angle, lit from behind in a colour. `dark` leaves only its outline. */
  draw(key: string, w: number, h: number, yaw: number, rarity: Rarity, dark = false, lift = 0, centre = false): void {
    this.r.setPixelRatio(1);
    this.r.setSize(w, h, false);
    const g = gunGeometry(key), b = (g.computeBoundingBox(), g.boundingBox!);
    this.gun.geometry = g;
    this.gun.rotation.y = yaw;
    this.gun.position.y = lift;
    this.gun.visible = true;
    this.rim.color.set(RARITIES[rarity].color);
    this.rim.intensity = dark ? 0 : 26;
    const mid = centre ? ((b.max.x + b.min.x) / 2) * Math.cos(yaw) : 0;
    const top = b.max.y, reach = centre ? Math.max(((b.max.x - b.min.x) / 2) * 0.95, 0.75) : Math.max(b.max.x, -b.min.x, 0.75), aspect = w / h, d = Math.max(top * 0.75, (reach * 1.12) / Math.max(0.6, aspect)) / Math.tan((15 * Math.PI) / 180);
    this.cam.aspect = aspect;
    this.cam.position.set(mid, top * 0.5 + d * 0.32, d);
    this.cam.lookAt(mid, top * 0.47, 0);
    this.cam.updateProjectionMatrix();
    this.r.toneMappingExposure = dark ? 0.0 : 1.15;
    this.r.render(this.scene, this.cam);
  }
}

let studio: GunStudio | null | undefined;
export function gunStudio(): GunStudio | null {
  if (studio === undefined) {
    try {
      studio = new GunStudio();
    } catch {
      studio = null;
    }
  }
  return studio;
}

const pics = new Map<string, string>();
/** A picture of a turret (or its shape alone, when it hasn't been found), drawn once; null while the budget's spent. */
export function gunPicture(key: string, rarity: Rarity, dark: boolean, make = true): string | null {
  const id = `${key}|${rarity}|${dark ? 1 : 0}`, had = pics.get(id);
  if (had || !make) return had ?? null;
  const s = gunStudio();
  if (!s) return null;
  s.draw(key, 260, 190, -0.55, rarity, dark, 0, true);
  const url = s.canvas.toDataURL('image/webp', 0.86);
  pics.set(id, url);
  return url;
}
