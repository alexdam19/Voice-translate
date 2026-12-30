import * as THREE from 'three';
import { Sculpt, tint, type V3 } from '../sculpt/sculpt';
import { CELL, HIGH } from './layout';

/** A sculpt whose lathe profiles are written along the part: [how far from `a` to `b`, radius]. */
export class Kit extends Sculpt {
  override turned(bone: number, a: V3, b: V3, prof: readonly (readonly [number, number])[], col: string, s?: Parameters<Sculpt['turned']>[5], seg?: number): this {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    return super.turned(bone, a, b, prof.map(([t, r]) => [r, t * d] as const), col, s, seg);
  }
}

/**
 * Everything the ship is fitted out with, sculpted in metres. A fitting someone works at has its origin where they
 * stand (or sit), facing +x; the rest stand on their own middle, their front toward -x (so against a wall behind them).
 */

const STEEL = '#7d858c', DARK = '#2b3036', IRON = '#454b52', BRASS = '#b08a48', COPPER = '#a8623a', RUBBER = '#17181a', WOOD = '#7a4e2c', PALE = '#c9c2ae', CREAM = '#cfc6ac', RED = '#a83224', YELLOW = '#c8982c';
const TEAL = '#38e0e8', AMBER = '#ffb040', GREEN = '#50ff80', WARM = '#ffd9a0', HOT = '#ff6a1c', WHITE = '#eef6ff';

type Make = (k: Sculpt, c: string) => void;
interface Fit {
  make: Make;
  /** The floor it stands on: middle and half sizes. */
  foot?: [number, number, number, number][];
  /** Lit parts bright enough to light the room round them: colour and height. */
  lamp?: [string, number, number];
}

const S = [-1, 1] as const;
/** A run of bolts. */
const bolts = (k: Sculpt, a: V3, b: V3, n: number, r = 0.012, col = STEEL): void => {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    k.ball(0, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], r, col, 'metal', 6);
  }
};
/** A lit screen facing -x, tilted back `t`, with lines of readout on it. */
const screen = (k: Sculpt, x: number, y: number, z: number, h: number, w: number, col: string, t = 0.12, seed = 1): void => {
  k.block(0, [x + 0.03, y, z], [0.035, h + 0.03, w + 0.03], '#20252b', 'paint', [0, 0, -t]).block(0, [x - 0.008, y, z], [0.006, h, w], tint(col, -0.72), 'glow', [0, 0, -t]);
  const n = Math.max(3, Math.round(h * 26));
  for (let i = 0; i < n; i++) {
    const v = Math.sin((i + 1) * 12.9 * seed) * 0.5 + 0.5, l = w * (0.25 + 0.6 * v), y1 = (i / (n - 1) - 0.5) * 1.7 * h;
    k.block(0, [x - 0.017 + y1 * Math.sin(t), y + y1, z - w * 0.85 + l], [0.002, h * 0.028 + 0.002, l], i % 4 === 1 ? tint(col, 0.35) : col, 'glow', [0, 0, -t], 0);
  }
  // A graph across the lower half.
  for (let i = 0; i < 9; i++) {
    const v = Math.abs(Math.sin(i * 1.7 + seed * 3)) * h * 0.55;
    k.block(0, [x - 0.02 - h * 0.5 * Math.sin(t), y - h * 0.85 + v / 2, z + w * (0.12 + i * 0.085)], [0.002, v / 2 + 0.004, w * 0.028], i % 3 ? col : AMBER, 'glow', [0, 0, -t], 0);
  }
};
const gauge = (k: Sculpt, x: number, y: number, z: number, r: number, a = 0.6): void => {
  k.rod(0, [x + 0.03, y, z], [x - 0.01, y, z], r, r, BRASS, 'gold', 18).rod(0, [x - 0.008, y, z], [x - 0.014, y, z], r * 0.84, r * 0.84, '#e8dcc0', 'smooth', 18);
  k.block(0, [x - 0.018, y + Math.cos(a) * r * 0.32, z + Math.sin(a) * r * 0.32], [0.002, r * 0.36, r * 0.05], RED, 'smooth', [-a, 0, 0], 0);
};
const wheel = (k: Sculpt, x: number, y: number, z: number, r: number, col = RED): void => {
  k.ring(0, [x, y, z], r, r * 0.11, [1, 0, 0], col, 'paint').ball(0, [x, y, z], r * 0.2, col, 'paint', 8).rod(0, [x, y, z], [x + 0.14, y, z], r * 0.12, r * 0.12, STEEL, 'metal', 8);
  for (let i = 0; i < 5; i++) k.rod(0, [x, y, z], [x, y + Math.cos(i * 1.257) * r, z + Math.sin(i * 1.257) * r], r * 0.07, r * 0.07, col, 'paint', 6);
};
const crate = (k: Sculpt, c: V3, h: V3, col: string, turn = 0): void => {
  k.block(0, c, [h[0] * 0.94, h[1] * 0.94, h[2] * 0.94], tint(col, -0.25), 'paint', [0, turn, 0], 0.04);
  for (const s of S) for (const q of S) {
    const cs = Math.cos(turn), sn = Math.sin(turn), e = (x: number, z: number): [number, number] => [c[0] + x * cs + z * sn, c[2] - x * sn + z * cs];
    const [ax, az] = e(0, h[2] * q * 0.95), [bx, bz] = e(h[0] * q * 0.95, 0), [px, pz] = e(h[0] * s * 0.95, h[2] * q * 0.95);
    k.block(0, [ax, c[1] + s * h[1] * 0.92, az], [h[0], 0.035, 0.03], col, 'paint', [0, turn, 0]).block(0, [bx, c[1] + s * h[1] * 0.92, bz], [0.03, 0.035, h[2]], col, 'paint', [0, turn, 0]).block(0, [px, c[1], pz], [0.035, h[1], 0.035], col, 'paint', [0, turn, 0]);
  }
};
const drum = (k: Sculpt, x: number, z: number, y: number, col: string): void => {
  k.rod(0, [x, y, z], [x, y + 0.86, z], 0.28, 0.28, col, 'paint', 20).rod(0, [x, y + 0.85, z], [x, y + 0.88, z], 0.25, 0.25, tint(col, -0.3), 'metal', 18);
  for (const h of [0.02, 0.3, 0.58, 0.86]) k.ring(0, [x, y + h, z], 0.282, 0.014, [0, 1, 0], tint(col, -0.12), 'paint');
};
const bottle = (k: Sculpt, x: number, y: number, z: number, col: string, h = 0.12): void => void k.rod(0, [x, y, z], [x, y + h, z], 0.026, 0.026, col, 'glass', 9).rod(0, [x, y + h, z], [x, y + h * 1.6, z], 0.012, 0.01, col, 'glass', 7);
const chair = (k: Sculpt, x: number, z: number, col: string, turn = 0): void => {
  const cs = Math.cos(turn), sn = Math.sin(turn), e = (a: number, b: number): [number, number] => [x + a * cs + b * sn, z - a * sn + b * cs], [bx, bz] = e(-0.22, 0);
  k.rod(0, [x, 0.02, z], [x, 0.42, z], 0.035, 0.03, STEEL, 'chrome', 10).rod(0, [x, 0.0, z], [x, 0.03, z], 0.24, 0.2, DARK, 'metal', 14).slab(0, [x, 0.46, z], [0.23, 0.05, 0.23], 0.05, col, { s: 'leather', r: [0, turn, 0] }).slab(0, [bx, 0.8, bz], [0.045, 0.28, 0.21], 0.045, col, { s: 'leather', r: [0, turn, 0.12] });
};
const lampOn = (k: Sculpt, c: V3, r: number, col = WARM): void => void k.ball(0, c, r, col, 'glow', 10);
const leafy = (k: Sculpt, x: number, y: number, z: number, h: number, n: number, col: string, seed = 1): void => {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed, l = h * (0.6 + 0.4 * Math.abs(Math.sin(i * 7.1 + seed))), o = l * 0.45;
    k.horn(0, [x, y, z], [x + Math.cos(a) * o, y + l, z + Math.sin(a) * o], h * 0.09, tint(col, Math.sin(i * 3.3 + seed) * 0.18), [Math.cos(a) * o * 0.6, 0, Math.sin(a) * o * 0.6], 'skin', 5);
  }
};

