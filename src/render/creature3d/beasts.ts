import { blend, cellFor, claws, finish, GORE, HORN, IRON, qFor, Sculpt, SIDES, STEEL, TAU, thrust, tint, TOOTH, windup, type Built, type Kind, type Lod, type V3 } from './kit';
import type { Spec } from './rigs';

/**
 * Four-legged things over a real animal's frame: deep chest, tucked waist, shoulder and haunch muscle, legs that bend
 * the right way (elbows back, hocks back), a skull with a muzzle and a jaw full of teeth that opens on the bite.
 */

interface Beast {
  /** Leg length, body length (hip to shoulder), chest and haunch radius, waist, leg thickness. */
  leg: number;
  len: number;
  chest: number;
  haunch: number;
  waist: number;
  lr: number;
  /** Skull size, muzzle length, neck length and rise. */
  hs: number;
  muz: number;
  neck: number;
  rise: number;
  tail: number;
  tr: number;
  /** How far the legs splay out. */
  splay: number;
}
const BEASTS: Record<Spec['quad'], Beast> = {
  dog: { leg: 0.95, len: 1.25, chest: 0.36, haunch: 0.3, waist: 0.2, lr: 0.1, hs: 0.24, muz: 0.34, neck: 0.42, rise: 0.28, tail: 0.85, tr: 0.07, splay: 0.05 },
  hound: { leg: 1.05, len: 1.25, chest: 0.34, haunch: 0.28, waist: 0.17, lr: 0.09, hs: 0.24, muz: 0.36, neck: 0.42, rise: 0.3, tail: 0.75, tr: 0.05, splay: 0.05 },
  boar: { leg: 0.62, len: 1.2, chest: 0.6, haunch: 0.46, waist: 0.46, lr: 0.13, hs: 0.36, muz: 0.42, neck: 0.3, rise: -0.05, tail: 0.3, tr: 0.04, splay: 0.02 },
  rat: { leg: 0.42, len: 1, chest: 0.3, haunch: 0.4, waist: 0.32, lr: 0.075, hs: 0.21, muz: 0.28, neck: 0.22, rise: 0.05, tail: 1.5, tr: 0.055, splay: 0.12 },
  goat: { leg: 1.05, len: 1.15, chest: 0.38, haunch: 0.34, waist: 0.32, lr: 0.075, hs: 0.21, muz: 0.32, neck: 0.5, rise: 0.5, tail: 0.25, tr: 0.06, splay: 0.02 },
  lizard: { leg: 0.5, len: 1.4, chest: 0.36, haunch: 0.36, waist: 0.33, lr: 0.11, hs: 0.28, muz: 0.42, neck: 0.32, rise: 0.05, tail: 1.6, tr: 0.2, splay: 0.4 },
  beast: { leg: 1, len: 1.35, chest: 0.48, haunch: 0.36, waist: 0.24, lr: 0.13, hs: 0.31, muz: 0.4, neck: 0.42, rise: 0.12, tail: 1.05, tr: 0.09, splay: 0.12 },
  behemoth: { leg: 1.15, len: 2, chest: 0.98, haunch: 0.84, waist: 0.84, lr: 0.3, hs: 0.56, muz: 0.62, neck: 0.6, rise: 0, tail: 1.5, tr: 0.26, splay: 0.12 },
};

