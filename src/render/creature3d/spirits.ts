import { OctahedronGeometry, type BufferGeometry } from 'three';
import { blend, BONE, cellFor, finish, GORE, HORN, qFor, Sculpt, SIDES, TAU, teeth, thrust, tint, TOOTH, windup, type Built, type Lod, type V3 } from './kit';
import type { Spec } from './rigs';

/** Wings, ghosts, minds, storms and mouths: whatever isn't a beast, a bug, a man or a machine. */

/** A bat, or a dragon: a muscled body between membranes stretched on long finger bones. */
export function bat(s: Spec, dragon: boolean, lod: Lod): Built {
  const D = dragon ? 1 : 0, k = new Sculpt({ cell: cellFor(lod, dragon ? 0.07 : 0.042), q: qFor(lod) });
  const c = s.body, dk = s.dark, belly = blend(c, '#d8c49a', 0.4), mem = blend(s.dark, dragon ? '#6a1c14' : '#3a2018', 0.4), kd = dragon ? 'scale' : 'fur';
  const o = (kk: number, n = dragon ? 0.012 : 0.03): { k: number; s: 'scale' | 'fur'; n: number; f: number } => ({ k: kk, s: kd, n, f: dragon ? 9 : 10 });
  const Y = 1, body = k.bone(0, 0, Y, 0), span = dragon ? 2.7 : 1.5;
  if (dragon) {
    k.ell(body, [0.35, Y, 0], [0.75, 0.46, 0.4], c, o(0.15)).ell(body, [-0.45, Y - 0.02, 0], [0.7, 0.34, 0.3], c, o(0.2)).ell(body, [0.2, Y - 0.32, 0], [0.8, 0.22, 0.28], belly, o(0.12));
    for (const sd of SIDES) {
      k.ell(body, [0.45, Y + 0.2, sd * 0.3], [0.35, 0.24, 0.2], c, o(0.1));
      // Legs tucked back in flight.
      k.limb(body, [-0.6, Y - 0.12, sd * 0.24], [-0.9, Y - 0.5, sd * 0.32], 0.19, 0.1, c, o(0.1)).limb(body, [-0.9, Y - 0.5, sd * 0.32], [-1.35, Y - 0.42, sd * 0.32], 0.1, 0.06, c, o(0.06));
      for (let i = -1; i <= 1; i++) k.horn(body, [-1.35, Y - 0.42, sd * 0.32 + i * 0.05], [-1.6, Y - 0.56, sd * 0.32 + i * 0.12], 0.045, HORN, [-0.05, 0.05, 0], 'bone', 3);
      k.limb(body, [0.55, Y - 0.25, sd * 0.26], [0.45, Y - 0.6, sd * 0.32], 0.12, 0.07, c, o(0.08)).limb(body, [0.45, Y - 0.6, sd * 0.32], [0.65, Y - 0.78, sd * 0.3], 0.065, 0.05, c, o(0.05));
      for (let i = -1; i <= 1; i++) k.horn(body, [0.66, Y - 0.78, sd * 0.3 + i * 0.05], [0.84, Y - 0.95, sd * 0.3 + i * 0.08], 0.035, HORN, [0, 0, 0], 'bone', 3);
    }
  } else {
    k.ell(body, [0.05, Y, 0], [0.36, 0.3, 0.28], c, o(0.1)).ell(body, [-0.25, Y - 0.04, 0], [0.28, 0.22, 0.2], c, o(0.1)).ell(body, [0.18, Y + 0.04, 0], [0.24, 0.24, 0.26], blend(c, '#c8a888', 0.3), o(0.08));
    for (const sd of SIDES) {
      k.limb(body, [-0.35, Y - 0.12, sd * 0.1], [-0.55, Y - 0.32, sd * 0.13], 0.055, 0.035, dk, o(0.04, 0));
      for (let i = -1; i <= 1; i++) k.horn(body, [-0.55, Y - 0.32, sd * 0.13 + i * 0.02], [-0.6, Y - 0.5, sd * 0.13 + i * 0.05], 0.018, '#1c1612', [-0.05, 0, 0], 'bone', 2);
    }
  }
  // Neck and head.
  const necks: number[] = [];
  let par = body, nx = dragon ? 0.95 : 0.3, ny = dragon ? Y + 0.18 : Y + 0.08;
  if (dragon) for (let i = 0; i < 3; i++) {
    const b = k.bone(par, nx, ny, 0), ex = nx + 0.34, ey = ny + 0.13;
    k.limb(b, [nx - (i ? 0 : 0.25), ny - (i ? 0 : 0.05), 0], [ex, ey, 0], 0.27 - i * 0.045, 0.225 - i * 0.04, c, o(0.1)).ell(b, [nx + 0.15, ny - 0.13, 0], [0.24, 0.13, 0.13], belly, o(0.08)).horn(b, [nx + 0.12, ny + 0.25 - i * 0.03, 0], [nx - 0.18, ny + 0.62 - i * 0.05, 0], 0.075, HORN, [0, 0, 0], 'bone', 4);
    necks.push(b);
    par = b;
    nx = ex;
    ny = ey;
  }
  const H = dragon ? 0.25 : 0.2, head = k.bone(par, nx, ny, 0), jaw = k.bone(head, nx + H * 0.3, ny - H * 0.35, 0);
  const P = (a: number, b: number, z: number): V3 => [nx + a * H, ny + b * H, z * H], ML = dragon ? 2.5 : 1.15;
  k.ell(head, P(0.4, 0.1, 0), [H * 0.95, H * 0.75, H * 0.8], c, o(0.06)).limb(head, P(0.8, 0.02, 0), P(ML, -0.05, 0), H * 0.55, H * 0.32, c, o(0.07)).limb(jaw, P(0.4, -0.42, 0), P(ML - 0.1, -0.5, 0), H * 0.32, H * 0.2, belly, o(0.03)).slab(head, P(ML * 0.62, -0.32, 0), [H * ML * 0.4, H * 0.07, H * 0.3], 0.01, GORE, { k: 0.015, s: 'flesh', cut: true });
  for (const sd of SIDES) {
    k.ell(head, P(0.85, 0.42, sd * 0.42), [H * 0.32, H * 0.12, H * 0.16], c, o(0.03)).eye(head, P(0.95, 0.27, sd * 0.47), H * 0.14, s.glow);
    for (let i = 0; i < 5; i++) {
      const x = 0.9 + (i / 4) * (ML - 1), z = sd * (0.42 - i * 0.045), f = i > 2 ? 0.42 : 0.25;
      k.horn(head, P(x, -0.2, z), P(x + 0.05, -0.2 - f, z), H * 0.06, TOOTH, [0, 0, 0], 'bone', 2).horn(jaw, P(x - 0.06, -0.42, z * 0.85), P(x - 0.03, -0.42 + f * 0.75, z * 0.85), H * 0.05, TOOTH, [0, 0, 0], 'bone', 2);
    }
    if (dragon) k.horn(head, P(0, 0.5, sd * 0.45), P(-2.4, 1.4, sd * 1.15), H * 0.24, HORN, [-H * 0.4, H * 0.55, sd * H * 0.2], 'bone', 9).horn(head, P(0.05, 0.05, sd * 0.7), P(-1.2, -0.1, sd * 1.4), H * 0.15, HORN, [0, 0, 0], 'bone', 4).horn(jaw, P(0.8, -0.7, sd * 0.2), P(0.4, -1.25, sd * 0.3), H * 0.1, HORN, [0, 0, 0], 'bone', 3);
    else k.plate(head, [P(0.1, 0.55, sd * 0.25), P(0.35, 0.5, sd * 0.6), P(0.05, 1.9, sd * 1), P(-0.25, 1.1, sd * 0.75)], H * 0.12, dk, 'skin');
  }
  if (!dragon) k.plate(head, [P(ML, 0.15, -0.18), P(ML, 0.15, 0.18), P(ML - 0.05, 0.75, 0)], 0.03, '#8a5a50', 'skin');
  // Tail.
  const tails: number[] = [];
  if (dragon) {
    let tp = body, tx = -1, ty = Y;
    for (let i = 0; i < 5; i++) {
      const b = k.bone(tp, tx, ty, 0), ex = tx - 0.46;
      k.limb(b, [tx + (i ? 0 : 0.2), ty, 0], [ex, ty - 0.02, 0], 0.23 - i * 0.042, 0.19 - i * 0.042, c, o(0.08)).horn(b, [tx - 0.2, ty + 0.17 - i * 0.03, 0], [tx - 0.46, ty + 0.42 - i * 0.05, 0], 0.055, HORN, [0, 0, 0], 'bone', 3);
      tails.push(b);
      tp = b;
      tx = ex;
      ty -= 0.02;
    }
    k.plate(tp, [[tx + 0.1, ty, 0], [tx - 0.2, ty, 0.24], [tx - 0.6, ty, 0], [tx - 0.2, ty, -0.24]], 0.05, mem, 'chitin');
    for (let i = 0; i < 6; i++) k.horn(body, [0.75 - i * 0.32, Y + 0.42 - Math.abs(i - 1.5) * 0.05, 0], [0.45 - i * 0.32, Y + 0.82 - Math.abs(i - 1.5) * 0.06, 0], 0.085, HORN, [0, 0, 0], 'bone', 4);
  }
  // Wings: upper arm and forearm on one joint, the hand and its fingers on the next, membrane stretched between.
  const wings = SIDES.map((sd) => {
    const sx = dragon ? 0.5 : 0.12, sy = Y + (dragon ? 0.28 : 0.14), sz = sd * (dragon ? 0.3 : 0.2), S = span, r = dragon ? 0.075 : 0.032;
    const a = k.bone(body, sx, sy, sz, true), W: V3 = [sx + S * 0.1, sy, sz + sd * S * 0.42], b = k.bone(a, sx, sy, W[2]);
    const el: V3 = [sx - S * 0.12, sy + 0.03, sz + sd * S * 0.2];
    k.tube(a, [[sx, sy, sz], el], r * 1.5, r, c, kd).ball(a, el, r * 1.15, dk, 'chitin', 8).tube(a, [el, W], r, r * 0.8, c, kd).ball(b, W, r * 1.2, dk, 'chitin', 8).horn(b, W, [W[0] + S * 0.12, W[1] + S * 0.06, W[2]], r * 0.9, HORN, [0, S * 0.03, 0], 'bone', 4);
    const tips: V3[] = [[sx + S * 0.02, sy, sz + sd * S], [sx - S * 0.32, sy, sz + sd * S * 0.88], [sx - S * 0.56, sy, sz + sd * S * 0.66]], root: V3 = [sx - S * 0.42, sy - 0.02, sz], hinge: V3 = [sx - S * 0.5, sy, W[2]];
    for (const t of tips) {
      const m: V3 = [(W[0] + t[0]) / 2 + S * 0.05, sy + 0.02, (W[2] + t[2]) / 2];
      k.tube(b, [W, m, t], r * 0.6, r * 0.2, dk, 'chitin', 6);
    }
    const sag = (p: V3, q: V3, f: number): V3 => [(p[0] + q[0]) / 2 + (W[0] - (p[0] + q[0]) / 2) * f, sy - 0.02, (p[2] + q[2]) / 2 + (W[2] - (p[2] + q[2]) / 2) * f];
    const th = dragon ? 0.02 : 0.012, mk = 'skin';
    k.plate(b, [W, tips[0], sag(tips[0], tips[1], 0.26), tips[1]], th, mem, mk).plate(b, [W, tips[1], sag(tips[1], tips[2], 0.22), tips[2]], th, tint(mem, 0.05), mk).plate(b, [W, tips[2], hinge], th, mem, mk);
    k.plate(a, [el, W, hinge, [sx - S * 0.36, sy, (sz + W[2]) / 2], root, [sx, sy, sz]], th, tint(mem, 0.05), mk);
    return { a, b };
  });
  return finish(k, (p, atk) => {
    const w = p * TAU, t = thrust(atk), u = atk > 0 && atk < 0.45 ? windup(atk) : 0, A = dragon ? 0.55 : 0.85;
    wings.forEach((g, i) => {
      const sd = SIDES[i];
      k.joint(g.a).rotation.x = -sd * (Math.sin(w) * A + 0.12 + u * 0.4);
      k.joint(g.b).rotation.x = -sd * (Math.sin(w - 0.9) * A * 0.75 - 0.1);
      k.joint(g.a).rotation.z = Math.cos(w) * 0.12;
    });
    k.joint(body).position.y = Y - Math.sin(w) * (dragon ? 0.16 : 0.1) + D * 0.2;
    k.joint(body).rotation.z = 0.06 + u * 0.35 - t * 0.35;
    necks.forEach((b, i) => (k.joint(b).rotation.z = Math.sin(w - i * 0.6) * 0.07 + u * 0.25 - t * 0.14));
    k.joint(head).rotation.z = -0.16 - u * 0.4 + t * 0.15;
    k.joint(jaw).rotation.z = -0.12 - Math.max(u, t) * 0.7;
    tails.forEach((b, i) => {
      k.joint(b).rotation.y = Math.sin(w - i * 0.7) * 0.16;
      k.joint(b).rotation.z = Math.sin(w - i * 0.7 + 1) * 0.07;
    });
  });
}