export const FITS: Record<string, Fit> = {
  /* ---- command ---- */
  console: {
    foot: [[0.78, 0, 0.32, 0.72]],
    make: (k, c) => {
      k.slab(0, [0.86, 0.42, 0], [0.24, 0.42, 0.7], 0.05, c, { s: 'paint' }).block(0, [0.74, 0.88, 0], [0.26, 0.035, 0.72], tint(c, 0.12), 'paint', [0, 0, 0.22]).block(0, [0.62, 0.5, 0], [0.02, 0.26, 0.6], tint(c, -0.35));
      for (let r = 0; r < 4; r++) for (let i = 0; i < 13; i++) k.block(0, [0.6 + r * 0.055, 0.895 + r * 0.0125, -0.36 + i * 0.05], [0.02, 0.009, 0.019], (i * 7 + r * 3) % 11 === 0 ? AMBER : (i * 5 + r) % 13 === 0 ? TEAL : '#3a4048', (i * 7 + r * 3) % 11 === 0 || (i * 5 + r) % 13 === 0 ? 'glow' : 'rubber', [0, 0, 0.22]);
      for (let i = 0; i < 4; i++) k.rod(0, [0.68, 0.9, 0.38 + i * 0.07], [0.66, 0.97, 0.38 + i * 0.07], 0.012, 0.016, i % 2 ? RED : PALE, 'rubber', 8);
      screen(k, 0.98, 1.22, -0.3, 0.2, 0.3, TEAL, 0.14, 1.3);
      screen(k, 0.98, 1.22, 0.36, 0.2, 0.28, GREEN, 0.14, 2.1);
      k.rod(0, [1.02, 0.9, -0.3], [1.02, 1.1, -0.3], 0.03, 0.03, DARK).rod(0, [1.02, 0.9, 0.36], [1.02, 1.1, 0.36], 0.03, 0.03, DARK);
      gauge(k, 0.6, 0.62, -0.38, 0.075, 0.9);
      gauge(k, 0.6, 0.62, -0.18, 0.075, -0.6);
      k.tube(0, [[1.08, 1.1, 0.1], [1.16, 0.8, 0.14], [1.1, 0.3, 0.2]], 0.018, 0.018, RUBBER, 'rubber');
      bolts(k, [0.6, 0.76, -0.62], [0.6, 0.76, 0.62], 9);
    },
  },
  bigscreen: {
    foot: [[0.05, 0, 0.12, 1.5]],
    lamp: [TEAL, 1.5, 0.7],
    make: (k) => {
      screen(k, 0, 1.75, 0, 0.62, 1.35, TEAL, 0.05, 1.7);
      k.block(0, [0.1, 1.0, 0], [0.09, 0.09, 1.45], DARK).block(0, [0.1, 2.46, 0], [0.09, 0.06, 1.45], DARK);
      for (let i = 0; i < 12; i++) k.ball(0, [0.0, 1.0, -1.3 + i * 0.236], 0.018, i % 4 === 0 ? RED : i % 3 ? GREEN : AMBER, 'glow', 6);
      // The chart: contour rings and a marked course.
      for (let i = 0; i < 4; i++) k.ring(0, [-0.03, 1.78, 0.62], 0.12 + i * 0.11, 0.005, [1, 0, 0.0], tint(TEAL, -0.2), 'glow');
      k.tube(0, [[-0.035, 1.35, -0.2], [-0.035, 1.6, 0.25], [-0.035, 1.78, 0.62]], 0.009, 0.009, AMBER, 'glow').ball(0, [-0.04, 1.78, 0.62], 0.03, RED, 'glow', 8);
      for (const s of S) k.block(0, [0.12, 0.5, s * 1.2], [0.06, 0.5, 0.06], IRON);
    },
  },
  helm: {
    foot: [[0.72, 0, 0.3, 0.85]],
    make: (k, c) => {
      // The wheel on its pedestal, the engine telegraph, and the big throttle.
      k.slab(0, [0.8, 0.4, 0], [0.22, 0.4, 0.42], 0.06, c, { s: 'paint' }).slab(0, [0.85, 0.45, 0.68], [0.16, 0.45, 0.14], 0.05, c, { s: 'paint' }).slab(0, [0.85, 0.42, -0.68], [0.2, 0.42, 0.2], 0.05, c, { s: 'paint' });
      k.rod(0, [0.8, 0.85, 0], [0.56, 1.06, 0], 0.05, 0.05, BRASS, 'gold', 12).ring(0, [0.55, 1.07, 0], 0.3, 0.026, [0.75, 0.66, 0], WOOD, 'wood').ball(0, [0.55, 1.07, 0], 0.065, BRASS, 'gold', 12);
      for (let i = 0; i < 8; i++) {
        const a = i * 0.7854, y = Math.cos(a), z = Math.sin(a);
        k.rod(0, [0.55, 1.07, 0], [0.55 + y * 0.29, 1.07 + y * 0.3 * 0.86, z * 0.4], 0.013, 0.018, WOOD, 'wood', 7);
      }
      k.rod(0, [0.85, 1.1, 0.6], [0.85, 1.1, 0.76], 0.2, 0.2, BRASS, 'gold', 22).rod(0, [0.85, 1.1, 0.585], [0.85, 1.1, 0.6], 0.16, 0.16, '#e8dcc0', 'smooth', 22).rod(0, [0.85, 1.1, 0.57], [0.72, 1.3, 0.57], 0.015, 0.02, RED, 'paint', 8);
      k.rod(0, [0.78, 0.84, -0.68], [0.6, 1.16, -0.68], 0.02, 0.02, STEEL, 'chrome', 8).ball(0, [0.59, 1.18, -0.68], 0.05, RED, 'paint', 12);
      screen(k, 1.0, 1.16, 0, 0.13, 0.26, AMBER, 0.3, 2.7);
      gauge(k, 0.57, 0.62, -0.18, 0.085, 0.8);
      gauge(k, 0.57, 0.62, 0.18, 0.085, -0.4);
    },
  },
  chart: {
    foot: [[0, 0, 0.85, 0.85]],
    lamp: [TEAL, 1.15, 0.9],
    make: (k, c) => {
      // The plotting table: the land around the ship in light.
      k.rod(0, [0, 0, 0], [0, 0.14, 0], 0.62, 0.55, DARK, 'metal', 24).rod(0, [0, 0.1, 0], [0, 0.78, 0], 0.34, 0.42, c, 'paint', 24).turned(0, [0, 0.76, 0], [0, 0.94, 0], [[0, 0.6], [0.4, 0.86], [0.85, 0.86], [1, 0.8]], tint(c, -0.1), 'paint', 32).rod(0, [0, 0.93, 0], [0, 0.945, 0], 0.76, 0.76, tint(TEAL, -0.75), 'glow', 32);
      for (let i = 1; i < 5; i++) k.ring(0, [0, 0.95, 0], i * 0.17, 0.004, [0, 1, 0], TEAL, 'glow');
      for (let i = 0; i < 46; i++) {
        const a = i * 2.4, r = 0.08 + (i / 46) * 0.62, h = 0.02 + Math.abs(Math.sin(i * 1.9) * Math.sin(i * 0.37)) * 0.22;
        k.block(0, [Math.cos(a) * r, 0.95 + h / 2, Math.sin(a) * r], [0.034, h / 2, 0.034], h > 0.14 ? AMBER : tint(TEAL, -0.45), 'glow', [0, a, 0], 0);
      }
      k.ball(0, [0, 1.02, 0], 0.03, WHITE, 'glow', 10);
      for (let i = 0; i < 24; i++) k.ball(0, [Math.cos(i * 0.262) * 0.82, 0.93, Math.sin(i * 0.262) * 0.82], 0.012, i % 5 ? '#3a4048' : AMBER, i % 5 ? 'rubber' : 'glow', 6);
    },
  },
  servers: {
    foot: [[0.1, 0, 0.36, 0.62]],
    make: (k, c) => {
      k.block(0, [0.1, 1.08, 0], [0.34, 1.08, 0.6], tint(c, -0.35), 'paint', undefined, 0.05);
      for (let r = 0; r < 13; r++) for (const s of S) {
        k.block(0, [-0.25, 0.22 + r * 0.145, s * 0.29], [0.012, 0.058, 0.265], r % 3 ? '#30363d' : '#3c434b', 'metal');
        for (let i = 0; i < 5; i++) k.ball(0, [-0.266, 0.22 + r * 0.145, s * 0.29 - 0.2 + i * 0.045], 0.008, (r * 5 + i * 3) % 7 === 0 ? RED : (r + i) % 3 ? TEAL : GREEN, 'glow', 5);
        k.block(0, [-0.266, 0.22 + r * 0.145, s * 0.29 + 0.12], [0.003, 0.03, 0.1], '#14181c', 'rubber');
      }
      k.tube(0, [[0, 2.16, 0.3], [0, 2.6, 0.3], [0.2, 3.2, 0.2]], 0.04, 0.04, RUBBER, 'rubber').tube(0, [[0, 2.16, -0.3], [0, 2.7, -0.25], [0.2, 3.2, -0.3]], 0.05, 0.05, COPPER, 'metal');
    },
  },
  switchgear: {
    foot: [[0.1, 0, 0.3, 0.72]],
    make: (k, c) => {
      k.block(0, [0.12, 1, 0], [0.26, 1, 0.7], c, 'paint', undefined, 0.05);
      for (const s of S) {
        k.block(0, [-0.15, 1, s * 0.35], [0.015, 0.88, 0.31], tint(c, 0.08), 'paint').rod(0, [-0.18, 1.05, s * 0.35 - 0.24], [-0.18, 1.25, s * 0.35 - 0.24], 0.012, 0.012, STEEL, 'chrome', 8);
        for (const h of [0.35, 1.65]) k.block(0, [-0.17, h, s * 0.35 + 0.31], [0.02, 0.05, 0.015], STEEL);
      }
      for (let i = 0; i < 3; i++) gauge(k, -0.18, 1.62, 0.16 + i * 0.17, 0.062, i - 1);
      for (let i = 0; i < 3; i++) k.rod(0, [-0.17, 1.3, 0.18 + i * 0.16], [-0.27, i === 1 ? 1.2 : 1.38, 0.18 + i * 0.16], 0.014, 0.022, i === 1 ? RED : DARK, 'rubber', 8);
      for (let i = 0; i < 4; i++) k.ball(0, [-0.175, 1.72, -0.5 + i * 0.09], 0.022, [GREEN, GREEN, AMBER, RED][i], 'glow', 8);
      k.block(0, [-0.172, 1.42, -0.35], [0.004, 0.14, 0.14], YELLOW, 'paint', [0.785, 0, 0]).block(0, [-0.178, 1.42, -0.35], [0.003, 0.07, 0.012], DARK, 'paint', [0.4, 0, 0]);
      for (let i = 0; i < 4; i++) k.tube(0, [[0.12, 2, -0.5 + i * 0.33], [0.12, 2.6, -0.5 + i * 0.33], [0.2, 3.2, -0.45 + i * 0.3]], 0.035, 0.035, i % 2 ? COPPER : IRON, 'metal');
    },
  },
  /* ---- living ---- */
  bunk: {
    foot: [[0, 0, 1.02, 0.46]],
    make: (k, c) => {
      // Two berths, one over the other: mattress, rumpled blanket, pillow, a reading lamp, a curtain drawn back.
      for (const x of [-1, 1]) for (const z of S) k.rod(0, [x * 0.99, 0, z * 0.42], [x * 0.99, 1.95, z * 0.42], 0.032, 0.032, IRON, 'metal', 10);
      for (const y of [0.42, 1.38]) {
        k.block(0, [0, y - 0.06, 0], [1, 0.045, 0.44], IRON).slab(0, [0, y + 0.055, 0], [0.96, 0.075, 0.4], 0.06, PALE, { s: 'cloth' });
        k.slab(0, [0.28, y + 0.115, 0], [0.68, 0.045, 0.425], 0.045, c, { s: 'cloth', n: 0.018, f: 5, k: 0.02 }).slab(0, [-0.34, y + 0.15, 0.02], [0.1, 0.03, 0.42], 0.03, tint(c, 0.25), { s: 'cloth', k: 0.02 });
        k.slab(0, [-0.76, y + 0.15, 0], [0.15, 0.055, 0.27], 0.055, '#ddd8c8', { s: 'cloth', n: 0.01, f: 8, k: 0.01 });
        lampOn(k, [-0.93, y + 0.46, 0.36], 0.032);
      }
      for (let i = 0; i < 5; i++) k.rod(0, [0.72, 0.5 + i * 0.27, -0.47], [0.99, 0.5 + i * 0.27, -0.47], 0.014, 0.014, STEEL, 'metal', 6);
      k.rod(0, [0.72, 0.1, -0.47], [0.72, 1.7, -0.47], 0.016, 0.016, STEEL, 'metal', 6).slab(0, [0.2, 0.16, -0.2], [0.34, 0.13, 0.2], 0.03, WOOD, { s: 'leather' });
      k.slab(0, [-0.86, 1.02, -0.45], [0.1, 0.42, 0.03], 0.03, tint(c, -0.2), { s: 'cloth', n: 0.03, f: 12 });
    },
  },
  locker: {
    foot: [[0.05, 0, 0.26, 0.62]],
    make: (k, c) => {
      k.block(0, [0.06, 0.98, 0], [0.24, 0.96, 0.61], tint(c, -0.2), 'paint', undefined, 0.05);
      for (let i = 0; i < 3; i++) {
        const z = -0.4 + i * 0.4;
        k.block(0, [-0.19, 0.98, z], [0.012, 0.9, 0.185], c, 'paint').rod(0, [-0.22, 1, z + 0.13], [-0.22, 1.14, z + 0.13], 0.01, 0.01, STEEL, 'chrome', 6);
        for (let q = 0; q < 4; q++) k.block(0, [-0.204, 1.62 + q * 0.045, z], [0.004, 0.01, 0.1], DARK);
        k.block(0, [-0.205, 1.45, z - 0.05], [0.003, 0.05, 0.06], i === 1 ? '#d8a060' : PALE, 'smooth');
      }
      k.slab(0, [0.05, 2.05, 0.2], [0.18, 0.11, 0.28], 0.08, '#5a6a48', { s: 'cloth', n: 0.03, f: 5 });
    },
  },
  mess: {
    // Sitting at the long table, a tray in front of you (one place; the table runs on to the next).
    foot: [[0.62, 0, 0.36, 0.42]],
    make: (k, c) => {
      k.block(0, [0.62, 0.74, 0], [0.36, 0.028, 0.45], WOOD, 'wood').block(0, [0.62, 0.36, 0], [0.05, 0.36, 0.05], IRON).block(0, [0.62, 0.03, 0], [0.28, 0.03, 0.06], IRON).slab(0, [-0.02, 0.44, 0], [0.17, 0.035, 0.44], 0.03, c, { s: 'leather' }).block(0, [-0.02, 0.2, 0], [0.04, 0.22, 0.04], IRON);
      k.block(0, [0.45, 0.775, 0], [0.13, 0.008, 0.19], STEEL, 'chrome').ell(0, [0.45, 0.79, -0.06], [0.06, 0.028, 0.07], '#a8622c', { s: 'skin', n: 0.01, f: 20 }).ell(0, [0.45, 0.79, 0.08], [0.05, 0.022, 0.045], '#6a8a38', { s: 'skin', n: 0.01, f: 24 }).rod(0, [0.62, 0.77, 0.17], [0.62, 0.87, 0.17], 0.034, 0.038, PALE, 'smooth', 12);
      bottle(k, 0.72, 0.77, -0.1, '#6a3018');
    },
  },
  table: {
    foot: [[0, 0, 0.55, 0.55]],
    make: (k, c) => {
      k.rod(0, [0, 0.72, 0], [0, 0.76, 0], 0.54, 0.54, WOOD, 'wood', 28).ring(0, [0, 0.74, 0], 0.54, 0.02, [0, 1, 0], BRASS, 'gold').rod(0, [0, 0, 0], [0, 0.72, 0], 0.06, 0.05, IRON, 'metal', 12).rod(0, [0, 0, 0], [0, 0.04, 0], 0.3, 0.24, IRON, 'metal', 18);
      for (let i = 0; i < 3; i++) chair(k, Math.cos(i * 2.09 + 0.5) * 0.86, Math.sin(i * 2.09 + 0.5) * 0.86, c, -(i * 2.09 + 0.5) + Math.PI);
      for (let i = 0; i < 7; i++) k.block(0, [-0.1 + (i % 3) * 0.09, 0.765 + i * 0.001, -0.05 + i * 0.03], [0.032, 0.002, 0.045], i % 2 ? '#e8e0cc' : '#a83224', 'smooth', [0, i * 0.9, 0], 0);
      bottle(k, 0.2, 0.76, 0.2, '#3a6a38');
      k.rod(0, [-0.24, 0.76, 0.18], [-0.24, 0.85, 0.18], 0.034, 0.036, CREAM, 'smooth', 12);
    },
  },
  sofa: {
    foot: [[0.12, 0, 0.42, 1.05]],
    make: (k, c) => {
      const o = { s: 'leather' as const, k: 0.03, n: 0.008, f: 4 };
      k.slab(0, [0.02, 0.26, 0], [0.4, 0.14, 1], 0.06, tint(c, -0.2), o).slab(0, [0.34, 0.58, 0], [0.13, 0.34, 0.96], 0.1, c, { ...o, r: [0, 0, -0.14] });
      for (const s of S) k.slab(0, [0.02, 0.4, s * 0.96], [0.4, 0.26, 0.11], 0.09, c, o).slab(0, [-0.04, 0.44, s * 0.43], [0.34, 0.09, 0.41], 0.075, tint(c, 0.08), { ...o, k: 0.012 }).block(0, [-0.26, 0.05, s * 0.85], [0.04, 0.06, 0.04], WOOD, 'wood').block(0, [0.3, 0.05, s * 0.85], [0.04, 0.06, 0.04], WOOD, 'wood');
      k.slab(0, [0.12, 0.66, 0.62], [0.07, 0.19, 0.19], 0.07, '#c88a3c', { s: 'cloth', r: [0.2, 0.2, -0.3], k: 0.01 });
    },
  },
  galley: {
    foot: [[0.78, 0, 0.36, 1.25]],
    lamp: [HOT, 1.05, 0.5],
    make: (k) => {
      k.block(0, [0.78, 0.43, 0], [0.33, 0.43, 1.25], '#9aa0a4', 'metal', undefined, 0.05).block(0, [0.76, 0.885, 0], [0.37, 0.025, 1.28], '#b8bec2', 'metal');
      for (let i = 0; i < 4; i++) k.block(0, [0.44, 0.46, -0.93 + i * 0.62], [0.012, 0.33, 0.27], '#868c90', 'metal').rod(0, [0.41, 0.68, -1.1 + i * 0.62], [0.41, 0.68, -0.78 + i * 0.62], 0.012, 0.012, STEEL, 'chrome', 7);
      for (const [x, z] of [[0.62, -0.95], [0.94, -0.95], [0.62, -0.5], [0.94, -0.5]]) {
        for (let r = 1; r < 4; r++) k.ring(0, [x, 0.918, z], r * 0.04, 0.008, [0, 1, 0], HOT, 'glow');
        k.ring(0, [x, 0.925, z], 0.15, 0.012, [0, 1, 0], DARK, 'metal');
      }
      k.turned(0, [0.62, 0.93, -0.5], [0.62, 1.2, -0.5], [[0, 0.14], [0.1, 0.16], [1, 0.16]], '#8a9096', 'metal', 22).rod(0, [0.62, 1.15, -0.5], [0.62, 1.16, -0.5], 0.15, 0.15, '#a8562a', 'skin', 20).turned(0, [0.94, 0.93, -0.95], [0.94, 1.05, -0.95], [[0, 0.1], [0.3, 0.14], [1, 0.17]], DARK, 'metal', 20).rod(0, [0.8, 1.02, -0.95], [0.42, 1.08, -0.95], 0.014, 0.018, DARK, 'rubber', 8);
      k.block(0, [0.72, 0.925, 0.35], [0.2, 0.014, 0.28], WOOD, 'wood').ball(0, [0.7, 0.97, 0.26], 0.05, '#c83a22', 'skin', 12).ball(0, [0.78, 0.97, 0.36], 0.048, '#c83a22', 'skin', 12).ell(0, [0.68, 0.965, 0.46], [0.04, 0.035, 0.1], '#6a8a30', { s: 'skin' }).block(0, [0.58, 0.945, 0.5], [0.015, 0.004, 0.12], STEEL, 'chrome', [0, 0.4, 0]);
      // The hood over it, pans hung along its edge.
      k.plate(0, [[0.42, 1.95, -1.25], [0.42, 1.95, 0.05], [0.9, 2.35, -0.2], [0.9, 2.35, -1]], 0.03, '#a0a6aa', 'metal').block(0, [0.95, 2.6, -0.6], [0.2, 0.7, 0.42], '#8a9094', 'metal').block(0, [0.42, 1.92, -0.6], [0.025, 0.05, 0.67], '#b8bec2', 'metal');
      for (let i = 0; i < 4; i++) k.rod(0, [0.38, 1.88, -1.1 + i * 0.3], [0.38, 1.66, -1.1 + i * 0.3], 0.008, 0.008, DARK, 'metal', 6).rod(0, [0.36, 1.55, -1.1 + i * 0.3], [0.4, 1.55, -1.1 + i * 0.3], 0.1 + (i % 2) * 0.03, 0.09 + (i % 2) * 0.03, i % 2 ? COPPER : '#5a6066', 'metal', 18);
      k.block(0, [0.98, 1.6, 0.7], [0.14, 0.02, 0.52], '#a0a6aa');
      for (let i = 0; i < 6; i++) k.rod(0, [0.96, 1.62, 0.28 + i * 0.16], [0.96, 1.76, 0.28 + i * 0.16], 0.05, 0.05, ['#c8a040', '#a83224', '#d8d0b8', '#5a7a38', '#c87830', '#d8d0b8'][i], 'smooth', 12).rod(0, [0.96, 1.76, 0.28 + i * 0.16], [0.96, 1.78, 0.28 + i * 0.16], 0.052, 0.052, STEEL, 'chrome', 12);
    },
  },
  bar: {
    foot: [[0.7, 0, 0.3, 1.25]],
    lamp: [AMBER, 1.6, 0.6],
    make: (k, c) => {
      k.slab(0, [0.72, 0.52, 0], [0.24, 0.52, 1.25], 0.04, c, { s: 'wood' }).block(0, [0.68, 1.07, 0], [0.34, 0.035, 1.3], tint(WOOD, -0.2), 'wood').rod(0, [0.4, 0.22, -1.2], [0.4, 0.22, 1.2], 0.025, 0.025, BRASS, 'gold', 10);
      for (let i = 0; i < 3; i++) k.rod(0, [0, 0, -0.8 + i * 0.8], [0, 0.72, -0.8 + i * 0.8], 0.028, 0.028, STEEL, 'chrome', 10).rod(0, [0, 0, -0.8 + i * 0.8], [0, 0.03, -0.8 + i * 0.8], 0.2, 0.17, DARK, 'metal', 14).rod(0, [0, 0.72, -0.8 + i * 0.8], [0, 0.79, -0.8 + i * 0.8], 0.17, 0.18, RED, 'leather', 18);
      for (const y of [1.45, 1.8, 2.15]) {
        k.block(0, [1.7, y, 0], [0.1, 0.018, 1.2], WOOD, 'wood').block(0, [1.79, y + 0.03, 0], [0.004, 0.008, 1.15], AMBER, 'glow');
        for (let i = 0; i < 11; i++) bottle(k, 1.68, y + 0.02, -1.08 + i * 0.216, ['#6a3018', '#3a6a38', '#c8a040', '#8a2a1c', '#4a6a80'][(i * 3 + Math.round(y * 10)) % 5], 0.13 + (i % 3) * 0.025);
      }
      for (let i = 0; i < 3; i++) k.rod(0, [0.66, 1.1, -0.5 + i * 0.13], [0.66, 1.34, -0.5 + i * 0.13], 0.022, 0.016, BRASS, 'gold', 10).rod(0, [0.66, 1.34, -0.5 + i * 0.13], [0.6, 1.47, -0.5 + i * 0.13], 0.018, 0.026, [RED, DARK, YELLOW][i], 'paint', 10);
    },
  },
  bed: {
    foot: [[0.85, 0, 0.42, 0.95]],
    make: (k) => {
      // A treatment bed across in front of whoever's tending it, its monitor and drip.
      k.block(0, [0.85, 0.5, 0], [0.4, 0.05, 0.95], '#a8aeb2', 'metal').slab(0, [0.85, 0.62, 0], [0.38, 0.08, 0.92], 0.07, '#d8dcd8', { s: 'cloth' }).slab(0, [0.85, 0.7, 0.2], [0.4, 0.04, 0.66], 0.04, '#5a98a0', { s: 'cloth', n: 0.02, f: 6, k: 0.02 }).slab(0, [0.85, 0.74, -0.72], [0.22, 0.05, 0.14], 0.05, '#eeeeea', { s: 'cloth', k: 0.01 });
      for (const x of [0.5, 1.2]) for (const z of S) k.rod(0, [x, 0.06, z * 0.85], [x, 0.48, z * 0.85], 0.02, 0.02, STEEL, 'chrome', 8).ball(0, [x, 0.05, z * 0.85], 0.05, RUBBER, 'rubber', 8);
      k.rod(0, [1.2, 0, -1.05], [1.2, 1.9, -1.05], 0.016, 0.016, STEEL, 'chrome', 8).slab(0, [1.12, 1.72, -1.05], [0.03, 0.12, 0.07], 0.03, '#c0403a', { s: 'glass' }).tube(0, [[1.12, 1.6, -1.05], [1.0, 1.1, -0.9], [0.85, 0.78, -0.5]], 0.008, 0.008, '#c0504a', 'rubber');
      k.rod(0, [1.35, 0, 0.9], [1.35, 1.3, 0.9], 0.03, 0.03, STEEL, 'metal', 8);
      screen(k, 1.3, 1.45, 0.9, 0.16, 0.22, GREEN, 0.05, 3.1);
    },
  },
  cabinet: {
    foot: [[0.05, 0, 0.22, 0.6]],
    make: (k, c) => {
      k.block(0, [0.06, 0.95, 0], [0.2, 0.95, 0.58], c, 'paint', undefined, 0.05);
      for (let r = 0; r < 3; r++) {
        k.block(0, [-0.13, 1.05 + r * 0.3, 0], [0.03, 0.01, 0.52], STEEL);
        for (let i = 0; i < 6; i++) bottle(k, -0.12, 1.06 + r * 0.3, -0.42 + i * 0.165, ['#e8e8e0', '#c05040', '#5a98c0', '#e0c060'][(i + r * 2) % 4], 0.09);
      }
      for (const s of S) k.block(0, [-0.15, 0.46, s * 0.28], [0.012, 0.42, 0.26], tint(c, 0.1), 'paint').ball(0, [-0.17, 0.5, s * 0.06], 0.018, STEEL, 'chrome', 8);
      k.block(0, [-0.166, 0.62, 0.3], [0.003, 0.022, 0.07], RED, 'paint').block(0, [-0.166, 0.62, 0.3], [0.003, 0.07, 0.022], RED, 'paint');
    },
  },
  planter: {
    foot: [[0.72, 0, 0.32, 1.05]],
    lamp: ['#d070ff', 1.7, 0.5],
    make: (k, c) => {
      for (const y of [0.42, 1.3]) {
        k.slab(0, [0.74, y, 0], [0.3, 0.11, 1.05], 0.04, '#d8d8d0', { s: 'smooth' }).block(0, [0.74, y + 0.1, 0], [0.26, 0.015, 1], '#3a2a1c', 'rock');
        for (let i = 0; i < 9; i++) for (const s of S) leafy(k, 0.74 + s * 0.13, y + 0.11, -0.88 + i * 0.22, 0.26, 7, i % 3 === 1 ? '#6a9a30' : i % 3 ? '#3a7a3a' : '#88a838', i + s + y);
        k.block(0, [0.74, y + 0.74, 0], [0.12, 0.02, 1], DARK).block(0, [0.74, y + 0.715, 0], [0.08, 0.006, 0.96], '#e890ff', 'glow');
      }
      for (let i = 0; i < 5; i++) k.ball(0, [0.5, 1.5, -0.7 + i * 0.37], 0.045, i % 2 ? '#d83a20' : '#e88a28', 'skin', 10);
      for (const z of S) for (const x of [0.47, 1.01]) k.rod(0, [x, 0, z * 1.02], [x, 2.08, z * 1.02], 0.022, 0.022, c, 'paint', 8);
      k.tube(0, [[1.02, 0.1, -1], [1.06, 1.2, -1.02], [0.9, 1.45, -0.9]], 0.016, 0.016, '#4a90a8', 'rubber');
    },
  },
  pot: {
    foot: [[0, 0, 0.24, 0.24]],
    make: (k, c) => {
      k.turned(0, [0, 0, 0], [0, 0.42, 0], [[0, 0.16], [0.85, 0.25], [0.86, 0.28], [1, 0.28]], c, 'smooth', 20).rod(0, [0, 0.38, 0], [0, 0.4, 0], 0.24, 0.24, '#3a2a1c', 'rock', 16);
      leafy(k, 0, 0.38, 0, 0.95, 13, '#4a8038', 2);
      leafy(k, 0, 0.38, 0, 0.6, 9, '#6a9a3c', 5);
    },
  },
  shelfbooks: {
    foot: [[0.05, 0, 0.18, 0.75]],
    make: (k) => {
      for (const s of S) k.block(0, [0.06, 1, s * 0.74], [0.17, 1, 0.022], WOOD, 'wood');
      for (let r = 0; r < 5; r++) {
        k.block(0, [0.06, 0.08 + r * 0.42, 0], [0.17, 0.018, 0.74], WOOD, 'wood');
        if (r < 4) for (let i = 0; i < 17; i++) if ((i * 5 + r * 3) % 9) k.block(0, [0.03, 0.24 + r * 0.42 + ((i * 7) % 4) * 0.012, -0.66 + i * 0.082], [0.09, 0.13 + ((i * 7) % 4) * 0.012, 0.03], ['#7a2a20', '#2a4a5a', '#8a6a2a', '#3a5a38', '#5a4a6a', '#a89a78'][(i * 3 + r) % 6], 'leather', [(i % 7 === 0 ? 0.12 : 0), 0, 0]);
      }
    },
  },
  bench: {
    // Lifting: a rack, a bar and plates.
    foot: [[0.55, 0, 0.3, 0.75]],
    make: (k) => {
      k.block(0, [0.55, 0.04, 0], [0.3, 0.03, 0.62], DARK);
      for (const s of S) {
        k.block(0, [0.62, 0.55, s * 0.5], [0.035, 0.52, 0.035], RED, 'paint').block(0, [0.54, 1.04, s * 0.5], [0.09, 0.025, 0.035], STEEL);
        for (let i = 0; i < 3; i++) k.rod(0, [0.52, 1.09, s * (0.68 + i * 0.05)], [0.52, 1.09, s * (0.715 + i * 0.05)], 0.22 - i * 0.04, 0.22 - i * 0.04, i % 2 ? '#a83224' : RUBBER, 'rubber', 24);
      }
      k.rod(0, [0.52, 1.09, -0.95], [0.52, 1.09, 0.95], 0.015, 0.015, STEEL, 'chrome', 10);
    },
  },
  treadmill: {
    foot: [[0.2, 0, 0.75, 0.38]],
    make: (k) => {
      k.slab(0, [0.15, 0.1, 0], [0.75, 0.08, 0.36], 0.04, DARK, { s: 'paint' }).block(0, [0.08, 0.185, 0], [0.64, 0.008, 0.25], RUBBER, 'rubber');
      for (const s of S) k.rod(0, [0.72, 0.12, s * 0.33], [0.86, 1.12, s * 0.3], 0.026, 0.026, STEEL, 'chrome', 9).rod(0, [0.86, 1.1, s * 0.3], [0.45, 1.0, s * 0.32], 0.022, 0.022, RUBBER, 'rubber', 9);
      screen(k, 0.86, 1.22, 0, 0.09, 0.24, GREEN, 0.4, 1.9);
    },
  },
  bag: {
    foot: [[0.65, 0, 0.2, 0.2]],
    make: (k) => void k.turned(0, [0.65, 0.75, 0], [0.65, 1.85, 0], [[0, 0.1], [0.06, 0.19], [0.94, 0.19], [1, 0.12]], '#7a2a1c', 'leather', 20).ring(0, [0.65, 1.62, 0], 0.192, 0.012, [0, 1, 0], DARK, 'leather').ring(0, [0.65, 1.0, 0], 0.192, 0.012, [0, 1, 0], DARK, 'leather').rod(0, [0.65, 1.85, 0], [0.65, HIGH - 0.1, 0], 0.012, 0.012, STEEL, 'metal', 6),
  },
  washer: {
    foot: [[0.05, 0, 0.32, 0.66]],
    make: (k) => {
      for (const s of S) for (const y of [0.42, 1.26]) {
        k.block(0, [0.06, y, s * 0.33], [0.3, 0.41, 0.32], '#c8ccc8', 'paint', undefined, 0.06).ring(0, [-0.25, y - 0.03, s * 0.33], 0.2, 0.03, [1, 0, 0], STEEL, 'chrome').ball(0, [-0.24, y - 0.03, s * 0.33], [0.05, 0.18, 0.18], '#2a4a5a', 'glass', 16);
        for (let i = 0; i < 3; i++) k.ball(0, [-0.255, y + 0.31, s * 0.33 - 0.2 + i * 0.07], 0.018, i ? '#5a6068' : GREEN, i ? 'rubber' : 'glow', 8);
      }
      k.slab(0, [0, 1.76, 0.2], [0.2, 0.08, 0.25], 0.07, '#5a8a98', { s: 'cloth', n: 0.02, f: 8 }).slab(0, [0, 1.76, -0.3], [0.2, 0.09, 0.2], 0.07, '#c8a868', { s: 'cloth', n: 0.02, f: 8 });
    },
  },
  /* ---- works ---- */
  workbench: {
    foot: [[0.72, 0, 0.34, 1.05]],
    lamp: [WARM, 1.7, 0.5],
    make: (k, c) => {
      k.block(0, [0.74, 0.86, 0], [0.34, 0.045, 1.05], WOOD, 'wood').block(0, [0.74, 0.4, 0.6], [0.28, 0.4, 0.36], c, 'paint');
      for (const x of [0.46, 1.02]) k.block(0, [x, 0.42, -0.95], [0.035, 0.42, 0.035], IRON);
      for (let i = 0; i < 4; i++) k.block(0, [0.45, 0.17 + i * 0.18, 0.6], [0.012, 0.075, 0.32], tint(c, 0.12), 'paint').rod(0, [0.42, 0.17 + i * 0.18, 0.5], [0.42, 0.17 + i * 0.18, 0.7], 0.01, 0.01, STEEL, 'chrome', 6);
      // A vice with something in it.
      k.block(0, [0.56, 0.95, -0.55], [0.08, 0.05, 0.08], '#3a5a78', 'paint').block(0, [0.5, 1.04, -0.55], [0.025, 0.06, 0.09], '#3a5a78', 'paint').block(0, [0.62, 1.04, -0.55], [0.025, 0.06, 0.09], '#3a5a78', 'paint').rod(0, [0.56, 1.08, -0.72], [0.56, 1.08, -0.3], 0.03, 0.03, COPPER, 'metal', 12).rod(0, [0.4, 1.02, -0.62], [0.4, 1.02, -0.48], 0.009, 0.009, STEEL, 'chrome', 6);
      // The board behind: spanners by size, a hammer, a saw, coils.
      k.block(0, [1.06, 1.55, 0], [0.02, 0.5, 1.02], '#6a5a44', 'wood');
      for (let i = 0; i < 6; i++) k.block(0, [1.02, 1.72, -0.85 + i * 0.12], [0.008, 0.12 + i * 0.012, 0.014], STEEL, 'chrome').ring(0, [1.02, 1.86 + i * 0.012, -0.85 + i * 0.12], 0.025 + i * 0.002, 0.008, [1, 0, 0], STEEL, 'chrome');
      k.rod(0, [1.02, 1.45, 0.05], [1.02, 1.8, 0.05], 0.014, 0.014, WOOD, 'wood', 8).block(0, [1.01, 1.82, 0.05], [0.025, 0.03, 0.075], DARK).ring(0, [1.0, 1.7, 0.4], 0.13, 0.02, [1, 0, 0], '#c87820', 'rubber').ring(0, [0.98, 1.7, 0.4], 0.09, 0.02, [1, 0, 0], '#c87820', 'rubber').ring(0, [1.0, 1.68, 0.78], 0.11, 0.016, [1, 0, 0], RUBBER, 'rubber');
      k.tube(0, [[0.98, 0.9, 0.1], [0.95, 1.3, 0.1], [0.75, 1.45, 0.05]], 0.014, 0.014, DARK, 'metal').turned(0, [0.72, 1.42, 0.04], [0.8, 1.52, 0.06], [[0, 0.09], [1, 0.03]], DARK, 'paint', 14);
      lampOn(k, [0.71, 1.41, 0.035], 0.035);
      k.ring(0, [0.72, 0.93, 0.3], 0.09, 0.035, [0, 1, 0], STEEL, 'metal').ball(0, [0.6, 0.94, 0.62], 0.04, BRASS, 'gold', 8).ring(0, [0.8, 0.925, 0.75], 0.06, 0.02, [0, 1, 0], COPPER, 'metal');
    },
  },
  lathe: {
    foot: [[0.75, 0, 0.32, 1]],
    make: (k, c) => {
      k.block(0, [0.78, 0.35, -0.7], [0.28, 0.35, 0.24], c, 'paint').block(0, [0.78, 0.35, 0.75], [0.26, 0.35, 0.18], c, 'paint').block(0, [0.78, 0.76, 0], [0.24, 0.07, 1], tint(c, -0.15), 'paint').slab(0, [0.78, 1.0, -0.72], [0.24, 0.2, 0.26], 0.05, c, { s: 'paint' });
      k.rod(0, [0.74, 1.02, -0.46], [0.74, 1.02, -0.32], 0.15, 0.15, STEEL, 'metal', 24).rod(0, [0.74, 1.02, -0.32], [0.74, 1.02, 0.5], 0.055, 0.055, '#c8ccd0', 'chrome', 18).rod(0, [0.74, 1.02, 0.5], [0.74, 1.02, 0.78], 0.03, 0.09, IRON, 'metal', 16).block(0, [0.74, 0.88, 0.72], [0.09, 0.08, 0.12], c, 'paint').block(0, [0.62, 0.89, 0.12], [0.14, 0.06, 0.11], IRON).block(0, [0.62, 0.99, 0.12], [0.03, 0.04, 0.03], STEEL, 'chrome');
      wheel(k, 0.44, 0.82, 0.12, 0.08, STEEL);
      wheel(k, 0.5, 0.92, -0.72, 0.06, DARK);
      for (let i = 0; i < 3; i++) k.ball(0, [0.53, 1.1, -0.84 + i * 0.09], 0.022, [GREEN, AMBER, RED][i], i ? 'rubber' : 'glow', 8);
      for (let i = 0; i < 14; i++) k.ring(0, [0.5 + Math.abs(Math.sin(i * 5)) * 0.5, 0.02, -0.4 + ((i * 0.37) % 1) * 0.9], 0.03, 0.006, [Math.sin(i), 1, Math.cos(i)], '#b8bec4', 'chrome');
    },
  },
  forge: {
    foot: [[0.95, 0, 0.45, 0.85]],
    lamp: [HOT, 1.0, 1.4],
    make: (k) => {
      const o = { s: 'rock' as const, k: 0.05, n: 0.02, f: 5 };
      k.slab(0, [1, 0.65, 0], [0.42, 0.65, 0.82], 0.06, '#5a4238', o).ell(0, [0.55, 0.92, 0], [0.32, 0.26, 0.46], '#5a4238', { ...o, cut: true }).slab(0, [1.05, 1.6, 0], [0.32, 0.4, 0.55], 0.1, '#4a3a34', o).rod(0, [1.1, 1.9, 0], [1.1, HIGH, 0], 0.22, 0.2, IRON, 'metal', 18);
      for (let i = 0; i < 22; i++) k.ball(0, [0.75 + Math.sin(i * 3.1) * 0.13, 0.74 + Math.abs(Math.sin(i * 1.7)) * 0.05, Math.sin(i * 5.7) * 0.32], 0.05 + (i % 3) * 0.012, i % 3 ? HOT : '#ffb03a', 'glow', 7);
      k.ring(0, [0.6, 1.0, 0], 0.4, 0.035, [1, 0, 0], IRON, 'metal').turned(0, [0.1, 0, -1.25], [0.1, 0.55, -1.25], [[0, 0.22], [0.2, 0.2], [0.5, 0.13], [0.8, 0.2], [1, 0.2]], IRON, 'metal', 12).block(0, [0.1, 0.62, -1.25], [0.12, 0.08, 0.3], IRON).horn(0, [0.1, 0.63, -0.96], [0.1, 0.66, -0.65], 0.09, IRON, [0, 0, 0], 'metal', 4).block(0, [0.1, 0.72, -1.25], [0.02, 0.02, 0.34], '#ff8a30', 'glow');
    },
  },
  press: {
    foot: [[0.7, 0, 0.4, 0.55]],
    make: (k, c) => {
      k.block(0, [0.7, 0.3, 0], [0.4, 0.3, 0.52], c, 'paint');
      for (const s of S) k.rod(0, [0.7, 0.55, s * 0.42], [0.7, 2.3, s * 0.42], 0.07, 0.07, STEEL, 'chrome', 14);
      k.block(0, [0.7, 2.35, 0], [0.36, 0.2, 0.56], c, 'paint').rod(0, [0.7, 1.5, 0], [0.7, 2.2, 0], 0.12, 0.12, STEEL, 'chrome', 18).block(0, [0.7, 1.42, 0], [0.26, 0.09, 0.36], IRON).block(0, [0.7, 0.66, 0], [0.24, 0.06, 0.3], IRON).block(0, [0.7, 0.75, 0], [0.12, 0.035, 0.16], '#ff9a40', 'glow');
      gauge(k, 0.32, 2.36, 0.2, 0.1, 1.1);
      k.tube(0, [[0.7, 2.5, -0.3], [0.9, 2.9, -0.3], [1.0, HIGH, -0.2]], 0.04, 0.04, COPPER, 'metal');
      bolts(k, [0.33, 2.2, -0.45], [0.33, 2.2, 0.45], 7, 0.022);
    },
  },
  shelves: {
    foot: [[0.1, 0, 0.36, 1.2]],
    make: (k, c) => {
      for (const x of [-0.22, 0.42]) for (const z of S) k.block(0, [x, 1.1, z * 1.17], [0.03, 1.1, 0.03], c, 'paint');
      for (let r = 0; r < 4; r++) {
        const y = 0.14 + r * 0.62;
        k.block(0, [0.1, y, 0], [0.35, 0.022, 1.18], tint(c, -0.2), 'paint').block(0, [-0.25, y, 0], [0.012, 0.045, 1.18], c, 'paint');
        if (r > 3) continue;
        for (let i = 0; i < 4; i++) {
          const q = (i * 5 + r * 3) % 7, z = -0.86 + i * 0.57;
          if (q === 0) continue;
          if (q === 3) drumlet(k, 0.08, y + 0.02, z);
          else if (q === 5) for (let j = 0; j < 3; j++) k.rod(0, [-0.12 + j * 0.17, y + 0.02, z], [-0.12 + j * 0.17, y + 0.26, z], 0.075, 0.075, [RED, '#c8a040', '#4a6a80'][j], 'paint', 14);
          else crate(k, [0.08, y + 0.17 + (q % 2) * 0.05, z], [0.26, 0.15 + (q % 2) * 0.05, 0.23], ['#8a6a3a', '#5a6a48', '#6a7480', '#a05a30'][q % 4]);
        }
      }
    },
  },
  crates: {
    foot: [[0, 0, 0.72, 0.72]],
    make: (k, c) => {
      crate(k, [-0.3, 0.36, -0.28], [0.36, 0.36, 0.36], c);
      crate(k, [0.36, 0.3, 0.3], [0.32, 0.3, 0.36], '#5a6a48', 0.15);
      crate(k, [-0.32, 0.27, 0.42], [0.3, 0.27, 0.27], '#8a6a3a', -0.1);
      crate(k, [-0.2, 0.98, -0.18], [0.29, 0.26, 0.29], '#6a7480', 0.35);
      k.slab(0, [0.4, 0.13, -0.42], [0.22, 0.13, 0.3], 0.1, '#a89468', { s: 'cloth', n: 0.03, f: 6 }).slab(0, [0.42, 0.36, -0.4], [0.2, 0.11, 0.27], 0.09, '#9a865c', { s: 'cloth', n: 0.03, f: 6, r: [0, 0.3, 0], k: 0.01 });
    },
  },
  drums: {
    foot: [[0, 0, 0.62, 0.62]],
    make: (k, c) => {
      drum(k, -0.3, -0.3, 0, c);
      drum(k, 0.32, -0.26, 0, '#3a5a78');
      drum(k, -0.28, 0.33, 0, '#a88a30');
      drum(k, 0.33, 0.35, 0, c);
      drum(k, 0, 0.02, 0.88, '#a83224');
      k.rod(0, [0, 1.76, 0.02], [0, 1.8, 0.02], 0.05, 0.05, STEEL, 'metal', 8);
    },
  },
  ammo: {
    foot: [[0.1, 0, 0.36, 1.05]],
    make: (k, c) => {
      // Shells racked nose out, brass behind.
      for (const z of S) k.block(0, [0.1, 1, z * 1.03], [0.36, 1, 0.03], c, 'paint');
      for (let r = 0; r < 4; r++) {
        k.block(0, [0.1, 0.1 + r * 0.5, 0], [0.34, 0.025, 1.02], tint(c, -0.25), 'paint');
        for (let i = 0; i < 6; i++) {
          const z = -0.83 + i * 0.333, y = 0.29 + r * 0.5;
          if ((i * 7 + r * 5) % 11 === 0) continue;
          k.rod(0, [0.42, y, z], [-0.02, y, z], 0.115, 0.115, BRASS, 'gold', 16).turned(0, [-0.02, y, z], [-0.34, y, z], [[0, 0.108], [0.3, 0.104], [0.7, 0.062], [1, 0.008]], r % 2 ? '#8a3a2a' : '#5a6a48', 'paint', 16).ring(0, [-0.05, y, z], 0.11, 0.01, [1, 0, 0], YELLOW, 'paint');
        }
      }
      k.block(0, [-0.27, 2.03, 0], [0.012, 0.07, 0.6], YELLOW, 'paint');
    },
  },
  /* ---- engineering ---- */
  engine: {
    foot: [[0, 0, 0.75, 1.9]],
    lamp: [HOT, 0.5, 0.7],
    make: (k, c) => {
      // A V diesel the length of a truck: block, two banks of heads, manifolds, turbos, the flywheel turning at its end.
      k.block(0, [0, 0.12, 0], [0.68, 0.12, 1.85], DARK).slab(0, [0, 0.72, 0], [0.46, 0.5, 1.6], 0.08, c, { s: 'paint' });
      for (const s of S) {
        k.slab(0, [s * 0.4, 1.36, 0], [0.2, 0.32, 1.55], 0.05, tint(c, 0.08), { s: 'paint', r: [0, 0, -s * 0.6], k: 0.02 });
        for (let i = 0; i < 6; i++) {
          const z = -1.28 + i * 0.51;
          k.block(0, [s * 0.58, 1.6, z], [0.2, 0.07, 0.2], tint(c, -0.2), 'paint', [0, 0, -s * 0.6]).rod(0, [s * 0.62, 1.62, z], [s * 0.74, 1.8, z], 0.05, 0.05, RED, 'paint', 12).tube(0, [[s * 0.7, 1.35, z], [s * 0.88, 1.2, z], [s * 0.86, 0.95, z + 0.1]], 0.05, 0.05, '#8a4a2a', 'metal', 9).tube(0, [[s * 0.12, 1.42, z], [s * 0.2, 1.72, z], [s * 0.42, 1.78, z]], 0.018, 0.018, COPPER, 'metal').block(0, [s * 0.47, 0.72, z], [0.02, 0.2, 0.17], tint(c, -0.3), 'paint');
        }
        k.rod(0, [s * 0.86, 0.95, -1.5], [s * 0.86, 0.95, 1.6], 0.09, 0.09, '#8a4a2a', 'metal', 14).rod(0, [s * 0.86, 0.95, 1.5], [s * 0.5, 1.7, 1.75], 0.08, 0.08, '#8a4a2a', 'metal', 12).rod(0, [s * 0.36, 1.72, 1.62], [s * 0.36, 1.72, 1.86], 0.2, 0.2, STEEL, 'metal', 20).ring(0, [s * 0.36, 1.72, 1.84], 0.2, 0.05, [0, 0, 1], IRON, 'metal');
        bolts(k, [s * 0.47, 1.12, -1.5], [s * 0.47, 1.12, 1.5], 16, 0.02);
      }
      k.rod(0, [0, 1.55, -1.5], [0, 1.55, 1.4], 0.13, 0.13, '#9aa0a4', 'metal', 18).rod(0, [0, 0.72, -1.62], [0, 0.72, -1.8], 0.5, 0.5, IRON, 'metal', 30).rod(0, [0, 0.72, -1.8], [0, 0.72, -1.86], 0.16, 0.12, STEEL, 'chrome', 16);
      for (let i = 0; i < 8; i++) k.ball(0, [Math.cos(i * 0.785) * 0.36, 0.72 + Math.sin(i * 0.785) * 0.36, -1.81], 0.035, STEEL, 'chrome', 8);
      for (let i = 0; i < 4; i++) k.ball(0, [-0.49, 0.42, -1.2 + i * 0.8], 0.045, HOT, 'glow', 8);
      k.tube(0, [[0.36, 1.92, 1.72], [0.4, 2.6, 1.6], [0.3, HIGH, 1.3]], 0.14, 0.14, '#8a4a2a', 'metal', 14);
    },
  },
  reactor: {
    foot: [[0, 0, 0.95, 0.95]],
    lamp: [TEAL, 1.5, 2.2],
    make: (k, c) => {
      k.rod(0, [0, 0, 0], [0, 0.34, 0], 0.95, 0.88, DARK, 'metal', 32).turned(0, [0, 0.3, 0], [0, 0.72, 0], [[0, 0.8], [0.5, 0.78], [1, 0.5]], c, 'paint', 32).turned(0, [0, 2.45, 0], [0, HIGH, 0], [[0, 0.5], [0.4, 0.78], [1, 0.82]], c, 'paint', 32);
      k.rod(0, [0, 0.7, 0], [0, 2.5, 0], 0.2, 0.2, '#a8fbff', 'glow', 20);
      for (let i = 0; i < 5; i++) k.ring(0, [0, 0.9 + i * 0.35, 0], 0.46, 0.055, [0, 1, 0], i % 2 ? STEEL : BRASS, i % 2 ? 'metal' : 'gold').ring(0, [0, 0.9 + i * 0.35, 0], 0.3, 0.018, [0, 1, 0], TEAL, 'glow');
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047, x = Math.cos(a), z = Math.sin(a);
        k.rod(0, [x * 0.56, 0.5, z * 0.56], [x * 0.56, 2.7, z * 0.56], 0.045, 0.045, IRON, 'metal', 12).tube(0, [[x * 0.85, 0.3, z * 0.85], [x * 1.0, 0.9, z * 1.0], [x * 0.6, 1.25, z * 0.6]], 0.045, 0.035, COPPER, 'metal', 9).ball(0, [x * 0.9, 0.36, z * 0.9], 0.04, i % 2 ? TEAL : AMBER, 'glow', 8);
      }
    },
  },
  boiler: {
    foot: [[0.55, 0, 0.75, 0.95]],
    lamp: [HOT, 0.7, 1.0],
    make: (k, c) => {
      k.rod(0, [0, 1.15, 0], [1.3, 1.15, 0], 0.85, 0.85, c, 'paint', 32).turned(0, [0, 1.15, 0], [-0.16, 1.15, 0], [[0, 0.85], [0.6, 0.7], [1, 0.4]], tint(c, -0.12), 'paint', 32);
      for (const x of [0.12, 0.65, 1.15]) k.ring(0, [x, 1.15, 0], 0.86, 0.035, [1, 0, 0], IRON, 'metal');
      for (let i = 0; i < 18; i++) k.ball(0, [0.0, 1.15 + Math.sin(i * 0.349) * 0.78, Math.cos(i * 0.349) * 0.78], 0.028, STEEL, 'metal', 6);
      // The firebox door, its fire showing through the slots.
      k.ring(0, [-0.14, 0.85, 0], 0.3, 0.045, [1, 0, 0], IRON, 'metal').rod(0, [-0.13, 0.85, 0], [-0.17, 0.85, 0], 0.28, 0.28, IRON, 'metal', 22);
      for (let i = 0; i < 5; i++) k.block(0, [-0.18, 0.72 + i * 0.065, 0], [0.006, 0.014, 0.2 - Math.abs(i - 2) * 0.03], i % 2 ? HOT : '#ffb040', 'glow');
      gauge(k, -0.13, 1.55, -0.25, 0.12, 0.7);
      gauge(k, -0.13, 1.55, 0.25, 0.12, -0.9);
      wheel(k, -0.22, 1.25, 0.55, 0.13);
      for (const s of S) k.block(0, [0.6, 0.16, s * 0.6], [0.55, 0.16, 0.12], IRON);
      k.tube(0, [[0.4, 1.95, 0], [0.4, 2.5, 0], [0.7, HIGH, 0]], 0.13, 0.13, COPPER, 'metal', 14).tube(0, [[0.9, 1.8, 0.4], [0.9, 2.4, 0.5], [0.9, HIGH, 0.5]], 0.07, 0.07, IRON, 'metal', 10);
    },
  },
  turbine: {
    foot: [[0, 0, 0.75, 1.7]],
    lamp: [TEAL, 1.0, 0.6],
    make: (k, c) => {
      k.block(0, [0, 0.16, 0], [0.7, 0.16, 1.65], DARK).turned(0, [0, 0.98, -1.5], [0, 0.98, 1.5], [[0, 0.3], [0.03, 0.5], [0.22, 0.72], [0.4, 0.74], [0.55, 0.55], [0.7, 0.5], [0.72, 0.64], [0.96, 0.64], [1, 0.3]], c, 'paint', 36);
      for (const z of [-0.84, -0.3, 0.66, 1.38]) k.ring(0, [0, 0.98, z], z < 0 ? 0.75 : 0.65, 0.04, [0, 0, 1], IRON, 'metal');
      for (let i = 0; i < 12; i++) k.block(0, [Math.cos(i * 0.524) * 0.65, 0.98 + Math.sin(i * 0.524) * 0.65, 1.02], [0.02, 0.02, 0.3], tint(c, -0.3), 'paint', [0, 0, i * 0.524]);
      k.ring(0, [0, 0.98, 0.42], 0.56, 0.016, [0, 0, 1], TEAL, 'glow').ring(0, [0, 0.98, 0.5], 0.56, 0.016, [0, 0, 1], TEAL, 'glow');
      for (const s of S) k.tube(0, [[s * 0.4, 1.5, -0.55], [s * 0.6, 2.2, -0.55], [s * 0.5, HIGH, -0.5]], 0.16, 0.16, COPPER, 'metal', 14).block(0, [s * 0.5, 0.45, -0.55], [0.08, 0.3, 0.4], IRON).block(0, [s * 0.5, 0.45, 1], [0.08, 0.3, 0.3], IRON);
      gauge(k, -0.68, 1.15, 0.86, 0.09, 0.4);
    },
  },
  pump: {
    foot: [[0.7, 0, 0.42, 0.7]],
    make: (k, c) => {
      k.block(0, [0.7, 0.08, 0], [0.42, 0.08, 0.7], DARK).turned(0, [0.7, 0.5, -0.6], [0.7, 0.5, 0], [[0, 0.1], [0.06, 0.24], [0.9, 0.24], [1, 0.16]], c, 'paint', 22).turned(0, [0.7, 0.5, 0.05], [0.7, 0.5, 0.42], [[0, 0.18], [0.3, 0.36], [0.7, 0.36], [1, 0.16]], '#4a6a80', 'paint', 26).rod(0, [0.7, 0.5, 0.4], [0.7, 0.5, 0.72], 0.13, 0.13, '#4a6a80', 'paint', 16).tube(0, [[0.7, 0.85, 0.24], [0.7, 1.5, 0.24], [0.9, 2.2, 0.24], [0.95, HIGH, 0.24]], 0.1, 0.1, '#4a6a80', 'paint', 14);
      for (let i = 0; i < 9; i++) k.ring(0, [0.7, 0.5, -0.53 + i * 0.055], 0.245, 0.01, [0, 0, 1], tint(c, -0.2), 'paint');
      wheel(k, 0.52, 1.35, 0.24, 0.15);
      gauge(k, 0.58, 1.02, 0.24, 0.075, -0.5);
      // (Its handle is a piece of its own: it moves. See tools.ts.)
      for (const s of S) k.block(0, [0.5, 0.72, -0.3 + s * 0.035], [0.045, 0.06, 0.01], IRON);
      k.rod(0, [0.5, 0.75, -0.36], [0.5, 0.75, -0.24], 0.014, 0.014, STEEL, 'chrome', 8);
    },
  },
  tank: {
    foot: [[0.35, 0, 0.72, 0.72]],
    make: (k, c) => {
      k.turned(0, [0.35, 0.2, 0], [0.35, 2.7, 0], [[0, 0.3], [0.06, 0.62], [0.14, 0.7], [0.86, 0.7], [0.94, 0.62], [1, 0.3]], c, 'paint', 32);
      for (const y of [0.55, 1.45, 2.35]) k.ring(0, [0.35, y, 0], 0.705, 0.03, [0, 1, 0], IRON, 'metal');
      for (let i = 0; i < 4; i++) k.rod(0, [0.35 + Math.cos(i * 1.57 + 0.78) * 0.52, 0, Math.sin(i * 1.57 + 0.78) * 0.52], [0.35 + Math.cos(i * 1.57 + 0.78) * 0.52, 0.45, Math.sin(i * 1.57 + 0.78) * 0.52], 0.06, 0.06, IRON, 'metal', 10);
      k.rod(0, [-0.39, 0.7, 0.18], [-0.39, 2.1, 0.18], 0.035, 0.035, '#60d0e0', 'glass', 12).rod(0, [-0.39, 0.7, 0.18], [-0.39, 1.55, 0.18], 0.024, 0.024, TEAL, 'glow', 10).ball(0, [-0.39, 0.68, 0.18], 0.05, BRASS, 'gold', 10).ball(0, [-0.39, 2.12, 0.18], 0.05, BRASS, 'gold', 10);
      wheel(k, -0.46, 0.45, -0.2, 0.12);
      k.tube(0, [[0.35, 2.68, 0], [0.35, 2.95, 0], [0.45, HIGH, 0]], 0.1, 0.1, COPPER, 'metal', 12);
      for (let i = 0; i < 7; i++) k.rod(0, [-0.4, 0.5 + i * 0.3, -0.42], [-0.12, 0.5 + i * 0.3, -0.58], 0.013, 0.013, STEEL, 'metal', 6);
    },
  },
  refinery: {
    foot: [[0.8, 0, 0.55, 0.95]],
    lamp: [AMBER, 1.2, 0.7],
    make: (k, c) => {
      for (const [z, h, r] of [[-0.55, 2.7, 0.3], [0.1, 2.2, 0.26], [0.65, 2.5, 0.2]] as const) {
        k.turned(0, [0.85, 0, z], [0.85, h, z], [[0, r * 1.2], [0.04, r], [0.93, r], [1, r * 0.4]], c, 'metal', 22);
        for (let i = 1; i < 5; i++) k.ring(0, [0.85, (h * i) / 5, z], r + 0.01, 0.022, [0, 1, 0], IRON, 'metal');
        k.tube(0, [[0.85, h, z], [0.85, h + 0.2, z], [0.85, h + 0.2, z + 0.3]], 0.05, 0.05, COPPER, 'metal', 10);
      }
      k.rod(0, [0.52, 0.6, 0.1], [0.52, 1.5, 0.1], 0.06, 0.06, AMBER, 'glow', 14).tube(0, [[0.6, 0.4, -0.55], [0.4, 0.5, -0.3], [0.5, 0.6, 0.1]], 0.045, 0.045, COPPER, 'metal', 10).tube(0, [[0.85, 1.9, 0.1], [0.6, 2.0, 0.4], [0.7, 1.7, 0.65]], 0.045, 0.045, COPPER, 'metal', 10);
      gauge(k, 0.5, 1.4, -0.55, 0.09, 0.3);
      wheel(k, 0.42, 1.05, -0.55, 0.11);
      wheel(k, 0.5, 0.95, 0.65, 0.09, YELLOW);
    },
  },
  drillrig: {
    foot: [[0.95, 0, 0.6, 0.6]],
    lamp: [AMBER, 1.3, 0.5],
    make: (k, c) => {
      for (const x of [0.45, 1.45]) for (const z of S) k.rod(0, [x, 0, z * 0.5], [x + (0.95 - x) * 0.5, HIGH, z * 0.25], 0.05, 0.045, YELLOW, 'paint', 10);
      for (let i = 0; i < 4; i++) k.rod(0, [0.5 + i * 0.05, 0.4 + i * 0.75, -0.46 + i * 0.05], [0.5 + i * 0.05, 0.8 + i * 0.7, 0.46 - i * 0.05], 0.022, 0.022, YELLOW, 'paint', 7);
      k.rod(0, [0.95, 0.2, 0], [0.95, HIGH, 0], 0.09, 0.09, STEEL, 'chrome', 16).turned(0, [0.95, 1.5, 0], [0.95, 2.1, 0], [[0, 0.16], [0.2, 0.3], [0.8, 0.3], [1, 0.16]], c, 'paint', 22).rod(0, [0.95, 0, 0], [0.95, 0.16, 0], 0.4, 0.36, DARK, 'metal', 24);
      for (let i = 0; i < 26; i++) k.block(0, [0.95 + Math.cos(i * 0.6) * 0.13, 0.2 + i * 0.045, Math.sin(i * 0.6) * 0.13], [0.07, 0.012, 0.05], '#9aa0a6', 'chrome', [0.3, -i * 0.6, 0]);
      k.block(0, [0.5, 0.95, 0.35], [0.05, 0.14, 0.18], DARK, 'paint', [0, 0, 0.3]).ball(0, [0.45, 1.0, 0.28], 0.022, GREEN, 'glow', 8).ball(0, [0.45, 1.0, 0.36], 0.022, RED, 'glow', 8);
    },
  },
  shieldgen: {
    foot: [[0, 0, 0.8, 0.8]],
    lamp: ['#60a0ff', 1.6, 1.6],
    make: (k, c) => {
      k.rod(0, [0, 0, 0], [0, 0.5, 0], 0.8, 0.62, c, 'paint', 8).ball(0, [0, 1.6, 0], 0.4, '#78b8ff', 'glow', 26);
      for (let i = 0; i < 3; i++) k.ring(0, [0, 1.6, 0], 0.62 + i * 0.05, 0.03, [Math.sin(i * 1.05), Math.cos(i * 1.05), 0.3 * i], i % 2 ? BRASS : STEEL, i % 2 ? 'gold' : 'chrome');
      for (let i = 0; i < 4; i++) k.tube(0, [[Math.cos(i * 1.57) * 0.6, 0.45, Math.sin(i * 1.57) * 0.6], [Math.cos(i * 1.57) * 0.95, 1.2, Math.sin(i * 1.57) * 0.95], [Math.cos(i * 1.57) * 0.68, 2.0, Math.sin(i * 1.57) * 0.68]], 0.07, 0.035, IRON, 'metal', 10);
    },
  },
  crystal: {
    foot: [[0, 0, 0.7, 0.7]],
    lamp: ['#c060ff', 1.4, 1.6],
    make: (k) => {
      k.rod(0, [0, 0, 0], [0, 0.3, 0], 0.72, 0.6, '#3a3044', 'rock', 10).ring(0, [0, 0.32, 0], 0.5, 0.02, [0, 1, 0], '#c060ff', 'glow');
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9, r = i ? 0.26 : 0, h = i ? 0.55 + (i % 3) * 0.2 : 1.5;
        k.turned(0, [Math.cos(a) * r, 0.3, Math.sin(a) * r], [Math.cos(a) * r * 1.9, 0.3 + h, Math.sin(a) * r * 1.9], [[0, 0.09], [0.7, i ? 0.13 : 0.2], [1, 0.005]], i % 2 ? '#8a40e0' : '#c890ff', 'glow', 6);
      }
      for (let i = 0; i < 8; i++) k.rod(0, [Math.cos(i * 0.785) * 0.62, 0.3, Math.sin(i * 0.785) * 0.62], [Math.cos(i * 0.785) * 0.62, 0.42, Math.sin(i * 0.785) * 0.62], 0.025, 0.022, CREAM, 'smooth', 8).ball(0, [Math.cos(i * 0.785) * 0.62, 0.45, Math.sin(i * 0.785) * 0.62], [0.012, 0.03, 0.012], AMBER, 'glow', 7);
    },
  },
  labtable: {
    foot: [[0.72, 0, 0.34, 1]],
    lamp: ['#80ffe0', 1.3, 0.5],
    make: (k, c) => {
      k.block(0, [0.74, 0.43, 0], [0.3, 0.43, 0.96], c, 'paint', undefined, 0.05).block(0, [0.72, 0.88, 0], [0.35, 0.025, 1], '#dce4e8', 'smooth');
      for (let i = 0; i < 5; i++) k.turned(0, [0.82, 0.9, -0.8 + i * 0.2], [0.82, 1.14, -0.8 + i * 0.2], [[0, 0.075], [0.45, 0.075], [0.7, 0.025], [1, 0.03]], ['#60ffb0', '#ff70a0', '#70b0ff', '#ffd060', '#c070ff'][i], 'glass', 16).rod(0, [0.82, 0.91, -0.8 + i * 0.2], [0.82, 0.98, -0.8 + i * 0.2], 0.066, 0.066, ['#60ffb0', '#ff70a0', '#70b0ff', '#ffd060', '#c070ff'][i], 'glow', 14);
      k.rod(0, [0.7, 0.9, 0.35], [0.7, 0.94, 0.35], 0.11, 0.1, DARK, 'metal', 16).tube(0, [[0.8, 0.92, 0.35], [0.82, 1.2, 0.35], [0.7, 1.28, 0.35]], 0.024, 0.024, STEEL, 'chrome', 9).rod(0, [0.72, 1.02, 0.35], [0.66, 1.38, 0.35], 0.032, 0.026, DARK, 'metal', 12);
      screen(k, 1.0, 1.25, 0.75, 0.17, 0.2, '#80ffe0', 0.06, 2.4);
      for (let i = 0; i < 3; i++) k.block(0, [0.58, 0.91, 0.62 + i * 0.12], [0.06, 0.003, 0.045], ['#ff7a90', '#ffd060', '#70d0ff'][i], 'glow', [0, 0.1 * i, 0], 0);
    },
  },
  gunrack: {
    foot: [[0.05, 0, 0.18, 0.9]],
    make: (k, c) => {
      k.block(0, [0.12, 1.05, 0], [0.05, 0.85, 0.9], c, 'paint').block(0, [-0.02, 0.4, 0], [0.12, 0.03, 0.88], tint(c, -0.2), 'paint').block(0, [0.02, 1.35, 0], [0.06, 0.025, 0.88], tint(c, -0.2), 'paint');
      for (let i = 0; i < 7; i++) {
        const z = -0.72 + i * 0.24;
        k.block(0, [-0.02, 0.62, z], [0.04, 0.17, 0.018], i % 3 ? DARK : '#5a4a30', i % 3 ? 'rubber' : 'wood', [0, 0, 0.06]).block(0, [-0.01, 0.95, z], [0.035, 0.18, 0.022], IRON).rod(0, [0, 1.1, z], [0.03, 1.6, z], 0.013, 0.012, DARK, 'metal', 8).block(0, [-0.07, 0.86, z], [0.03, 0.08, 0.014], DARK, 'metal', [0, 0, 0.3]);
      }
      for (let i = 0; i < 4; i++) k.ell(0, [0, 1.98, -0.6 + i * 0.4], [0.14, 0.1, 0.12], '#56603f', { s: 'paint', k: 0.01 });
    },
  },
  plinth: {
    // A gun's stand in the gallery: the gun itself, turning, is put on it as it's shown.
    foot: [[0, 0, 0.62, 0.62]],
    make: (k) => void k.rod(0, [0, 0, 0], [0, 0.12, 0], 0.62, 0.58, DARK, 'metal', 32).rod(0, [0, 0.1, 0], [0, 0.72, 0], 0.44, 0.44, '#3a4048', 'paint', 32).rod(0, [0, 0.7, 0], [0, 0.8, 0], 0.52, 0.56, IRON, 'metal', 32).ring(0, [0, 0.8, 0], 0.53, 0.014, [0, 1, 0], BRASS, 'gold'),
  },
  desk: {
    foot: [[0.62, 0, 0.3, 0.6]],
    make: (k, c) => {
      k.block(0, [0.62, 0.74, 0], [0.3, 0.025, 0.6], WOOD, 'wood');
      for (const z of S) k.block(0, [0.66, 0.36, z * 0.52], [0.24, 0.36, 0.03], IRON);
      k.block(0, [0.6, 0.77, 0.1], [0.1, 0.004, 0.14], '#e4dcc4', 'smooth', [0, 0.2, 0]).block(0, [0.66, 0.775, -0.25], [0.11, 0.012, 0.08], '#2a4a5a', 'leather', [0, -0.3, 0]).rod(0, [0.78, 0.765, 0.42], [0.78, 0.85, 0.42], 0.034, 0.036, CREAM, 'smooth', 12).tube(0, [[0.82, 0.77, -0.45], [0.84, 1.05, -0.45], [0.68, 1.12, -0.42]], 0.012, 0.012, BRASS, 'gold', 8).turned(0, [0.66, 1.08, -0.42], [0.7, 1.15, -0.43], [[0, 0.075], [1, 0.025]], '#2a6a4a', 'paint', 14);
      lampOn(k, [0.66, 1.07, -0.42], 0.03);
      chair(k, 0, 0, c);
    },
  },
  board: {
    foot: [],
    make: (k) => {
      // Pinned maps, orders and photographs, red thread between them.
      k.block(0, [0.03, 1.6, 0], [0.025, 0.55, 1.15], '#8a6a44', 'cloth').block(0, [0.02, 2.17, 0], [0.04, 0.03, 1.18], WOOD, 'wood').block(0, [0.02, 1.04, 0], [0.04, 0.03, 1.18], WOOD, 'wood');
      const at: [number, number][] = [];
      for (let i = 0; i < 9; i++) {
        const y = 1.34 + ((i * 5) % 3) * 0.27, z = -0.9 + i * 0.225;
        at.push([y, z]);
        k.block(0, [-0.002, y, z], [0.003, 0.09 + (i % 3) * 0.025, 0.085 + (i % 2) * 0.03], ['#e0d6b8', '#c8d0d0', '#d8c090'][i % 3], 'smooth', [((i * 7) % 5) * 0.05 - 0.1, 0, 0], 0).ball(0, [-0.015, y + 0.08, z], 0.013, i % 2 ? RED : TEAL, 'smooth', 6);
      }
      for (let i = 0; i < 6; i++) k.rod(0, [-0.018, at[i][0] + 0.08, at[i][1]], [-0.018, at[i + 2][0] + 0.08, at[i + 2][1]], 0.003, 0.003, RED, 'cloth', 4);
    },
  },
  jukebox: {
    foot: [[0.1, 0, 0.3, 0.42]],
    lamp: ['#ff50a0', 1.0, 0.7],
    make: (k) => {
      k.slab(0, [0.1, 0.7, 0], [0.28, 0.7, 0.4], 0.08, '#6a2a20', { s: 'wood' }).rod(0, [-0.18, 1.35, 0], [0.38, 1.35, 0], 0.4, 0.4, '#6a2a20', 'wood', 28);
      for (let i = 0; i < 3; i++) for (let q = 0; q <= 12; q++) {
        const a = (q / 12) * Math.PI, r = 0.37 - i * 0.055;
        k.ball(0, [-0.2, 1.35 + Math.sin(a) * r, Math.cos(a) * r], 0.026, ['#ff50a0', '#ffc040', '#40e0ff'][i], 'glow', 6);
      }
      k.block(0, [-0.2, 1.3, 0], [0.012, 0.13, 0.22], '#ffe0a0', 'glow');
      for (let i = 0; i < 9; i++) k.block(0, [-0.195, 0.55, -0.28 + i * 0.07], [0.012, 0.3, 0.012], BRASS, 'gold');
    },
  },
  extinguisher: {
    make: (k) => void k.rod(0, [0, 0.55, 0], [0, 1.0, 0], 0.075, 0.075, RED, 'paint', 16).ball(0, [0, 1.0, 0], [0.075, 0.05, 0.075], RED, 'paint', 14).rod(0, [0, 1.03, 0], [0, 1.1, 0], 0.025, 0.02, DARK, 'metal', 8).block(0, [-0.03, 1.12, 0], [0.06, 0.012, 0.014], DARK).tube(0, [[0, 1.07, 0.02], [-0.02, 0.95, 0.12], [-0.02, 0.65, 0.1]], 0.013, 0.013, RUBBER, 'rubber').block(0, [0.08, 0.8, 0], [0.012, 0.32, 0.1], IRON),
  },
};
function drumlet(k: Sculpt, x: number, y: number, z: number): void {
  k.rod(0, [x, y, z], [x, y + 0.36, z], 0.17, 0.17, '#a83224', 'paint', 16).ring(0, [x, y + 0.18, z], 0.172, 0.01, [0, 1, 0], '#8a2a1c', 'paint').rod(0, [x, y + 0.36, z], [x, y + 0.38, z], 0.15, 0.15, '#5a1a10', 'metal', 14);
}