export function quad(s: Spec, lod: Lod): Built {
  const v = s.quad, B = BEASTS[v], big = v === 'behemoth', hoof = v === 'boar' || v === 'goat' || big, chrome = v === 'hound';
  const k = new Sculpt({ cell: cellFor(lod, big ? 0.09 : 0.052), q: qFor(lod) });
  const kd: Kind = chrome ? 'metal' : v === 'lizard' || big ? 'scale' : v === 'beast' ? 'skin' : 'fur';
  const N = chrome ? 0 : v === 'lizard' ? 0.012 : big ? 0.035 : 0.03, F = big ? 3 : 8;
  const c = chrome ? blend(s.body, '#8a949e', 0.5) : s.body, under = chrome ? '#22262b' : blend(s.body, '#d8c8a8', v === 'beast' ? 0.15 : 0.32), dk = s.dark;
  const o = (kk: number, kind: Kind = kd, n = N): { k: number; s: Kind; n: number; f: number } => ({ k: kk, s: kind, n, f: F });
  const sy = B.leg + B.chest * 0.32, hy = B.leg + B.haunch * 0.3, X = B.len / 2;
  const hips = k.bone(0, -X, hy, 0), ribs = k.bone(hips, 0, (sy + hy) / 2, 0), neck = k.bone(ribs, X + B.chest * 0.45, sy + B.chest * 0.25, 0);
  const hx = X + B.chest * 0.45 + B.neck, hhy = sy + B.chest * 0.25 + B.rise;
  const head = k.bone(neck, hx, hhy, 0), jaw = k.bone(head, hx + B.hs * 0.15, hhy - B.hs * 0.35, 0);

  // Trunk.
  k.ell(ribs, [X * 0.62, sy, 0], [B.chest * 1.25, B.chest, B.chest * 0.82], c, o(0.1));
  k.ell(ribs, [X * 0.7, sy + B.chest * 0.45, 0], [B.chest * 0.85, B.chest * 0.55, B.chest * 0.55], c, o(0.15));
  k.limb(ribs, [X * 0.5, sy, 0], [-X * 0.8, hy + B.waist * 0.35, 0], B.chest * 0.78, B.waist, c, o(0.18));
  k.ell(hips, [-X, hy, 0], [B.haunch * 1.05, B.haunch, B.haunch * 0.85], c, o(0.14));
  k.ell(ribs, [X * 0.2, sy - B.chest * 0.6, 0], [B.len * 0.5, B.chest * 0.42, B.chest * 0.5], under, o(0.16));
  if (!chrome && !big && v !== 'boar') for (let i = 0; i < 5; i++) for (const sd of SIDES) k.limb(ribs, [X * 0.55 - i * 0.13, sy + B.chest * 0.35, sd * B.chest * 0.6], [X * 0.45 - i * 0.13, sy - B.chest * 0.6, sd * B.chest * 0.55], 0.022, 0.018, c, o(0.06, kd, 0));
  // Neck, skull, muzzle.
  k.limb(neck, [X * 0.8, sy + B.chest * 0.3, 0], [hx - B.hs * 0.3, hhy, 0], B.chest * (big ? 0.72 : 0.68), B.hs * 0.72, c, o(0.16));
  const H = B.hs, M = B.muz;
  const P = (a: number, b: number, z: number): V3 => [hx + a * H, hhy + b * H, z * H];
  const mr = v === 'boar' ? 0.42 : v === 'lizard' ? 0.36 : big ? 0.5 : v === 'rat' ? 0.22 : v === 'goat' ? 0.3 : 0.27;
  k.ell(head, P(0.05, 0.12, 0), [H * 0.95, H * 0.72, H * 0.72], c, o(0.06));
  k.limb(head, P(0.5, -0.02, 0), [hx + H * 0.75 + M * 0.85, hhy - H * 0.1, 0], H * 0.46, H * mr, c, o(0.07));
  k.limb(head, P(0.3, 0.3, 0), [hx + H * 0.7 + M * 0.8, hhy + H * 0.08, 0], H * 0.22, H * 0.15, c, o(0.07));
  for (const sd of SIDES) {
    k.ell(head, P(0.28, 0.05, sd * 0.5), [H * 0.36, H * 0.4, H * 0.24], c, o(0.08));
    k.ell(head, P(0.52, 0.42, sd * 0.38), [H * 0.3, H * 0.13, H * 0.18], c, o(0.05));
    k.ell(head, P(0.7, 0.24, sd * 0.42), [H * 0.18, H * 0.12, H * 0.12], '#120a08', { ...o(0.02), cut: true });
    k.eye(head, P(0.62, 0.24, sd * 0.41), H * 0.15, s.glow);
    k.ell(head, [hx + H * 0.75 + M * 1.02, hhy + H * 0.05, sd * H * 0.14], [H * 0.1, H * 0.07, H * 0.07], '#0a0606', { ...o(0.015), cut: true });
  }
  k.ell(head, [hx + H * 0.78 + M * 1.02, hhy + H * 0.02, 0], [H * 0.2, H * 0.17, H * (v === 'boar' ? 0.42 : 0.24)], v === 'boar' || v === 'rat' ? '#b07a72' : '#17110f', { ...o(0.03, 'flesh', 0), k: 0.03 });
  // The mouth: the gum line up top, the jaw on its own joint.
  const x0 = hx + H * 0.45, x1 = hx + H * 0.72 + M * 0.95, tz = H * Math.max(0.24, mr * 0.8);
  k.slab(head, [(x0 + x1) / 2, hhy - H * 0.42, 0], [(x1 - x0) / 2, H * 0.1, tz * 0.95], 0.02, GORE, { k: 0.02, s: 'flesh', cut: true });
  k.limb(jaw, P(0.05, -0.42, 0), [x1 - H * 0.12, hhy - H * 0.55, 0], H * 0.32, H * mr * 0.62, c, o(0.05));
  if (!hoof || v === 'boar' || big) for (const sd of SIDES) {
    const n = big ? 6 : 5;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), fang = i === n - 1 ? 2.1 : i === n - 2 ? 1.3 : 0.9, x = x0 + (x1 - x0) * (0.25 + t * 0.72);
      k.horn(head, [x, hhy - H * 0.3, sd * tz * (1 - t * 0.28)], [x + H * 0.03, hhy - H * (0.3 + 0.17 * fang), sd * tz * (1 - t * 0.28)], H * 0.06, TOOTH, [0, 0, 0], 'bone', 2);
      k.horn(jaw, [x - H * 0.06, hhy - H * 0.47, sd * tz * (0.9 - t * 0.28)], [x - H * 0.06, hhy - H * (0.47 - 0.14 * fang), sd * tz * (0.9 - t * 0.28)], H * 0.055, TOOTH, [0, 0, 0], 'bone', 2);
    }
  }
  k.ell(jaw, [x1 - H * 0.5, hhy - H * 0.44, 0], [H * 0.5, H * 0.07, H * 0.16], '#a83a3a', { k: 0.01, s: 'flesh' });
  // Ears, horns, tusks.
  for (const sd of SIDES) {
    if (v === 'dog' || v === 'hound') k.plate(head, [P(-0.25, 0.6, sd * 0.3), P(0.12, 0.62, sd * 0.42), P(-0.28, 1.42, sd * 0.62)], H * 0.12, chrome ? tint(c, -0.2) : dk, chrome ? 'metal' : 'fur');
    if (v === 'rat') k.ell(head, P(-0.3, 0.75, sd * 0.62), [H * 0.12, H * 0.42, H * 0.36], '#a8786e', { k: 0.02, s: 'skin' });
    if (v === 'boar') {
      k.horn(jaw, P(1.15, -0.42, sd * 0.34), P(1.55, 0.55, sd * 0.78), H * 0.12, TOOTH, [H * 0.45, -H * 0.1, sd * H * 0.2], 'bone', 6).horn(head, P(1.3, -0.25, sd * 0.36), P(1.5, 0.35, sd * 0.6), H * 0.08, TOOTH, [H * 0.2, 0, sd * H * 0.15], 'bone', 4);
      k.plate(head, [P(-0.3, 0.55, sd * 0.45), P(0.02, 0.62, sd * 0.5), P(-0.1, 1.05, sd * 0.85)], H * 0.12, dk, 'fur');
    }
    if (v === 'goat') k.horn(head, P(0, 0.6, sd * 0.26), P(-1.15, 0.35, sd * 0.85), H * 0.24, tint(HORN, -0.25), [-H * 0.55, H * 1.35, sd * H * 0.25], 'bone', 12);
    if (v === 'beast') k.horn(head, P(-0.1, 0.5, sd * 0.42), P(-0.95, 1.25, sd * 0.95), H * 0.17, HORN, [-H * 0.35, -H * 0.1, sd * H * 0.2], 'bone', 6).horn(head, P(0.35, 0.5, sd * 0.45), P(0.2, 1.05, sd * 0.8), H * 0.1, HORN, [0, 0, 0], 'bone', 4);
    if (big) k.horn(head, P(-0.1, 0.4, sd * 0.6), P(1.35, 0.75, sd * 1.25), H * 0.26, HORN, [-H * 0.35, H * 0.25, sd * H * 0.75], 'bone', 10);
    if (v === 'lizard') for (let i = 0; i < 3; i++) k.horn(head, P(-0.35 - i * 0.12, 0.3 - i * 0.22, sd * (0.6 + i * 0.06)), P(-0.95 - i * 0.05, 0.5 - i * 0.3, sd * (0.95 + i * 0.1)), H * 0.1, HORN, [0, 0, 0], 'bone', 3);
  }
  if (v === 'goat') k.limb(jaw, P(0.9, -0.6, 0), P(0.75, -1.35, 0), H * 0.16, H * 0.03, under, o(0.03));
  if (big) k.horn(head, [hx + H * 0.7 + M * 0.7, hhy + H * 0.25, 0], [hx + H * 0.9 + M * 0.9, hhy + H * 1.5, 0], H * 0.24, HORN, [H * 0.3, 0, 0], 'bone', 7);
  // The back: bristles, spines, armour, chrome.
  const ridge = (n: number, h: number, r: number, col: string, kk: Kind, w = 0): void => {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = X * 1.05 - t * B.len * 1.08, y = sy + (hy - sy) * t + (B.chest * (1 - t) + B.haunch * t) * 0.86, q = Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) * 0.7 + 0.4;
      for (const sd of w ? SIDES : [0]) k.horn(t > 0.7 ? hips : ribs, [x, y - 0.03, sd * w], [x - h * 0.45, y + h * q, sd * w * 1.6], r * q, col, [h * 0.12, 0, 0], kk, 4);
    }
  };
  if (v === 'boar') ridge(14, 0.32, 0.055, dk, 'fur', 0.07);
  if (v === 'dog') ridge(12, 0.16, 0.05, dk, 'fur', 0.05);
  if (v === 'beast') {
    ridge(9, 0.42, 0.075, HORN, 'bone');
    ridge(7, 0.22, 0.05, HORN, 'bone', 0.16);
    k.ell(ribs, [X * 0.2, sy + B.chest * 0.75, 0], [B.len * 0.55, 0.16, 0.22], dk, { k: 0.12, s: 'chitin', paint: true });
  }
  if (v === 'lizard') ridge(12, 0.2, 0.05, tint(s.body, -0.45), 'bone');
  if (chrome) {
    for (let i = 0; i < 6; i++) {
      const t = i / 5, x = X * 0.95 - t * B.len, y = sy + (hy - sy) * t, r = B.chest * (1 - t) + B.waist * 1.3 * t;
      k.block(ribs, [x, y + r * 0.9, 0], [0.085, 0.06, r * 0.5], tint(c, 0.15), 'metal', [0, 0, 0.18]).block(ribs, [x - 0.1, y + r * 0.86, 0], [0.012, 0.03, r * 0.3], s.glow, 'glow');
    }
    for (const sd of SIDES) k.slab(ribs, [X * 0.72, sy + 0.02, sd * B.chest * 0.74], [0.26, 0.24, 0.05], 0.05, tint(c, 0.2), { k: 0.012, s: 'metal' }).slab(hips, [-X, hy + 0.05, sd * B.haunch * 0.75], [0.22, 0.2, 0.05], 0.05, tint(c, 0.2), { k: 0.012, s: 'metal' }).tube(neck, [[X * 0.6, sy + 0.1, sd * 0.24], [X + 0.25, hhy + 0.05, sd * 0.3], [hx - H * 0.2, hhy, sd * H * 0.5]], 0.03, 0.03, '#15171a', 'rubber');
  }
  if (big) {
    // Overlapping plates of shell, knobbed, down the back and over the shoulders.
    const sh = blend(s.accent, '#4a4438', 0.35);
    for (let i = 0; i < 6; i++) {
      const t = i / 5, x = X * 1.05 - t * B.len * 1.15, y = sy + (hy - sy) * t, r = (B.chest * (1 - t) + B.haunch * t) * 1.06;
      k.ell(i > 4 ? hips : ribs, [x, y + r * 0.34, 0], [0.34, r * 0.82, r * 1.02], tint(sh, (i % 2) * 0.08), { k: 0.02, s: 'chitin', n: 0.03, f: 4, r: [0, 0, 0.2] });
      for (let j = -2; j <= 2; j++) k.horn(i > 4 ? hips : ribs, [x - 0.05, y + r * (0.36 + 0.74 * Math.cos(j * 0.42)), Math.sin(j * 0.42) * r * 0.95], [x - 0.24, y + r * (0.36 + (j === 0 ? 1.4 : 1.08) * Math.cos(j * 0.42)), Math.sin(j * 0.42) * r * 1.35], 0.11, HORN, [0, 0, 0], 'bone', 3);
    }
    for (const sd of SIDES) k.ell(ribs, [X * 0.8, sy + 0.1, sd * B.chest * 0.78], [0.5, 0.46, 0.2], tint(sh, -0.1), { k: 0.03, s: 'chitin', n: 0.03, f: 4 });
  }
  // Tail, in three joints.
  const tails: number[] = [];
  let par = hips, tx = -X - B.haunch * 0.85, ty = hy + B.haunch * 0.35;
  for (let i = 0; i < 3; i++) {
    const b = k.bone(par, tx, ty, 0), nx = tx - B.tail / 3, ny = ty - B.tail * (v === 'boar' ? 0.02 : 0.07);
    const r = B.tr * (1 - i / 3), r2 = B.tr * (1 - (i + 1) / 3) + 0.012;
    const kk: Kind = v === 'rat' ? 'skin' : kd;
    if (i === 0) k.limb(hips, [-X - B.haunch * 0.4, hy + B.haunch * 0.25, 0], [tx, ty, 0], B.tr * 1.7, B.tr, v === 'rat' ? '#a8786e' : c, o(0.1, kk));
    if (chrome) k.tube(b, [[tx, ty, 0], [nx, ny, 0]], r, r2, STEEL, 'metal');
    else k.limb(b, [tx, ty, 0], [nx, ny, 0], r, r2, v === 'rat' ? '#a8786e' : c, o(0.05, kk));
    if ((v === 'dog') && i > 0) k.ell(b, [(tx + nx) / 2, (ty + ny) / 2, 0], [B.tail * 0.2, 0.09, 0.08], i === 2 ? dk : c, o(0.08, 'fur', 0.04));
    if (big || v === 'beast') for (const sd of SIDES) k.horn(b, [nx + 0.1, ny + r2, sd * r2 * 0.5], [nx - 0.12 * (big ? 2 : 1), ny + (big ? 0.42 : 0.2), sd * (big ? 0.4 : 0.16)], r2 * 0.6 + 0.02, HORN, [0, 0, 0], 'bone', 3);
    if (chrome && i === 2) k.plate(b, [[nx + 0.1, ny - 0.02, 0], [nx - 0.32, ny + 0.02, 0], [nx - 0.05, ny + 0.12, 0]], 0.03, STEEL, 'metal');
    tails.push(b);
    par = b;
    tx = nx;
    ty = ny;
  }
  if (big) k.ball(tails[2], [tx, ty, 0], [0.3, 0.24, 0.26], tint(HORN, -0.2), 'bone');
  // Legs: shoulder/hip, elbow/knee, wrist/hock, paw.
  const legs: { a: number; b: number; c: number; d: number; ph: number; front: boolean }[] = [];
  for (const [front, sd, ph] of [[true, -1, 0], [true, 1, 0.5], [false, -1, 0.5], [false, 1, 0]] as const) {
    const x = front ? X * 0.78 : -X, y = front ? sy - B.chest * 0.2 : hy, R = front ? B.chest : B.haunch, z = sd * R * 0.62, zo = sd * (R * 0.62 + B.splay);
    const L = y, bx = front ? x - L * 0.12 : x + L * 0.2, by = y - L * (front ? 0.42 : 0.4), wx = front ? x + L * 0.02 : x - L * 0.16, wy = L * (front ? 0.16 : 0.3);
    const a = k.bone(front ? ribs : hips, x, y, z, true), b = k.bone(a, bx, by, zo), cc = k.bone(b, wx, wy, zo), d = k.bone(cc, wx + (front ? 0.02 : 0.05), 0.07 + B.lr * 0.3, zo);
    const lr = B.lr;
    k.ell(a, [x, y, z], [R * 0.5, R * 0.62, R * 0.36], c, o(0.1));
    k.limb(a, [x, y, z], [bx, by, zo], front ? lr * 1.75 : lr * 2.2, lr * 1.15, c, o(0.1));
    k.limb(b, [bx, by, zo], [wx, wy, zo], lr * 1.15, lr * 0.68, blend(c, dk, 0.25), o(0.06));
    if (!front) k.ell(b, [bx - lr * 0.5, by - (by - wy) * 0.28, zo], [lr * 0.95, (by - wy) * 0.32, lr * 0.85], blend(c, dk, 0.25), o(0.07));
    k.limb(cc, [wx, wy, zo], [wx + 0.03, 0.09, zo], lr * 0.72, lr * 0.7, dk, o(0.05));
    if (hoof) k.rod(d, [wx + 0.05, 0.13 + (big ? 0.12 : 0), zo], [wx + 0.07, 0, zo], lr * 0.8, lr * 1.15, '#1c1612', 'bone', 10);
    else {
      k.ell(d, [wx + lr * 0.9, lr * 0.55, zo], [lr * 1.5, lr * 0.62, lr * 1.15], dk, o(0.05));
      for (let i = -1; i <= 1; i++) {
        k.ell(d, [wx + lr * 1.9, lr * 0.45, zo + i * lr * 0.72], [lr * 0.75, lr * 0.45, lr * 0.38], dk, o(0.03));
        const cl = v === 'beast' ? 2 : v === 'lizard' ? 1.5 : 0.9;
        k.horn(d, [wx + lr * 2.4, lr * 0.55, zo + i * lr * 0.72], [wx + lr * (2.4 + cl), 0.0, zo + i * lr * 0.85], lr * 0.24, chrome ? STEEL : '#2a221a', [0, lr * 0.4, 0], chrome ? 'metal' : 'bone', 3);
      }
    }
    if (chrome) k.ball(b, [bx, by, zo + sd * 0.02], lr * 1.15, IRON, 'metal', 10).block(b, [(bx + wx) / 2, (by + wy) / 2, zo + sd * lr * 0.9], [0.02, (by - wy) * 0.3, 0.012], s.glow, 'glow', [0, 0, front ? 0.2 : -0.45]).ball(cc, [wx, wy, zo], lr * 0.85, IRON, 'metal', 8);
    if (big) claws(k, d, [wx + 0.22, 0.2, zo], 3, 0.2, 0.1, 0.4, '#2a221a', 0.9);
    legs.push({ a, b, c: cc, d, ph, front });
  }
  const J = (b: number): ReturnType<Sculpt['joint']> => k.joint(b);
  const amp = big ? 0.32 : hoof ? 0.45 : 0.55, y0 = J(hips).position.y;
  return finish(k, (p, atk) => {
    const w = p * TAU, u = windup(atk), t = thrust(atk);
    for (const l of legs) {
      const q = w + l.ph * TAU, sw = Math.sin(q), lift = Math.max(0, Math.cos(q));
      J(l.a).rotation.z = sw * amp + (l.front ? lift * 0.25 : lift * 0.1);
      J(l.b).rotation.z = l.front ? lift * 0.75 : -lift * 0.65;
      J(l.c).rotation.z = l.front ? -lift * 0.7 : lift * 0.85;
      J(l.d).rotation.z = -sw * amp * 0.5 - lift * 0.35;
    }
    J(hips).position.y = y0 + Math.abs(Math.sin(w)) * (big ? 0.03 : 0.06) - 0.02;
    J(hips).position.x = -X + (atk > 0 && atk < 0.45 ? -u * 0.2 : t * 0.3);
    J(hips).rotation.z = Math.sin(w * 2) * 0.025 + (atk > 0 ? (atk < 0.45 ? 0.1 * u : 0.16 * t) : 0);
    J(ribs).rotation.y = Math.sin(w) * (v === 'lizard' ? 0.16 : 0.05);
    J(hips).rotation.y = -Math.sin(w) * (v === 'lizard' ? 0.16 : 0.04);
    J(neck).rotation.z = Math.sin(w * 2 + 0.5) * 0.05 + (atk > 0 ? (atk < 0.45 ? u * 0.3 : -t * 0.3) : 0) + (v === 'boar' && atk > 0 ? t * 0.45 : 0);
    J(head).rotation.z = -J(neck).rotation.z * 0.7;
    J(jaw).rotation.z = (hoof && v !== 'boar' && !big ? -0.04 : -0.24) - (atk > 0 ? Math.max(u, t) * 0.55 : 0) - Math.abs(Math.sin(w)) * 0.04;
    tails.forEach((b, i) => {
      J(b).rotation.y = Math.sin(w - i * 0.8) * (0.18 + i * 0.1);
      J(b).rotation.z = v === 'dog' ? -0.3 + i * 0.2 : v === 'rat' ? 0.05 * i : big ? 0.05 + t * 0.2 : 0.12;
    });
  });
}