export function wraith(s: Spec, lod: Lod): Built {
  const k = new Sculpt({ cell: cellFor(lod, 0.055), q: qFor(lod) });
  const c = blend(s.body, '#1c1a24', 0.45), dk = tint(c, -0.4), Y = 1.35, body = k.bone(0, 0, Y, 0), head = k.bone(body, 0.12, Y + 0.72, 0);
  const cl = { s: 'cloth' as const, n: 0.03, f: 4 };
  // A shroud: shoulders, a hollow chest, the rest torn streamers.
  k.ell(body, [-0.02, Y + 0.45, 0], [0.32, 0.26, 0.48], c, { ...cl, k: 0.12 }).limb(body, [-0.03, Y + 0.4, 0], [-0.12, Y - 0.35, 0], 0.36, 0.3, c, { ...cl, k: 0.15 }).ell(body, [0.28, Y + 0.12, 0], [0.16, 0.3, 0.18], dk, { k: 0.05, s: 'cloth', cut: true });
  for (let i = 0; i < 4; i++) for (const sd of SIDES) k.tube(body, [[0.02, Y + 0.3 - i * 0.12, sd * 0.05], [0.12, Y + 0.28 - i * 0.12, sd * 0.2], [0.24, Y + 0.22 - i * 0.12, sd * 0.13]], 0.02, 0.012, BONE, 'bone', 5);
  k.eye(body, [0.08, Y + 0.12, 0], 0.09, s.glow);
  const strips: { a: number; b: number; ph: number }[] = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU, r = 0.27, x = -0.1 + Math.cos(a) * r, z = Math.sin(a) * r, L = 0.75 + ((i * 5) % 4) * 0.13, y0 = Y - 0.2;
    const b1 = k.bone(body, x, y0, z, true), b2 = k.bone(b1, x - 0.1 + Math.cos(a) * 0.12, y0 - L * 0.55, z * 1.45), cc = i % 2 ? c : tint(c, -0.22);
    k.limb(b1, [x, y0 + 0.1, z], [x - 0.1 + Math.cos(a) * 0.12, y0 - L * 0.55, z * 1.45], 0.15, 0.1, cc, { ...cl, k: 0.06 }).limb(b2, [x - 0.1 + Math.cos(a) * 0.12, y0 - L * 0.55, z * 1.45], [x - 0.3 + Math.cos(a) * 0.2, y0 - L * 1.1, z * 1.75], 0.1, 0.012, cc, { ...cl, k: 0.06, n: 0.015 });
    strips.push({ a: b1, b: b2, ph: a });
  }
  // The cowl and what's in it: the front half of a skull.
  const hy = Y + 0.86;
  k.ell(head, [0.08, hy, 0], [0.27, 0.32, 0.25], c, { ...cl, k: 0.06, n: 0.02 }).ell(head, [-0.05, hy + 0.2, 0], [0.17, 0.17, 0.12], c, { ...cl, k: 0.1, n: 0.02 }).ell(head, [0.3, hy - 0.02, 0], [0.2, 0.24, 0.16], '#040306', { k: 0.03, s: 'cloth', cut: true });
  k.ball(head, [0.14, hy + 0.05, 0], [0.12, 0.13, 0.1], BONE, 'bone', 12).ball(head, [0.17, hy - 0.08, 0], [0.09, 0.07, 0.07], BONE, 'bone', 10);
  for (const sd of SIDES) k.ball(head, [0.23, hy + 0.045, sd * 0.045], [0.03, 0.035, 0.032], '#050308', 'smooth', 8).eye(head, [0.25, hy + 0.045, sd * 0.045], 0.02, s.glow);
  teeth(k, head, 6, (u) => [0.245 - Math.abs(u) * 0.03, hy - 0.07, u * 0.045], [0.005, -0.045, 0], 0.012);
  const arms = SIDES.map((sd) => {
    const x = 0.05, y = Y + 0.45, z = sd * 0.42, a = k.bone(body, x, y, z, true), b = k.bone(a, x, y - 0.55, z), h = k.bone(b, x, y - 1.1, z);
    k.limb(a, [x, y, z], [x, y - 0.5, z], 0.13, 0.13, c, { ...cl, k: 0.05 }).limb(b, [x, y - 0.45, z], [x - 0.03, y - 0.85, z], 0.12, 0.2, c, { ...cl, k: 0.05 }).ell(b, [x, y - 0.98, z], [0.14, 0.2, 0.14], dk, { k: 0.02, s: 'cloth', cut: true });
    k.tube(b, [[x, y - 0.6, z], [x, y - 1.08, z]], 0.03, 0.024, BONE, 'bone').ball(h, [x, y - 1.12, z], [0.05, 0.05, 0.035], BONE, 'bone', 8);
    for (let i = -1.5; i <= 1.5; i++) k.tube(h, [[x + i * 0.028, y - 1.14, z], [x + i * 0.045 + 0.02, y - 1.3, z], [x + i * 0.05 + 0.07, y - 1.42, z]], 0.014, 0.011, BONE, 'bone', 5).horn(h, [x + i * 0.05 + 0.07, y - 1.42, z], [x + i * 0.055 + 0.17, y - 1.6, z], 0.014, '#2a2420', [0, 0, 0], 'bone', 2);
    return { a, b, h };
  });
  return finish(k, (p, atk) => {
    const w = p * TAU, t = thrust(atk), u = atk > 0 && atk < 0.45 ? windup(atk) : 0;
    k.joint(body).position.set(t * 0.5 - u * 0.2, Y + Math.sin(w) * 0.12, 0);
    k.joint(body).rotation.z = -0.22 + u * 0.25 - t * 0.2;
    k.joint(head).rotation.z = 0.12 + Math.sin(w * 2) * 0.05;
    k.joint(head).rotation.y = Math.sin(w) * 0.1;
    strips.forEach((q) => {
      k.joint(q.a).rotation.z = -0.35 + Math.sin(w + q.ph) * 0.16 - t * 0.3;
      k.joint(q.a).rotation.x = Math.cos(w + q.ph * 2) * 0.12;
      k.joint(q.b).rotation.z = -0.3 + Math.sin(w + q.ph - 1) * 0.3;
    });
    arms.forEach((a, i) => {
      k.joint(a.a).rotation.z = 0.85 + Math.sin(w + i * 2) * 0.12 + u * 1.3 - t * 0.1;
      k.joint(a.a).rotation.x = SIDES[i] * -0.25;
      k.joint(a.b).rotation.z = 0.55 + u * 0.2 - t * 0.35;
      k.joint(a.h).rotation.z = -0.3 + u * 0.5;
    });
  });
}

