import { blend, cellFor, finish, GORE, qFor, Sculpt, SIDES, TAU, thrust, tint, windup, type Built, type Lod, type V3 } from './kit';
import type { Spec } from './rigs';

/** Things in shells: plated bodies in overlapping bands, jointed legs with claws and hairs, and what each is armed with. */
export function bug(s: Spec, lod: Lod): Built {
  const v = s.bug, queen = v === 'queen', spider = v === 'spider', scorp = v === 'scorpion', leaper = v === 'leaper', spit = v === 'spitter';
  const Q = queen ? 1.75 : 1;
  const k = new Sculpt({ cell: cellFor(lod, queen ? 0.085 : 0.05), q: qFor(lod) });
  const c = blend(s.body, '#3a2c22', 0.18), dk = blend(s.dark, '#140e0a', 0.3), hi = tint(c, 0.12);
  const sh = { k: 0.03, s: 'chitin' as const, n: 0.01 * Q, f: 7 };
  const y = (spider ? 0.8 : queen ? 0.85 : scorp ? 0.5 : 0.55) * (queen ? 1.35 : 1);
  const body = k.bone(0, 0, y, 0);
  // Thorax: three lapped plates over soft joints.
  k.ell(body, [0, y - 0.04 * Q, 0], [0.5 * Q, 0.24 * Q, 0.32 * Q], dk, { k: 0.05, s: 'skin' });
  for (let i = 0; i < 3; i++) k.ell(body, [(0.28 - i * 0.27) * Q, y + 0.07 * Q, 0], [0.22 * Q, (0.27 + (i === 1 ? 0.05 : 0)) * Q, (0.36 + (i === 1 ? 0.07 : 0)) * Q], i % 2 ? hi : c, { ...sh, r: [0, 0, 0.18] });
  for (const sd of SIDES) for (let i = 0; i < 3; i++) k.horn(body, [(0.24 - i * 0.26) * Q, y + 0.24 * Q, sd * 0.24 * Q], [(0.1 - i * 0.28) * Q, y + 0.46 * Q, sd * 0.42 * Q], 0.05 * Q, dk, [0, 0, 0], 'chitin', 3);
  // Abdomen.
  const ax = -0.62 * Q, abd = k.bone(body, ax, y + 0.03, 0, true);
  const tail: number[] = [];
  let sting = 0;
  if (scorp) {
    for (let i = 0; i < 4; i++) k.ell(abd, [ax - 0.02 - i * 0.17, y + 0.05, 0], [0.15, 0.22 - i * 0.02, 0.37 - i * 0.045], i % 2 ? hi : c, { ...sh, r: [0, 0, 0.15] });
    let par = abd, x = ax - 0.72;
    for (let i = 0; i < 6; i++) {
      const b = k.bone(par, x, y + 0.05, 0), r = 0.14 - i * 0.008;
      k.ell(b, [x - 0.15, y + 0.05, 0], [0.18, r, r * 0.95], i % 2 ? c : hi, sh).ball(b, [x, y + 0.05, 0], r * 0.72, dk, 'chitin', 8);
      for (const sd of SIDES) k.horn(b, [x - 0.22, y + 0.05 + r * 0.8, sd * r * 0.5], [x - 0.3, y + 0.05 + r * 1.6, sd * r * 0.8], 0.03, dk, [0, 0, 0], 'chitin', 2);
      tail.push(b);
      par = b;
      x -= 0.29;
    }
    sting = k.bone(par, x, y + 0.05, 0);
    k.ell(sting, [x - 0.12, y + 0.07, 0], [0.19, 0.17, 0.15], blend(c, s.glow, 0.25), sh).horn(sting, [x - 0.24, y + 0.06, 0], [x - 0.5, y - 0.22, 0], 0.08, '#120c08', [-0.12, 0.08, 0], 'chitin', 6);
  } else if (spit) {
    // A sac of acid you can see the glow in.
    k.ell(abd, [ax - 0.28, y + 0.14, 0], [0.62, 0.5, 0.52], blend(s.glow, '#2a3a10', 0.35), { k: 0.05, s: 'flesh', n: 0.03, f: 4 });
    for (let i = 0; i < 3; i++) k.ell(abd, [ax + 0.05 - i * 0.3, y + 0.32, 0], [0.16, 0.36 - i * 0.02, 0.46 - i * 0.05], c, { ...sh, r: [0, 0, 0.25] });
    for (let i = 0; i < 12; i++) k.ball(abd, [ax - 0.3 + Math.cos(i * 2.4) * 0.45, y + 0.1 + Math.sin(i * 1.7) * 0.28, (i % 2 ? 1 : -1) * (0.44 - Math.abs(Math.cos(i * 2.4)) * 0.12)], 0.07 + (i % 3) * 0.02, s.glow, 'glow', 8);
  } else if (queen) {
    k.ell(abd, [ax - 1.25, y + 0.1, 0], [1.55, 0.88, 0.98], '#c8b088', { k: 0.08, s: 'flesh', n: 0.05, f: 2.4 });
    for (let i = 0; i < 6; i++) k.ell(abd, [ax - 0.05 - i * 0.46, y + 0.42, 0], [0.2, 0.68 - Math.abs(i - 2) * 0.07, 0.86 - Math.abs(i - 2) * 0.08], i % 2 ? c : hi, { ...sh, r: [0, 0, 0.18] });
    for (let i = 0; i < 26; i++) {
      const a = i * 2.39, t = (i + 0.5) / 26, xx = ax - 0.2 - t * 2.1, w = Math.sin(Math.min(1, t * 0.9 + 0.12) * Math.PI) * 0.92, q = 0.5 + Math.sin(a) * 0.75;
      k.ball(abd, [xx, y + 0.05 - Math.cos(q) * 0.62 * w, Math.sin(q) * w * (i % 2 ? 1 : -1)], [0.16, 0.2, 0.16], i % 4 ? '#e8d8b0' : blend('#e8d8b0', s.glow, 0.4), 'flesh', 9);
    }
    for (const sd of SIDES) for (let j = 0; j < 2; j++) k.plate(body, [[-0.1 - j * 0.3, y + 0.52, sd * 0.24], [-0.7 - j * 0.35, y + 1 - j * 0.15, sd * (1.35 - j * 0.3)], [-2.2 - j * 0.2, y + 1.05 - j * 0.1, sd * (1.35 - j * 0.2)], [-2.5 - j * 0.1, y + 0.95, sd * 0.75], [-1.2, y + 0.72, sd * 0.2]], 0.02, blend('#b89a6a', s.body, 0.3), 'glass');
  } else {
    const r = spider ? 0.62 : v === 'crawler' ? 0.42 : 0.5;
    if (v === 'crawler') for (let i = 0; i < 5; i++) k.ell(abd, [ax + 0.05 - i * 0.24, y + 0.02 - i * 0.02, 0], [0.19, 0.27 - i * 0.03, 0.38 - i * 0.05], i % 2 ? c : hi, { ...sh, r: [0, 0, 0.2] });
    else {
      k.ell(abd, [ax - r * 0.65, y + (spider ? 0.2 : 0.06), 0], [r * 1.25, r * 0.86, r], c, { ...sh, n: 0.02 });
      if (!spider) {
        // Wing cases split down the back, wing tips showing.
        k.limb(abd, [ax + 0.05, y + 0.46, 0], [ax - r * 1.9, y + 0.28, 0], 0.035, 0.035, '#0a0806', { k: 0.03, s: 'chitin', cut: true });
        for (const sd of SIDES) k.plate(abd, [[ax - r * 1.2, y + 0.26, sd * 0.06], [ax - r * 2.6, y + 0.02, sd * 0.24], [ax - r * 2.2, y + 0.04, sd * 0.4], [ax - r * 1.1, y + 0.1, sd * 0.38]], 0.015, '#8a7a5a', 'glass');
      } else for (let i = 0; i < 5; i++) k.ell(abd, [ax - r * (0.2 + i * 0.32), y + 0.2 + r * (0.8 - Math.abs(i - 1.5) * 0.12), 0], [0.1, 0.05, 0.13 - i * 0.012], s.glow, { k: 0.03, s: 'glow' });
    }
    if (v === 'beetle') for (let i = 0; i < 8; i++) k.eye(abd, [ax - 0.1 - (i % 4) * 0.2, y + 0.33 - (i % 4) * 0.03, (i < 4 ? 1 : -1) * 0.27], 0.03, s.glow);
  }
  // Head: shield, eyes in clusters, feelers, jaws.
  const hx = 0.52 * Q, head = k.bone(body, hx, y, 0, true), hr = 0.24 * Q;
  k.ell(head, [hx + 0.1 * Q, y, 0], [hr * 1.25, hr * 0.86, hr * 1.05], dk, sh).ell(head, [hx + 0.04 * Q, y + hr * 0.5, 0], [hr * 1.15, hr * 0.55, hr * 1.12], c, { ...sh, r: [0, 0, -0.25] });
  if (queen) {
    // Her crest.
    for (let i = -2; i <= 2; i++) k.horn(head, [hx - 0.05, y + hr * 0.75, i * 0.13], [hx - 0.65 + Math.abs(i) * 0.12, y + 1.05 - Math.abs(i) * 0.16, i * 0.42], 0.13, c, [0.1, 0.16, 0], 'chitin', 7);
    k.ell(head, [hx + 0.42, y - 0.2, 0], [0.16, 0.2, 0.18], GORE, { k: 0.03, s: 'flesh' });
  }
  const eyes = spider ? 4 : 2;
  for (const sd of SIDES) {
    for (let i = 0; i < eyes; i++) k.eye(head, [hx + hr * (1.28 - i * 0.22), y + hr * (0.24 + i * 0.2), sd * hr * (0.28 + i * 0.2)], hr * (i ? 0.13 : 0.2), s.glow);
    if (!spider && !scorp) k.tube(head, [[hx + hr, y + hr * 0.5, sd * hr * 0.3], [hx + hr * 2.2, y + hr * 2, sd * hr * 1.1], [hx + hr * 3.8, y + hr * 1.7, sd * hr * 2]], 0.022 * Q, 0.008 * Q, dk, 'chitin', 5);
  }
  const mand: number[] = [];
  for (const sd of SIDES) {
    const mx = hx + hr * 1.05, b = k.bone(head, mx, y - hr * 0.3, sd * hr * 0.4), L = (spider ? 0.26 : v === 'crawler' ? 0.44 : 0.32) * Q;
    if (spider) k.ell(b, [mx + 0.05, y - hr * 0.4, sd * hr * 0.42], [0.12, 0.1, 0.09], dk, sh).horn(b, [mx + 0.12, y - hr * 0.5, sd * hr * 0.42], [mx + 0.12, y - hr * 0.5 - L, sd * hr * 0.3], 0.05, '#0e0a08', [0.1, 0, 0], 'chitin', 5);
    else {
      k.horn(b, [mx, y - hr * 0.3, sd * hr * 0.45], [mx + L, y - hr * 0.45, sd * hr * 0.12], 0.075 * Q, '#1c120c', [L * 0.15, 0, sd * L * 0.42], 'chitin', 7);
      for (let i = 0; i < 2; i++) k.horn(b, [mx + L * (0.4 + i * 0.25), y - hr * 0.38, sd * (hr * 0.4 + L * 0.2 - i * L * 0.12)], [mx + L * (0.48 + i * 0.25), y - hr * 0.38, sd * (hr * 0.1 + L * 0.05)], 0.03 * Q, '#1c120c', [0, 0, 0], 'chitin', 2);
    }
    mand.push(b);
  }
  // Pincers.
  const pinc: { a: number; b: number; f: number }[] = [];
  if (scorp || queen) for (const sd of SIDES) {
    const px = 0.34 * Q, pz = sd * 0.3 * Q, ex = px + 0.32 * Q, ez = sd * 0.72 * Q, wx = ex + 0.42 * Q, wz = sd * 0.6 * Q, r = 0.075 * Q;
    const a = k.bone(body, px, y, pz, true), b = k.bone(a, ex, y + 0.04, ez), f = k.bone(b, wx + 0.12 * Q, y + 0.05, wz - sd * 0.06 * Q);
    k.limb(a, [px, y, pz], [ex, y + 0.04, ez], r, r * 1.25, c, sh).ball(b, [ex, y + 0.04, ez], r * 1.3, dk, 'chitin', 9).limb(b, [ex, y + 0.04, ez], [wx, y + 0.04, wz], r, r * 1.3, hi, sh);
    k.ell(b, [wx + 0.2 * Q, y + 0.05, wz + sd * 0.03], [0.3 * Q, 0.14 * Q, 0.17 * Q], c, sh);
    k.horn(b, [wx + 0.36 * Q, y + 0.05, wz + sd * 0.08 * Q], [wx + 0.86 * Q, y + 0.03, wz - sd * 0.06 * Q], 0.1 * Q, tint(dk, 0.05), [0, 0, sd * 0.16 * Q], 'chitin', 7);
    k.horn(f, [wx + 0.2 * Q, y + 0.05, wz - sd * 0.1 * Q], [wx + 0.8 * Q, y + 0.03, wz - sd * 0.12 * Q], 0.075 * Q, '#1c120c', [0, 0, -sd * 0.12 * Q], 'chitin', 6);
    pinc.push({ a, b, f });
  }
  // Legs: hip out, a thigh up over the back, a shin down to a hooked foot.
  const n = spider || scorp ? 4 : 3;
  const legs: { a: number; b: number; ph: number; sd: number; hind: boolean }[] = [];
  const R = (spider ? 1.55 : leaper ? 0.95 : 1.0) * (queen ? 1.75 : 1), up = (spider ? 0.75 : 0.38) * Q;
  for (let i = 0; i < n; i++) for (const sd of SIDES) {
    const t = n > 1 ? i / (n - 1) : 0, fan = 0.75 - t * 1.6, hx0 = (0.26 - t * 0.5) * Q, hind = leaper && i === n - 1;
    const p0: V3 = [hx0, y - 0.06 * Q, sd * 0.24 * Q], kx = hx0 + Math.sin(fan) * R * 0.42 * (hind ? -0.3 : 1), kz = sd * (0.24 * Q + Math.cos(fan) * R * 0.48);
    const p1: V3 = [hind ? kx - 0.35 : kx, y + (hind ? 0.85 : up), kz * (hind ? 0.75 : 1)], p2: V3 = [hx0 + Math.sin(fan) * R * (hind ? 0.75 : 0.95), 0.02, sd * (0.24 * Q + Math.cos(fan) * R)];
    const a = k.bone(body, ...p0, true), b = k.bone(a, ...p1), r = (hind ? 0.12 : spider ? 0.062 : 0.07) * Q;
    k.ball(a, p0, r * 1.5, dk, 'chitin', 8);
    k.turned(a, p0, p1, [[r * 0.6, 0], [r * 1.25, dist(p0, p1) * 0.3], [r * 0.8, dist(p0, p1) * 0.97]], c, 'chitin', 9).ball(b, p1, r * 1.05, hi, 'chitin', 8);
    const mid: V3 = [(p1[0] + p2[0]) / 2 + (p2[0] - p0[0]) * 0.1, (p1[1] + p2[1]) / 2 - 0.02, (p1[2] + p2[2]) / 2 + sd * 0.07 * Q];
    k.turned(b, p1, mid, [[r * 0.55, 0], [r * 0.95, dist(p1, mid) * 0.35], [r * 0.6, dist(p1, mid)]], dk, 'chitin', 8).horn(b, mid, p2, r * 0.62, c, [0, 0, 0], 'chitin', 3).ball(b, mid, r * 0.68, dk, 'chitin', 7);
    for (let q = 0; q < 3; q++) k.horn(b, lerp(p1, p2, 0.2 + q * 0.2), add(lerp(p1, p2, 0.27 + q * 0.2), [0, 0.07 * Q, sd * 0.12 * Q]), 0.018 * Q, dk, [0, 0, 0], 'chitin', 2);
    legs.push({ a, b, ph: ((i + (sd > 0 ? 1 : 0)) % 2) * 0.5, sd, hind });
  }
  const J = (b: number): ReturnType<Sculpt['joint']> => k.joint(b);
  return finish(k, (p, atk) => {
    const w = p * TAU, u = atk > 0 && atk < 0.45 ? windup(atk) : 0, t = thrust(atk);
    for (const l of legs) {
      const q = w + l.ph * TAU, lift = Math.max(0, Math.cos(q));
      J(l.a).rotation.y = Math.sin(q) * 0.26 * l.sd * -1 * -1;
      J(l.a).rotation.x = -l.sd * lift * 0.3;
      J(l.b).rotation.x = l.sd * lift * 0.25;
      if (l.hind) J(l.b).rotation.z = t * 0.5;
    }
    J(body).position.set((leaper ? 0.5 : 0.18) * t - u * 0.15, y + Math.abs(Math.sin(w * 2)) * 0.03 + (leaper ? t * 0.5 : u * 0.1), 0);
    J(body).rotation.z = u * 0.22 - t * (leaper ? -0.15 : 0.1);
    J(body).rotation.y = Math.sin(w) * 0.05;
    J(head).rotation.z = Math.sin(w * 2) * 0.04;
    const op = 0.12 + Math.sin(w * 2) * 0.05 + Math.max(u, t) * 0.55;
    mand.forEach((b, i) => {
      if (spider) J(b).rotation.z = Math.max(u, t) * 0.8;
      else J(b).rotation.y = -SIDES[i] * op;
    });
    J(abd).rotation.z = Math.sin(w * 2) * 0.03;
    if (spit) J(abd).scale.setScalar(1 + u * 0.2 - t * 0.1);
    // Up over its back, then the sting comes down past its own head.
    tail.forEach((b, i) => {
      J(b).rotation.z = -(i === 0 ? 0.55 : 0.5) - (atk > 0 ? (atk < 0.45 ? -u * 0.06 : t * 0.1 * (i > 2 ? 1 : 0.4)) : 0);
      J(b).rotation.y = Math.sin(w + i * 0.4) * 0.04;
    });
    if (sting) J(sting).rotation.z = -0.35 + t * 0.4;
    pinc.forEach((q, i) => {
      J(q.a).rotation.y = -SIDES[i] * (0.1 + Math.sin(w + i) * 0.08 + u * 0.45 - t * 0.3);
      J(q.a).rotation.z = 0.1 + u * 0.35;
      J(q.b).rotation.y = SIDES[i] * (0.15 + t * 0.25);
      J(q.f).rotation.y = SIDES[i] * (0.12 + u * 0.55 + Math.sin(w * 2 + i) * 0.06);
    });
  });
}
const dist = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