/** Serpents and swimmers: one long muscle, banded or finned, with a head to match. */
export function serpent(s: Spec, lod: Lod): Built {
  const v = s.serpent, fish = v === 'fish', worm = v === 'worm', wyrm = v === 'wyrm';
  const k = new Sculpt({ cell: cellFor(lod, 0.06), q: qFor(lod) });
  const n = fish ? 6 : 13, len = fish ? 2 : 3.6, r0 = worm ? 0.44 : fish ? 0.4 : 0.32;
  const c = s.body, dk = s.dark, belly = blend(s.body, '#e0d0a8', 0.45), kd: Kind = worm ? 'skin' : 'scale';
  const rAt = (t: number): number => (fish ? r0 * (0.35 + Math.sin(Math.min(1, t * 0.8 + 0.22) * Math.PI) * 0.7) : r0 * (worm ? 1 - t * t * 0.72 : Math.max(0.12, 1 - t * 0.95) * (t < 0.12 ? 0.8 + t * 1.7 : 1)));
  const segs: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), x = len / 2 - t * len, r = rAt(t), y = r0;
    const b = k.bone(0, x, y, 0);
    segs.push(b);
    const nx = x - len / (n - 1), r2 = rAt(Math.min(1, t + 1 / (n - 1)));
    if (fish) k.ell(b, [x, y, 0], [len / n * 1.1, r, r * 0.62], c, { k: 0.12, s: kd, n: 0.008, f: 10 });
    else k.limb(b, [x, y, 0], [nx, y, 0], r, r2, c, { k: 0.08, s: kd, n: worm ? 0.03 : 0.01, f: worm ? 5 : 9 });
    k.ell(b, [x, y - r * 0.75, 0], [len / n, r * 0.6, r * 0.7], belly, { k: 0.1, s: worm ? 'skin' : 'smooth', paint: true });
    if (worm) for (let j = 0; j < 2; j++) {
      // Rings of muscle and thorn.
      const xx = x - (j * len) / (n - 1) / 2, rr = r + (r2 - r) * j * 0.5;
      k.ell(b, [xx, y, 0], [0.09, rr * 1.1, rr * 1.1], tint(c, -0.12), { k: 0.05, s: 'chitin', n: 0.02, f: 6 });
      if (j === 0) for (let q = -2; q <= 2; q++) k.horn(b, [xx, y + Math.cos(q * 0.6) * rr * 1.04, Math.sin(q * 0.6) * rr * 1.04], [xx - 0.16, y + Math.cos(q * 0.6) * rr * 1.45, Math.sin(q * 0.6) * rr * 1.45], 0.05, tint(HORN, -0.2), [0, 0, 0], 'bone', 2);
    }
    if (wyrm && i < n - 1) k.plate(b, [[x + 0.1, y + r * 0.85, 0], [x - 0.12, y + r + 0.3 * (1 - t * 0.7), 0], [x - 0.2, y + r * 0.8, 0]], 0.04, s.accent, 'chitin');
    if (v === 'eel' && i < n - 1) k.plate(b, [[x + 0.14, y + r * 0.9, 0], [x, y + r + 0.16, 0], [nx - 0.02, y + r2 + 0.14, 0], [nx, y + r2 * 0.9, 0]], 0.02, s.glow, 'smooth').eye(b, [x, y + r * 0.1, r * 0.97], 0.035, s.glow).eye(b, [x, y + r * 0.1, -r * 0.97], 0.035, s.glow);
  }
  const hx = len / 2 + 0.05, y = r0, H = worm ? r0 : r0 * 1.12;
  const head = k.bone(segs[0], hx, y, 0), jaw = k.bone(head, hx + H * 0.2, y - H * 0.3, 0);
  const petals: number[] = [];
  if (worm) {
    // A mouth all the way round: a gullet of teeth, four petals of jaw that part to strike.
    k.limb(head, [hx - 0.1, y, 0], [hx + 0.3, y, 0], r0 * 1.02, r0 * 1.14, c, { k: 0.08, s: 'skin', n: 0.03, f: 5 }).limb(head, [hx + 0.2, y, 0], [hx + 0.9, y, 0], r0 * 0.7, r0 * 0.86, '#5a0c12', { k: 0.03, s: 'flesh', cut: true });
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + ring * 0.26, rr = r0 * (0.86 - ring * 0.1), xx = hx + 0.4 - ring * 0.13;
      k.horn(head, [xx, y + Math.cos(a) * rr, Math.sin(a) * rr], [xx + 0.1, y + Math.cos(a) * rr * 0.45, Math.sin(a) * rr * 0.45], 0.05, TOOTH, [0, 0, 0], 'bone', 2);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.78, cy = Math.cos(a), cz = Math.sin(a), b = k.bone(head, hx + 0.32, y + cy * r0 * 0.95, cz * r0 * 0.95, true);
      k.ell(b, [hx + 0.58, y + cy * r0 * 0.98, cz * r0 * 0.98], [0.34, 0.16 + Math.abs(cz) * 0.08, 0.16 + Math.abs(cy) * 0.08], tint(c, -0.1), { k: 0.05, s: 'chitin', n: 0.02 });
      k.horn(b, [hx + 0.78, y + cy * r0 * 0.95, cz * r0 * 0.95], [hx + 1.12, y + cy * r0 * 0.55, cz * r0 * 0.55], 0.09, TOOTH, [0, 0, 0], 'bone', 4);
      petals.push(b);
    }
  } else {
    const M = fish ? 0.7 : 1.5, P = (a: number, b: number, z: number): V3 => [hx + a * H, y + b * H, z * H];
    const o = { k: 0.07, s: kd, n: 0.008, f: 9 };
    k.ell(head, P(0.35, 0.1, 0), [H * 0.95, H * 0.72, H * (fish ? 0.6 : 0.8)], c, o).limb(head, P(0.7, 0.05, 0), P(0.7 + M, -0.04, 0), H * 0.56, H * 0.34, c, o);
    k.limb(jaw, P(0.2, -0.42, 0), P(0.65 + M, -0.5, 0), H * 0.34, H * 0.24, belly, o).slab(head, P(0.7 + M * 0.5, -0.34, 0), [H * M * 0.62, H * 0.08, H * 0.34], 0.02, GORE, { k: 0.02, s: 'flesh', cut: true });
    for (const sd of SIDES) {
      for (let i = 0; i < 6; i++) {
        const t = i / 5, x = 0.55 + t * M * 1.02, z = sd * (0.46 - t * 0.2), f = i > 3 ? 0.42 : 0.26;
        k.horn(head, P(x, -0.24, z), P(x + 0.06, -0.24 - f, z), H * 0.055, TOOTH, [0, 0, 0], 'bone', 2).horn(jaw, P(x - 0.08, -0.38, z * 0.9), P(x - 0.05, -0.38 + f * 0.8, z * 0.9), H * 0.05, TOOTH, [0, 0, 0], 'bone', 2);
      }
      k.ell(head, P(0.72, 0.42, sd * 0.42), [H * 0.32, H * 0.12, H * 0.16], c, o).eye(head, P(0.82, 0.28, sd * 0.5), H * 0.12, s.glow);
      if (!fish) k.horn(head, P(0.1, 0.5, sd * 0.45), P(-1.3, 1.1, sd * 1.05), H * 0.2, HORN, [-H * 0.2, H * 0.3, 0], 'bone', 7).horn(head, P(0.3, 0, sd * 0.7), P(-0.6, 0.05, sd * 1.35), H * 0.13, HORN, [0, 0, 0], 'bone', 4);
      if (fish) k.plate(segs[1], [[0.55, y - 0.05, sd * r0 * 0.5], [0.15, y - 0.35, sd * r0 * 1.7], [0.0, y - 0.1, sd * r0 * 1.2], [0.2, y + 0.02, sd * r0 * 0.5]], 0.03, s.accent, 'smooth');
      if (!fish) k.plate(head, [P(0, 0.25, sd * 0.7), P(-0.5, 0.85, sd * 1.5), P(-0.7, 0.2, sd * 1.7), P(-0.45, -0.35, sd * 1.4), P(0, -0.25, sd * 0.7)], 0.025, s.accent, 'chitin');
    }
    if (fish) {
      k.plate(segs[2], [[0.35, y + 0.34, 0], [-0.05, y + 0.85, 0], [-0.5, y + 0.6, 0], [-0.55, y + 0.25, 0]], 0.03, s.accent, 'smooth');
      k.plate(segs[5], [[-0.95, y, 0], [-1.55, y + 0.6, 0], [-1.32, y, 0], [-1.55, y - 0.55, 0]], 0.03, s.accent, 'smooth');
      k.tube(head, [P(0.5, 0.6, 0), P(0.9, 1.4, 0), P(1.7, 1.3, 0)], 0.018, 0.012, dk, 'skin').eye(head, P(1.75, 1.28, 0), 0.07, s.glow);
    }
    if (wyrm || v === 'eel') k.plate(segs[n - 1], [[-len / 2 - 0.1, y, 0], [-len / 2 - 0.55, y + 0.32, 0], [-len / 2 - 0.45, y, 0], [-len / 2 - 0.55, y - 0.28, 0]], 0.03, s.accent, 'chitin');
  }
  const J = (b: number): ReturnType<Sculpt['joint']> => k.joint(b);
  return finish(k, (p, atk) => {
    const w = p * TAU, t = thrust(atk), u = atk > 0 && atk < 0.45 ? windup(atk) : 0;
    const amp = fish ? 0.22 : 0.5;
    const at = (q: number): [number, number, number] => [
      len / 2 - q * len + (t * 0.55 - u * 0.5) * (1 - q) * (1 - q),
      rAt(q) * (worm ? 0.86 : 0.98) + (1 - q) ** 4 * (u * 0.9 + t * 0.35 + (fish ? 0.35 : wyrm || v === 'eel' ? 0.4 : 0.05)) + (fish ? 0.2 : 0) + (worm ? Math.max(0, Math.sin(q * 9 - w)) * 0.12 : 0),
      Math.sin(q * (fish ? 3 : 6) - w) * amp * (0.25 + q * 0.75) * (fish ? q : 1),
    ];
    for (let i = 0; i < n; i++) {
      const q = i / (n - 1), a = at(q), b = at(Math.min(1, q + 0.05)), z = at(Math.max(0, q - 0.05));
      const dx = z[0] - b[0], dy = z[1] - b[1], dz = z[2] - b[2], o = J(segs[i]);
      o.position.set(a[0], a[1], a[2]);
      o.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, Math.hypot(dx, dz)), 'YZX');
    }
    J(head).rotation.z = -J(segs[0]).rotation.z * 0.8 - u * 0.2;
    J(jaw).rotation.z = -0.14 - Math.max(u, t) * 0.7;
    petals.forEach((b, i) => {
      const a = (i / 4) * TAU + 0.78, op = 0.12 + Math.max(u, t) * 0.75 + Math.sin(w + i) * 0.05;
      J(b).rotation.z = Math.cos(a) * op;
      J(b).rotation.y = -Math.sin(a) * op;
    });
  });
}