export function brain(s: Spec, lod: Lod): Built {
  const k = new Sculpt({ cell: cellFor(lod, 0.07), q: qFor(lod) });
  const Y = 1.9, body = k.bone(0, 0, Y, 0), c = '#c07c8c', o = { k: 0.05, s: 'flesh' as const, n: 0.02, f: 4 };
  // Two lobes of folds, a stem, eyes grown where they shouldn't be.
  for (const sd of SIDES) {
    k.ell(body, [0, Y + 0.05, sd * 0.42], [1.05, 0.72, 0.55], c, o);
    const n = 9;
    for (let i = 0; i < n; i++) {
      // Winding folds laid over the lobe.
      const pts: V3[] = [];
      for (let j = 0; j <= 7; j++) {
        const u = -1.2 + (j / 7) * 2.4, v = (i / (n - 1)) * 2.3 - 0.45 + Math.sin(j * 1.9 + i * 2.1) * 0.16, X = Math.sin(u) * Math.max(0.25, Math.cos(v * 0.35)), cu = Math.cos(u);
        pts.push([X * 1.07, Y + 0.05 + Math.sin(v) * cu * 0.74, sd * (0.42 + Math.cos(v) * cu * 0.57)]);
      }
      k.tube(body, pts, 0.082, 0.07, i % 2 ? c : tint(c, 0.1), 'flesh', 7);
    }
  }
  k.limb(body, [-0.3, Y - 0.4, 0], [-0.45, Y - 1, 0], 0.32, 0.16, '#8a4a5a', { ...o, k: 0.15 }).ell(body, [-0.7, Y - 0.38, 0], [0.42, 0.28, 0.45], tint(c, -0.15), { ...o, n: 0.05, f: 9 });
  for (const [x, y, z, r] of [[1.02, 0.02, 0, 0.27], [0.82, 0.42, 0.34, 0.15], [0.84, 0.38, -0.4, 0.17], [0.78, -0.32, 0.36, 0.13], [0.8, -0.3, -0.32, 0.12]] as const) {
    k.ell(body, [x - 0.03, Y + y, z], [r * 1.05, r * 1.2, r * 1.25], '#7a3a48', { ...o, k: 0.06 }).ball(body, [x + r * 0.35, Y + y, z], r, '#e8dcc8', 'chrome', 14).ball(body, [x + r * 1.08, Y + y, z], [r * 0.32, r * 0.55, r * 0.55], s.glow, 'glow', 12).ball(body, [x + r * 1.3, Y + y, z], [r * 0.14, r * 0.36, r * 0.12], '#050208', 'smooth', 8);
  }
  // A crown of implants, wired in.
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.45, x = -0.15 + Math.cos(a * 2) * 0.1, z = Math.sin(a) * 0.95, y = Y + 0.1 + Math.cos(a) * 0.72;
    k.rod(body, [x, y - 0.1, z], [x - 0.04, y + 0.18, z * 1.15], 0.09, 0.07, '#3a3f46').rod(body, [x - 0.04, y + 0.18, z * 1.15], [x - 0.08, y + 0.4, z * 1.25], 0.025, 0.012, '#9aa4ae').ball(body, [x - 0.08, y + 0.42, z * 1.25], 0.05, s.glow, 'glow', 8).tube(body, [[x - 0.05, y + 0.08, z * 1.1], [-0.7, y + 0.15, z * 0.9], [-0.75, Y - 0.2, z * 0.4]], 0.028, 0.028, '#15171a', 'rubber', 6);
  }
  const tent: { bs: number[]; a: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2, bs: number[] = [];
    let par = body, x = Math.cos(a) * 0.5 - 0.1, y = Y - 0.42, z = Math.sin(a) * 0.45;
    for (let j = 0; j < 4; j++) {
      const b = k.bone(par, x, y, z, j === 0), nx = x + Math.cos(a) * 0.1, ny = y - 0.4, nz = z + Math.sin(a) * 0.1, r = 0.12 - j * 0.027;
      k.limb(b, [x, y, z], [nx, ny, nz], r, r - 0.025, blend('#8a4a5a', s.glow, j * 0.06), { ...o, n: 0.008 });
      for (let q = 0; q < 2; q++) k.ball(b, [x + Math.cos(a) * (0.03 + q * 0.05 - r), y - 0.12 - q * 0.18, z + Math.sin(a) * (0.03 + q * 0.05 - r)], [0.03, 0.035, 0.03], '#d8a0a8', 'flesh', 6);
      bs.push(b);
      par = b;
      x = nx;
      y = ny;
      z = nz;
    }
    k.horn(par, [x, y, z], [x + Math.cos(a) * 0.05, y - 0.22, z + Math.sin(a) * 0.05], 0.03, '#2a1418', [0, 0, 0], 'bone', 3);
    tent.push({ bs, a });
  }
  return finish(k, (p, atk) => {
    const w = p * TAU, t = thrust(atk);
    k.joint(body).position.y = Y + Math.sin(w) * 0.12;
    k.joint(body).rotation.z = -t * 0.25;
    k.joint(body).scale.setScalar(1 + Math.sin(w * 2) * 0.012 + t * 0.05);
    tent.forEach((q, i) => q.bs.forEach((b, j) => {
      const g = Math.sin(w - j * 0.8 + i * 1.3) * 0.22 + 0.05 + t * (Math.cos(q.a) > 0 ? 0.42 : -0.1);
      k.joint(b).rotation.z = Math.cos(q.a) * g;
      k.joint(b).rotation.x = -Math.sin(q.a) * g;
    }));
  });
}