/* ------------------------------------------------------------------ */
/* The ship's own structure, a cell at a time                           */
/* ------------------------------------------------------------------ */

const W = CELL / 2, T = 0.09;
/** A wall panel runs along z about its middle at the floor; the same on both faces. */
const wallFrame = (k: Sculpt, c: string): void => {
  for (const s of S) {
    k.block(0, [0, HIGH / 2, s * (W - 0.07)], [T + 0.05, HIGH / 2, 0.07], tint(c, -0.28), 'paint', undefined, 0.2);
    for (const q of S) {
      k.block(0, [q * (T + 0.012), 0.16, 0], [0.02, 0.16, W - 0.14], tint(c, -0.42), 'paint').block(0, [q * (T + 0.01), 1.02, 0], [0.022, 0.03, W - 0.14], BRASS, 'gold');
      bolts(k, [q * (T + 0.062), 0.3, s * (W - 0.07)], [q * (T + 0.062), HIGH - 0.3, s * (W - 0.07)], 6, 0.017);
    }
  }
  k.block(0, [0, HIGH - 0.12, 0], [T + 0.03, 0.12, W], tint(c, -0.35), 'paint');
};
const PARTS: Record<string, Make> = {
  floor: (k, c) => {
    k.block(0, [0, -0.06, 0], [W - 0.004, 0.06, W - 0.004], c, 'metal', undefined, 0.12);
    for (const s of S) for (const q of S) k.rod(0, [s * (W - 0.1), -0.01, q * (W - 0.1)], [s * (W - 0.1), 0.006, q * (W - 0.1)], 0.022, 0.018, STEEL, 'metal', 8);
  },
  planks: (k, c) => {
    k.block(0, [0, -0.08, 0], [W, 0.06, W], DARK, 'rubber');
    for (let i = 0; i < 13; i++) for (const s of S) {
      const z = -W + (i + 0.5) * (CELL / 13), cut = ((i * 5) % 7) / 7 * 0.9 - 0.45;
      k.block(0, [s < 0 ? (-W + cut) / 2 : (W + cut) / 2, -0.015, z], [(s < 0 ? cut + W : W - cut) / 2 - 0.004, 0.015, CELL / 26 - 0.004], tint(c, Math.sin(i * 7.7 + s * 3) * 0.14), 'wood', undefined, 0.3);
    }
  },
  tiles: (k, c) => {
    k.block(0, [0, -0.08, 0], [W, 0.06, W], '#5a6064', 'rubber');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) k.block(0, [-W + (i + 0.5) * CELL / 4, -0.012, -W + (j + 0.5) * CELL / 4], [CELL / 8 - 0.008, 0.012, CELL / 8 - 0.008], (i + j) % 2 ? c : tint(c, -0.22), 'smooth', undefined, 0.5);
  },
  spine: (k, c) => {
    // Half the corridor: plate toward the wall, grating toward the middle with a light under it (its middle side is +x).
    k.block(0, [-0.42, -0.06, 0], [W - 0.42, 0.06, W - 0.004], c, 'metal', undefined, 0.12).block(0, [W - 0.42, -0.2, 0], [0.42, 0.02, W], '#0e1114', 'rubber').block(0, [W - 0.12, -0.15, 0], [0.05, 0.012, W], '#c88a3a', 'glow');
    for (let i = 0; i < 26; i++) k.block(0, [W - 0.42, -0.02, -W + (i + 0.5) * 0.1], [0.4, 0.018, 0.01], IRON, 'metal', undefined, 0);
    for (let i = 0; i < 4; i++) k.block(0, [W - 0.8 + i * 0.26, -0.018, 0], [0.008, 0.02, W], IRON, 'metal', undefined, 0);
    k.block(0, [W - 0.86, 0.002, 0], [0.03, 0.004, W], YELLOW, 'paint', undefined, 0);
    for (const q of S) k.rod(0, [-W + 0.16, -0.01, q * (W - 0.1)], [-W + 0.16, 0.006, q * (W - 0.1)], 0.022, 0.018, STEEL, 'metal', 8);
  },
  ceiling: (k, c) => {
    k.block(0, [0, HIGH + 0.05, 0], [W, 0.05, W], c, 'paint', undefined, 0.1).block(0, [0, HIGH - 0.07, -W + 0.1], [W, 0.1, 0.1], tint(c, -0.2), 'paint').block(0, [0, HIGH - 0.18, -W + 0.1], [W, 0.02, 0.14], tint(c, -0.25), 'paint');
  },
  lamp: (k) => {
    k.slab(0, [0, HIGH - 0.09, 0], [0.16, 0.055, 0.72], 0.04, '#3a4046', { s: 'paint' }).block(0, [0, HIGH - 0.15, 0], [0.11, 0.012, 0.64], WARM, 'glow');
    for (const z of [-0.42, 0, 0.42]) k.block(0, [0, HIGH - 0.165, z], [0.13, 0.008, 0.012], '#3a4046', 'metal');
  },
  cage: (k) => {
    k.rod(0, [0, HIGH - 0.05, 0], [0, HIGH - 0.12, 0], 0.12, 0.12, IRON, 'metal', 16).ball(0, [0, HIGH - 0.2, 0], [0.075, 0.11, 0.075], WARM, 'glow', 14);
    for (let i = 0; i < 6; i++) k.tube(0, [[Math.cos(i * 1.047) * 0.11, HIGH - 0.12, Math.sin(i * 1.047) * 0.11], [Math.cos(i * 1.047) * 0.12, HIGH - 0.26, Math.sin(i * 1.047) * 0.12], [0, HIGH - 0.35, 0]], 0.007, 0.007, BRASS, 'gold', 5);
    k.ring(0, [0, HIGH - 0.22, 0], 0.118, 0.007, [0, 1, 0], BRASS, 'gold');
  },
  /** Pipes and cable trays along the Spine's ceiling, running along z. */
  pipes: (k) => {
    for (const [x, y, r, c] of [[0.0, 0.16, 0.085, COPPER], [0.2, 0.13, 0.055, STEEL], [0.35, 0.15, 0.07, '#7a3a2a'], [0.5, 0.12, 0.04, BRASS]] as const) k.rod(0, [x, HIGH - y, -W], [x, HIGH - y, W], r, r, c, c === '#7a3a2a' ? 'paint' : 'metal', 14).rod(0, [x, HIGH - y, 0.52], [x, HIGH - y, 0.6], r * 1.35, r * 1.35, tint(c, -0.1), 'metal', 14);
    k.block(0, [0.25, HIGH - 0.03, -0.6], [0.36, 0.02, 0.03], IRON).block(0, [-0.24, HIGH - 0.16, 0], [0.11, 0.012, W], IRON);
    for (let i = 0; i < 4; i++) k.rod(0, [-0.31 + i * 0.045, HIGH - 0.13 + (i % 2) * 0.01, -W], [-0.31 + i * 0.045, HIGH - 0.13 + (i % 2) * 0.01, W], 0.018, 0.018, [RUBBER, '#a83224', RUBBER, '#3a5a78'][i], 'rubber', 7);
  },
  wall: (k, c) => {
    wallFrame(k, c);
    k.block(0, [0, 0.68, 0], [T, 0.36, W - 0.13], tint(c, -0.12), 'paint', undefined, 0.1).block(0, [0, 2.05, 0], [T, 1.02, W - 0.13], c, 'paint', undefined, 0.1);
    for (const q of S) k.block(0, [q * T, 2.05, 0], [0.022, 0.84, W - 0.32], tint(c, 0.08), 'paint', undefined, 0.6);
  },
  wallpipes: (k, c) => {
    PARTS.wall(k, c);
    for (const q of S) {
      k.rod(0, [q * (T + 0.1), 0.05, -0.62], [q * (T + 0.1), HIGH - 0.2, -0.62], 0.05, 0.05, COPPER, 'metal', 12).rod(0, [q * (T + 0.09), 0.05, -0.45], [q * (T + 0.09), HIGH - 0.2, -0.45], 0.034, 0.034, STEEL, 'metal', 10).tube(0, [[q * (T + 0.1), 1.5, -0.62], [q * (T + 0.13), 1.5, -0.1], [q * (T + 0.1), 1.5, 0.2]], 0.035, 0.035, COPPER, 'metal', 9);
      for (const y of [0.5, 2.6]) k.block(0, [q * (T + 0.07), y, -0.54], [0.05, 0.03, 0.2], IRON);
      k.rod(0, [q * (T + 0.03), 1.5, 0.3], [q * (T + 0.13), 1.5, 0.3], 0.13, 0.13, BRASS, 'gold', 20).rod(0, [q * (T + 0.13), 1.5, 0.3], [q * (T + 0.135), 1.5, 0.3], 0.108, 0.108, '#e8dcc0', 'smooth', 20).block(0, [q * (T + 0.14), 1.53, 0.32], [0.003, 0.05, 0.006], RED, 'smooth', [-0.6 * q, 0, 0], 0);
      k.ring(0, [q * (T + 0.2), 0.85, -0.62], 0.11, 0.013, [1, 0, 0], RED, 'paint').rod(0, [q * (T + 0.1), 0.85, -0.62], [q * (T + 0.2), 0.85, -0.62], 0.014, 0.014, STEEL, 'metal', 6);
    }
  },
  wallbox: (k, c) => {
    PARTS.wall(k, c);
    for (const q of S) {
      k.block(0, [q * (T + 0.07), 1.5, 0.3], [0.07, 0.3, 0.24], '#5a626a', 'paint').block(0, [q * (T + 0.145), 1.6, 0.3], [0.004, 0.09, 0.17], TEAL, 'glow', undefined, 0);
      for (let i = 0; i < 4; i++) k.ball(0, [q * (T + 0.145), 1.36, 0.16 + i * 0.09], 0.016, [GREEN, GREEN, AMBER, RED][i], 'glow', 7);
      k.tube(0, [[q * (T + 0.05), 1.8, 0.3], [q * (T + 0.06), 2.4, 0.34], [q * (T + 0.05), HIGH - 0.2, 0.3]], 0.024, 0.024, RUBBER, 'rubber').block(0, [q * (T + 0.02), 2.45, -0.45], [0.03, 0.2, 0.3], '#3a4046');
      for (let i = 0; i < 6; i++) k.block(0, [q * (T + 0.05), 2.32 + i * 0.052, -0.45], [0.016, 0.008, 0.26], '#6a7278', 'metal', [0, 0, q * 0.6], 0);
    }
  },
  window: (k, c) => {
    wallFrame(k, c);
    k.block(0, [0, 0.55, 0], [T + 0.03, 0.5, W - 0.13], tint(c, -0.1), 'paint', undefined, 0.1).block(0, [0, 2.86, 0], [T + 0.03, 0.34, W - 0.13], c, 'paint', undefined, 0.1);
    for (const s of S) k.block(0, [0, 1.8, s * (W - 0.25)], [T + 0.03, 0.76, 0.12], c, 'paint', undefined, 0.2);
    for (const q of S) {
      const x = q * (T + 0.05), h = 0.735, w = W - 0.36;
      for (const s of S) k.rod(0, [x, 1.8 - h, s * w], [x, 1.8 + h, s * w], 0.035, 0.035, BRASS, 'gold', 10).rod(0, [x, 1.8 + s * h, -w], [x, 1.8 + s * h, w], 0.035, 0.035, BRASS, 'gold', 10);
      for (const s of S) for (const r of S) k.ball(0, [x, 1.8 + r * h, s * w], 0.055, BRASS, 'gold', 10);
    }
  },
  /** Over an open side. */
  header: (k, c) => {
    k.block(0, [0, HIGH - 0.24, 0], [T + 0.04, 0.24, W], tint(c, -0.2), 'paint', undefined, 0.15);
    for (const q of S) k.block(0, [q * (T + 0.045), HIGH - 0.44, 0], [0.012, 0.025, W], BRASS, 'gold');
  },
  column: (k, c) => {
    k.block(0, [0, HIGH / 2, 0], [0.13, HIGH / 2, 0.13], tint(c, -0.25), 'paint', undefined, 0.22).block(0, [0, 0.2, 0], [0.17, 0.2, 0.17], tint(c, -0.45), 'paint').block(0, [0, HIGH - 0.45, 0], [0.17, 0.1, 0.17], BRASS, 'gold');
    for (let i = 0; i < 4; i++) k.block(0, [Math.cos(i * 1.571) * 0.132, 1.3, Math.sin(i * 1.571) * 0.132], [i % 2 ? 0.05 : 0.004, 0.22, i % 2 ? 0.004 : 0.05], i % 2 ? YELLOW : AMBER, i % 2 ? 'paint' : 'glow');
  },
  /** The front of a lift: cage posts and a header, the gate left open. */
  liftgate: (k) => {
    k.block(0, [0, HIGH - 0.3, 0], [0.12, 0.3, W], '#4a4038', 'paint', undefined, 0.1).block(0, [0, HIGH / 2, W - 0.1], [0.14, HIGH / 2, 0.1], '#4a4038', 'paint').block(0, [0, HIGH / 2, -W + 0.1], [0.14, HIGH / 2, 0.1], '#4a4038', 'paint');
    for (let i = 0; i < 6; i++) k.block(0, [0, 1.4, -W + 0.26 + i * 0.075], [0.02, 1.36, 0.008], BRASS, 'gold');
    for (const q of S) k.block(0, [q * 0.125, HIGH - 0.3, 0], [0.004, 0.08, 0.4], AMBER, 'glow');
  },
};

const cache = new Map<string, THREE.BufferGeometry>();
/** A fitting (or a piece of the ship) in a colour, sculpted the first time it's asked for. */
export function fitting(kind: string, col = '#5a646c'): THREE.BufferGeometry {
  const key = `${kind}|${col}`;
  let g = cache.get(key);
  if (!g) {
    const k = new Kit({ cell: 0.055, q: 1 });
    (PARTS[kind] ?? FITS[kind].make)(k, col);
    cache.set(key, (g = k.geometry()));
  }
  return g;
}
export const isMade = (kind: string, col: string): boolean => cache.has(`${kind}|${col}`);