export function elemental(s: Spec, lod: Lod): Built {
  const k = new Sculpt({ cell: cellFor(lod, 0.07), q: qFor(lod) });
  const Y = 1.7, body = k.bone(0, 0, Y, 0), c = blend(s.body, s.elem === 'sand' ? '#b08a58' : '#4a5058', 0.45), kd = s.elem === 'water' ? 'glass' as const : 'rock' as const, o = { k: 0.06, s: kd, n: 0.05, f: 3 };
  // A torso of boulders held round a burning heart: gaps between them, light in the gaps.
  k.ell(body, [0, Y + 0.05, 0], [0.42, 0.5, 0.42], s.glow, { k: 0.05, s: 'glow' });
  const slabs: number[] = [];
  const chunk = (par: number, p: V3, h: V3, r: V3, apart = true): number => {
    const b = k.bone(par, ...p, apart);
    k.slab(b, p, h, 0.08, c, { ...o, r }).slab(b, [p[0] + h[0] * 0.3, p[1] + h[1] * 0.35, p[2]], [h[0] * 0.75, h[1] * 0.7, h[2] * 0.8], 0.05, tint(c, 0.12), { ...o, r: [r[0] + 0.3, r[1] + 0.4, r[2]] });
    return b;
  };
  slabs.push(chunk(body, [0.18, Y + 0.55, 0], [0.46, 0.24, 0.62], [0, 0.1, -0.12]), chunk(body, [-0.3, Y + 0.18, 0], [0.24, 0.5, 0.5], [0, 0, 0.1]), chunk(body, [0.32, Y + 0.05, 0.3], [0.18, 0.28, 0.2], [0.2, 0.3, 0]), chunk(body, [0.32, Y + 0.05, -0.3], [0.18, 0.28, 0.2], [-0.2, -0.3, 0]), chunk(body, [0, Y - 0.42, 0], [0.32, 0.2, 0.36], [0, 0.2, 0]));
  const head = chunk(body, [0.42, Y + 0.98, 0], [0.24, 0.2, 0.22], [0, 0, 0]);
  for (const sd of SIDES) k.eye(head, [0.68, Y + 1, sd * 0.09], 0.055, s.glow).horn(head, [0.34, Y + 1.12, sd * 0.16], [0.1, Y + 1.6, sd * 0.42], 0.1, tint(c, -0.2), [0, 0.05, sd * 0.1], 'rock', 4);
  const arms = SIDES.map((sd) => {
    const a = k.bone(body, 0.12, Y + 0.6, sd * 0.86, true), b = k.bone(a, 0.12, Y - 0.05, sd * 1);
    k.slab(a, [0.12, Y + 0.62, sd * 0.88], [0.32, 0.26, 0.26], 0.08, c, { ...o, r: [sd * 0.3, 0, 0] }).slab(a, [0.12, Y + 0.24, sd * 0.98], [0.16, 0.2, 0.16], 0.05, tint(c, -0.1), o).eye(a, [0.12, Y, sd * 1], 0.1, s.glow);
    k.slab(b, [0.15, Y - 0.35, sd * 1.02], [0.26, 0.3, 0.25], 0.07, c, o);
    for (let i = -1; i <= 1; i++) k.horn(b, [0.3, Y - 0.55, sd * 1.02 + i * 0.15], [0.52, Y - 0.98, sd * 1 + i * 0.2], 0.1, tint(c, -0.15), [0.05, 0, 0], 'rock', 4);
    return { a, b };
  });
  // It stands on its own weather: shards and dust turning below.
  const swirl: number[] = [];
  for (let r = 0; r < 3; r++) {
    const b = k.bone(0, 0, 0.95 - r * 0.34, 0), R = 0.5 - r * 0.12;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + r, y = 0.95 - r * 0.34 + (i % 3) * 0.08;
      k.solid(b, shard(Math.cos(a) * R, y, Math.sin(a) * R, 0.09 + (i % 3) * 0.035, a), i % 4 ? c : s.glow, i % 4 ? kd : 'glow');
    }
    k.tube(b, Array.from({ length: 9 }, (_, i): V3 => [Math.cos(i * 0.6) * (R + 0.12), 0.9 - r * 0.34 + i * 0.03, Math.sin(i * 0.6) * (R + 0.12)]), 0.03, 0.006, s.glow, 'glow', 5);
    swirl.push(b);
  }
  return finish(k, (p, atk) => {
    const w = p * TAU, t = thrust(atk), u = atk > 0 && atk < 0.45 ? windup(atk) : 0;
    k.joint(body).position.set(t * 0.25, Y + Math.sin(w) * 0.1, 0);
    k.joint(body).rotation.z = -0.1 + u * 0.2 - t * 0.2;
    slabs.forEach((b, i) => {
      const o2 = k.bones[b];
      k.joint(b).position.set((o2.x) * (1 + 0.06 * Math.sin(w + i)), o2.y - Y + Math.sin(w + i * 1.7) * 0.04, o2.z * (1 + 0.06 * Math.sin(w + i)));
    });
    arms.forEach((a, i) => {
      const sg = i ? 1 : -1;
      k.joint(a.a).rotation.z = Math.sin(w) * 0.3 * sg + u * 2.1 + (atk >= 0.45 ? 2 - ((atk - 0.45) / 0.55) * 1.7 : 0);
      k.joint(a.b).rotation.z = 0.35 + u * 0.5;
    });
    swirl.forEach((b, i) => (k.joint(b).rotation.y = -w * (i % 2 ? 2 : 1)));
  });
}
function shard(x: number, y: number, z: number, r: number, a: number): BufferGeometry {
  const g = new OctahedronGeometry(r, 0);
  return g.scale(1, 1.9, 0.8).rotateX(a).rotateZ(a * 1.7).translate(x, y, z);
}

export function maw(s: Spec, lod: Lod): Built {
  const k = new Sculpt({ cell: cellFor(lod, 0.075), q: qFor(lod) });
  const Y = 1.15, body = k.bone(0, 0, Y, 0), c = blend(s.body, '#6a3a34', 0.4), o = { k: 0.14, s: 'flesh' as const, n: 0.05, f: 3 };
  k.ell(body, [0, Y, 0], [1.15, 1, 1.12], c, o).ell(body, [-0.7, Y - 0.1, 0], [0.7, 0.75, 0.85], tint(c, -0.15), o);
  for (let i = 0; i < 9; i++) k.ell(body, [Math.cos(i * 2.4) * 0.75 - 0.35, Y + 0.45 + Math.sin(i * 1.9) * 0.35, Math.sin(i * 2.4) * 0.85], 0.2 + (i % 3) * 0.06, i % 3 ? tint(c, 0.12) : '#a8a050', o);
  // Lips, then rings of teeth going down into the dark.
  k.ell(body, [1, Y, 0], [0.32, 0.98, 0.98], '#8a3030', { ...o, k: 0.1 }).limb(body, [1.7, Y, 0], [0.1, Y, 0], 0.82, 0.3, '#2a0408', { k: 0.05, s: 'flesh', cut: true });
  for (let r = 0; r < 4; r++) for (let i = 0; i < 16 - r * 2; i++) {
    const a = (i / (16 - r * 2)) * TAU + r * 0.2, R = 0.86 - r * 0.14, x = 1.14 - r * 0.2, l = 0.42 - r * 0.06;
    k.horn(body, [x, Y + Math.cos(a) * R, Math.sin(a) * R], [x + 0.2 - r * 0.05, Y + Math.cos(a) * (R - l), Math.sin(a) * (R - l)], 0.075 - r * 0.01, TOOTH, [0.12, 0, 0], 'bone', 4);
  }
  k.eye(body, [0.3, Y, 0], 0.2, s.glow);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.5, y = Y + Math.cos(a) * 0.98, z = Math.sin(a) * 0.98;
    k.ell(body, [0.6, y, z], 0.17, tint(c, -0.2), { ...o, k: 0.08 }).ball(body, [0.72, Y + Math.cos(a) * 1.04, Math.sin(a) * 1.04], 0.11, '#d8cca8', 'chrome', 10).ball(body, [0.82, Y + Math.cos(a) * 1.06, Math.sin(a) * 1.06], [0.04, 0.06, 0.06], s.glow, 'glow', 8);
  }
  for (let i = 0; i < 12; i++) {
    const a = i * 0.9 + 0.4, x = -0.1 - (i % 4) * 0.28;
    k.horn(body, [x, Y + Math.abs(Math.cos(a)) * 0.9, Math.sin(a) * 0.95], [x - 0.35, Y + Math.abs(Math.cos(a)) * 1.55, Math.sin(a) * 1.5], 0.12, HORN, [0, 0.05, 0], 'bone', 4);
  }
  const legs = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * TAU + 0.39, x = Math.cos(a) * 0.85 - 0.15, z = Math.sin(a) * 0.9, y = Y - 0.45, b = k.bone(body, x, y, z, true), kx = x + Math.cos(a) * 0.55, kz = z + Math.sin(a) * 0.6, b2 = k.bone(b, kx, y + 0.18, kz);
    k.limb(b, [x, y, z], [kx, y + 0.18, kz], 0.24, 0.16, tint(c, -0.1), { ...o, k: 0.08, n: 0.02 }).limb(b2, [kx, y + 0.18, kz], [kx + Math.cos(a) * 0.35, 0.12, kz + Math.sin(a) * 0.35], 0.16, 0.08, tint(c, -0.25), { ...o, k: 0.06, n: 0.02 });
    k.horn(b2, [kx + Math.cos(a) * 0.33, 0.2, kz + Math.sin(a) * 0.33], [kx + Math.cos(a) * 0.62, 0, kz + Math.sin(a) * 0.62], 0.09, '#1c1210', [0, 0.06, 0], 'bone', 4);
    return { b, b2, a };
  });
  return finish(k, (p, atk) => {
    const w = p * TAU, t = thrust(atk), u = atk > 0 && atk < 0.45 ? windup(atk) : 0;
    k.joint(body).position.set(t * 0.4 - u * 0.2, Y + Math.sin(w * 2) * 0.04, 0);
    k.joint(body).scale.set(1 + t * 0.08, 1 + Math.sin(w * 2) * 0.02 - t * 0.04 + u * 0.08, 1 + u * 0.08);
    legs.forEach((l, i) => {
      const q = w + (i % 2) * Math.PI, lift = Math.max(0, Math.cos(q));
      k.joint(l.b).rotation.y = Math.sin(q) * 0.24 * (Math.sin(l.a) > 0 ? 1 : -1);
      k.joint(l.b2).rotation.set(-Math.sin(l.a) * lift * 0.35, 0, Math.cos(l.a) * lift * 0.35);
    });
  });
}

export function crystal(s: Spec, lod: Lod): Built {
  const k = new Sculpt({ cell: cellFor(lod, 0.08), q: qFor(lod) });
  const Y = 1.7, c = blend(s.body, s.glow, 0.2), eye = k.bone(0, 0, Y, 0), ring = k.bone(0, 0, Y, 0);
  const spike = (b: number, a: V3, e: V3, r: number, col: string): void => {
    const l = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]);
    k.turned(b, a, e, [[r * 0.55, 0], [r, l * 0.2], [r * 0.8, l * 0.72], [0, l]], col, 'chrome', 6);
  };
  // Rock it grew out of, a crown of crystal, and the eye it all points at.
  k.ell(0, [0, 0.18, 0], [1.05, 0.34, 1.05], '#3a3440', { k: 0.1, s: 'rock', n: 0.08, f: 3 });
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU, R = 0.55 + (i % 3) * 0.12, h = 1 + ((i * 5) % 4) * 0.42;
    spike(0, [Math.cos(a) * R, 0.15, Math.sin(a) * R], [Math.cos(a) * (R + 0.5 + (i % 2) * 0.25), 0.2 + h, Math.sin(a) * (R + 0.5 + (i % 2) * 0.25)], 0.15 + (i % 3) * 0.04, i % 4 ? c : blend(c, '#ffffff', 0.35));
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    spike(ring, [Math.cos(a) * 1.02, Y + (i % 2) * 0.16 - 0.08, Math.sin(a) * 1.02], [Math.cos(a) * 1.3, Y + 0.55 + (i % 3) * 0.2, Math.sin(a) * 1.3], 0.1, i % 3 ? c : s.glow);
  }
  k.ball(eye, [0, Y, 0], 0.62, '#e8dff0', 'chrome', 24).ball(eye, [0.36, Y, 0], [0.32, 0.4, 0.4], s.glow, 'glow', 18).ball(eye, [0.6, Y, 0], [0.12, 0.3, 0.09], '#0a0410', 'smooth', 12);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    k.tube(eye, [[0.3, Y + Math.cos(a) * 0.54, Math.sin(a) * 0.54], [0.02, Y + Math.cos(a + 0.2) * 0.63, Math.sin(a + 0.2) * 0.63], [-0.35, Y + Math.cos(a - 0.1) * 0.52, Math.sin(a - 0.1) * 0.52]], 0.018, 0.008, '#a83a6a', 'flesh', 5);
  }
  for (const sd of SIDES) k.ell(eye, [-0.08, Y + sd * 0.32, 0], [0.62, 0.42, 0.68], '#4a3a54', { k: 0.05, s: 'chitin', n: 0.03 });
  k.ell(eye, [0.55, Y, 0], [0.65, 0.42, 0.56], '#2a1a30', { k: 0.05, s: 'chitin', cut: true });
  return finish(k, (p, atk) => {
    const w = p * TAU, t = thrust(atk);
    k.joint(ring).rotation.y = w;
    k.joint(eye).position.set(t * 0.15, Y + Math.sin(w) * 0.08, 0);
    k.joint(eye).rotation.y = Math.sin(w) * 0.25 * (atk > 0 ? 0 : 1);
    k.joint(ring).position.y = Y + Math.sin(w + 1) * 0.08;
    k.joint(ring).scale.setScalar(1 + t * 0.25);
  });
}
