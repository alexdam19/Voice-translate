import { blend, cellFor, finish, IRON, LEATHER, qFor, RUBBER, Sculpt, SIDES, STEEL, TAU, thrust, tint, windup, type Built, type Kind, type Lod, type V3 } from './kit';
import type { Spec } from './rigs';

/** Everything with an engine: bevelled plate, rivets, hoses, tread, glass and gun barrels, on wheels, tracks, legs or rotors. */

/** Shows a muzzle flash during the blow. */
const flashOn = (k: Sculpt, b: number[], atk: number): void => b.forEach((f) => k.joint(f).scale.setScalar(atk > 0.3 && atk < 0.8 ? 1 : 0.001));
function muzzle(k: Sculpt, par: number, at: V3, r: number, col = '#ffd98a'): number {
  const b = k.bone(par, ...at);
  k.ball(b, at, [r * 1.7, r * 0.8, r * 0.8], col, 'glow', 8);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    k.horn(b, at, [at[0] + r * 1.6, at[1] + Math.cos(a) * r * 1.9, at[2] + Math.sin(a) * r * 1.9], r * 0.4, col, [0, 0, 0], 'glow', 2);
  }
  return b;
}
/** A gun barrel along +X with a jacket, vents and a muzzle brake. */
function barrel(k: Sculpt, b: number, a: V3, len: number, r: number, col = '#24272b'): V3 {
  const e: V3 = [a[0] + len, a[1], a[2]];
  k.turned(b, a, e, [[0, 0], [r * 1.7, 0.001], [r * 1.7, len * 0.22], [r * 1.25, len * 0.26], [r * 1.25, len * 0.5], [r, len * 0.53], [r, len * 0.88], [r * 1.5, len * 0.89], [r * 1.5, len * 0.985], [r * 0.7, len], [r * 0.65, len * 0.96], [0, len * 0.95]], col, 'metal', 14);
  for (let i = 0; i < 3; i++) k.ring(b, [a[0] + len * (0.3 + i * 0.075), a[1], a[2]], r * 1.28, r * 0.1, [1, 0, 0], STEEL);
  return e;
}
/** A tyre with tread blocks on a dished rim. */
function wheel(k: Sculpt, par: number, c: V3, r: number, w: number, col: string): number {
  const b = k.bone(par, ...c), n = k.q > 0.8 ? 18 : 10;
  const p = (z: number): V3 => [c[0], c[1], c[2] + z];
  k.turned(b, p(-w / 2), p(w / 2), [[r * 0.6, 0], [r * 0.9, 0.0], [r * 0.985, w * 0.14], [r * 0.985, w * 0.86], [r * 0.9, w], [r * 0.6, w], [r * 0.58, w * 0.8], [r * 0.58, w * 0.2], [r * 0.6, 0]], RUBBER, 'rubber', 22);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    for (const s of SIDES) k.block(b, [c[0] + Math.cos(a + s * 0.09) * r * 0.985, c[1] + Math.sin(a + s * 0.09) * r * 0.985, c[2] + s * w * 0.25], [r * 0.05, r * 0.09, w * 0.23], '#202225', 'rubber', [0, 0, a]);
  }
  k.rod(b, p(-w * 0.34), p(w * 0.34), r * 0.58, r * 0.58, col, 'metal', 16).rod(b, p(-w * 0.55), p(w * 0.55), r * 0.2, r * 0.2, IRON, 'metal', 10);
  for (let i = 0; i < 6; i++) for (const s of SIDES) k.ball(b, [c[0] + Math.cos((i / 6) * TAU) * r * 0.38, c[1] + Math.sin((i / 6) * TAU) * r * 0.38, c[2] + s * w * 0.35], r * 0.055, STEEL, 'metal', 6);
  return b;
}
/** A caterpillar track round its wheels: a band, its grousers, and wheels on both faces (their joints come back). */
function track(k: Sculpt, par: number, c: V3, L: number, H: number, w: number, col: string): number[] {
  const r = H / 2, run = L - H, per = run * 2 + TAU * r, N = Math.max(12, Math.round(per / (H * 0.32)));
  k.slab(par, c, [L / 2, H / 2, w * 0.46], H * 0.49, '#1b1c1f', { k: 0.01, s: 'rubber' });
  for (let i = 0; i < N; i++) {
    let d = (i / N) * per, x: number, y = r, a = 0;
    if (d < run) x = -run / 2 + d;
    else if ((d -= run) < Math.PI * r) {
      a = -d / r;
      x = run / 2 + Math.sin(d / r) * r;
      y = Math.cos(d / r) * r;
    } else if ((d -= Math.PI * r) < run) {
      a = Math.PI;
      x = run / 2 - d;
      y = -r;
    } else {
      d -= run;
      a = Math.PI - d / r;
      x = -run / 2 - Math.sin(d / r) * r;
      y = -Math.cos(d / r) * r;
    }
    k.block(par, [c[0] + x, c[1] + y, c[2]], [H * 0.11, H * 0.075, w * 0.5], i % 2 ? '#34373b' : '#2a2d31', 'metal', [0, 0, a], 0.3);
  }
  const n = Math.max(3, Math.round(run / (H * 0.62))), wheels: number[] = [];
  for (const s of SIDES) for (let i = 0; i <= n; i++) {
    const end = i === 0 || i === n, rr = end ? H * 0.38 : H * 0.29, x = c[0] - run / 2 + (run * i) / n, y = c[1] - (end ? 0 : H * 0.12), b = k.bone(par, x, y, c[2] + s * w * 0.5);
    k.rod(b, [x, y, c[2] + s * w * 0.42], [x, y, c[2] + s * w * 0.56], rr, rr, col, 'paint', 14).rod(b, [x, y, c[2] + s * w * 0.56], [x, y, c[2] + s * w * 0.62], rr * 0.4, rr * 0.36, IRON, 'metal', 8);
    for (let q = 0; q < 5; q++) k.ball(b, [x + Math.cos((q / 5) * TAU) * rr * 0.65, y + Math.sin((q / 5) * TAU) * rr * 0.65, c[2] + s * w * 0.565], rr * 0.09, STEEL, 'metal', 5);
    wheels.push(b);
  }
  return wheels;
}
function rivets(k: Sculpt, b: number, a: V3, e: V3, n: number, r = 0.018): void {
  if (k.q < 0.8) return;
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    k.ball(b, [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t, a[2] + (e[2] - a[2]) * t], r, STEEL, 'metal', 5);
  }
}

export function vehicle(s: Spec, lod: Lod): Built {
  const k = new Sculpt({ cell: cellFor(lod, 0.06), q: qFor(lod) });
  const v = s.veh, P = blend(s.body, '#6a6254', 0.35), P2 = tint(P, -0.3), RUSTY = blend('#7a4a2c', P, 0.2), acc = blend(s.accent, '#8a7a5a', 0.4), G = '#101a22';
  const hull = k.bone(0, 0, 0, 0), flashes: number[] = [], wheels: { b: number; r: number }[] = [];
  let turret = 0;
  if (v === 'tank') {
    for (const sd of SIDES) {
      track(k, hull, [0, 0.34, sd * 0.62], 2.5, 0.62, 0.42, P2).forEach((b) => wheels.push({ b, r: 0.2 }));
      k.block(hull, [0, 0.74, sd * 0.64], [1.28, 0.035, 0.26], P, 'paint');
      for (let i = 0; i < 4; i++) k.block(hull, [-0.85 + i * 0.57, 0.56, sd * 0.88], [0.26, 0.2, 0.025], i % 2 ? P : tint(P, -0.08), 'paint', [sd * -0.12, 0, 0]);
    }
    k.block(hull, [-0.05, 0.62, 0], [1.05, 0.26, 0.46], P, 'paint').block(hull, [1.02, 0.66, 0], [0.3, 0.05, 0.46], P, 'paint', [0, 0, -0.72]).block(hull, [1.05, 0.44, 0], [0.24, 0.05, 0.46], P2, 'paint', [0, 0, 0.75]);
    k.block(hull, [-0.8, 0.9, 0], [0.28, 0.03, 0.4], P2, 'metal');
    for (let i = 0; i < 6; i++) k.block(hull, [-1 + i * 0.085, 0.94, 0], [0.018, 0.015, 0.34], IRON);
    for (const sd of SIDES) k.rod(hull, [-1.1, 0.72, sd * 0.3], [-1.35, 0.78, sd * 0.3], 0.07, 0.08, '#2a2420').ball(hull, [1.12, 0.78, sd * 0.36], 0.055, '#ffe0a0', 'glow', 8);
    turret = k.bone(hull, -0.08, 0.9, 0);
    k.slab(turret, [-0.1, 1.08, 0], [0.55, 0.19, 0.44], 0.14, P, { k: 0.05, s: 'paint' }).slab(turret, [0.36, 1.06, 0], [0.24, 0.15, 0.3], 0.08, P, { k: 0.08, s: 'paint' }).slab(turret, [-0.68, 1.1, 0], [0.18, 0.13, 0.36], 0.04, P2, { k: 0.03, s: 'paint' });
    k.rod(turret, [-0.15, 1.24, 0.16], [-0.15, 1.33, 0.16], 0.17, 0.16, P2, 'paint', 18).rod(turret, [-0.15, 1.33, 0.16], [-0.15, 1.36, 0.16], 0.12, 0.12, IRON).block(turret, [0.12, 1.3, -0.18], [0.1, 0.06, 0.08], IRON).block(turret, [0.225, 1.3, -0.18], [0.008, 0.035, 0.055], s.glow, 'glow');
    k.rod(turret, [-0.6, 1.2, -0.28], [-0.75, 2.1, -0.3], 0.012, 0.004, STEEL, 'metal', 5);
    k.block(turret, [0.6, 1.06, 0], [0.09, 0.15, 0.18], P2, 'metal');
    flashes.push(muzzle(k, turret, add(barrel(k, turret, [0.62, 1.06, 0], 1.35, 0.062), 0.12), 0.18));
    flashes.push(muzzle(k, turret, add(barrel(k, turret, [-0.05, 1.42, 0.16], 0.5, 0.022), 0.05), 0.05));
    rivets(k, turret, [-0.5, 1.2, 0.42], [0.2, 1.2, 0.42], 7);
  } else if (v === 'bike') {
    for (const [x, w] of [[0.72, 0.16], [-0.68, 0.24]] as const) wheels.push({ b: wheel(k, hull, [x, 0.36, 0], 0.36, w, STEEL), r: 0.36 });
    for (const sd of SIDES) k.rod(hull, [0.72, 0.36, sd * 0.13], [0.42, 1.02, sd * 0.1], 0.03, 0.028, STEEL).rod(hull, [-0.68, 0.36, sd * 0.16], [-0.1, 0.5, sd * 0.12], 0.03, 0.035, IRON).tube(hull, [[0.05, 0.42, sd * 0.13], [-0.35, 0.32, sd * 0.22], [-1.05, 0.44, sd * 0.24]], 0.045, 0.06, '#8a7a6a', 'chrome').rod(hull, [0.42, 1.02, sd * 0.05], [0.28, 1.12, sd * 0.36], 0.016, 0.018, IRON, 'metal', 6);
    k.slab(hull, [0.02, 0.5, 0], [0.24, 0.16, 0.13], 0.04, IRON, { k: 0.03, s: 'metal' });
    for (let i = 0; i < 5; i++) k.block(hull, [0.06 + i * 0.012, 0.52 + i * 0.045, 0], [0.13, 0.01, 0.17], STEEL, 'metal', [0, 0, 0.25]);
    k.ell(hull, [0.14, 0.88, 0], [0.31, 0.14, 0.15], P, { k: 0.04, s: 'paint' }).slab(hull, [-0.38, 0.8, 0], [0.3, 0.06, 0.13], 0.05, LEATHER, { k: 0.05, s: 'leather' });
    k.block(hull, [0.62, 0.98, 0], [0.03, 0.17, 0.2], RUSTY, 'paint', [0, 0, 0.35]).ball(hull, [0.68, 0.86, 0], [0.05, 0.08, 0.08], '#ffe0a0', 'glow', 10);
    for (const z of [-0.12, 0, 0.12]) k.horn(hull, [0.62, 1.1, z], [0.86, 1.28, z * 2.2], 0.03, STEEL, [0, 0, 0], 'metal', 2);
    // Its rider, low over the bars.
    k.limb(hull, [-0.36, 0.95, 0], [-0.08, 1.42, 0], 0.17, 0.19, acc, { k: 0.08, s: 'leather', n: 0.01 }).ell(hull, [0.04, 1.62, 0], [0.13, 0.15, 0.12], '#22252a', { k: 0.03, s: 'paint' }).ball(hull, [0.13, 1.61, 0], [0.05, 0.05, 0.1], s.glow, 'glow', 9);
    for (const sd of SIDES) k.limb(hull, [-0.06, 1.42, sd * 0.2], [0.1, 1.18, sd * 0.32], 0.07, 0.06, acc, { k: 0.05, s: 'leather' }).limb(hull, [0.1, 1.18, sd * 0.32], [0.3, 1.12, sd * 0.34], 0.055, 0.05, LEATHER, { k: 0.04, s: 'leather' }).limb(hull, [-0.34, 0.92, sd * 0.14], [0.08, 0.72, sd * 0.24], 0.1, 0.075, '#2e2a26', { k: 0.05, s: 'cloth' }).limb(hull, [0.08, 0.72, sd * 0.24], [-0.1, 0.36, sd * 0.24], 0.07, 0.055, '#1c1815', { k: 0.04, s: 'leather' }).horn(hull, [-0.06, 1.5, sd * 0.24], [-0.12, 1.74, sd * 0.36], 0.04, STEEL, [0, 0, 0], 'metal', 2);
    flashes.push(muzzle(k, hull, add(barrel(k, hull, [0.4, 0.72, 0.2], 0.6, 0.026), 0.06), 0.07));
  } else {
    const rig = v === 'rig', barge = v === 'barge', bug = v === 'buggy', L = barge ? 3 : rig ? 2.8 : v === 'truck' ? 2.4 : 2, W = barge ? 1.7 : bug ? 1.15 : 1.25;
    const wr = barge ? 0.4 : bug ? 0.37 : 0.34, y = wr + 0.08;
    const ax = rig ? [0.42, -0.12, -0.27, -0.42] : barge ? [0.4, 0.14, -0.14, -0.4] : v === 'truck' ? [0.36, -0.2, -0.38] : [0.38, -0.36];
    for (const a of ax) for (const sd of SIDES) wheels.push({ b: wheel(k, hull, [a * L, wr * (bug && a < 0 ? 1.12 : 1), sd * (W / 2 + 0.06)], wr * (bug && a < 0 ? 1.12 : 1), bug ? 0.26 : 0.22, bug ? acc : IRON), r: wr });
    for (const sd of SIDES) k.block(hull, [0, y, sd * W * 0.3], [L * 0.5, 0.07, 0.05], IRON);
    for (const a of ax) k.rod(hull, [a * L, wr, -W / 2], [a * L, wr, W / 2], 0.05, 0.05, '#2a2c30');
    if (bug) {
      // Bare tubes, a bucket seat, an engine hanging off the back.
      k.slab(hull, [0.45, y + 0.16, 0], [0.42, 0.11, 0.3], 0.06, P, { k: 0.05, s: 'paint', r: [0, 0, -0.16] }).slab(hull, [-0.1, y + 0.06, 0], [0.5, 0.05, 0.42], 0.03, IRON, { k: 0.03, s: 'metal' });
      for (const sd of SIDES) {
        k.tube(hull, [[0.92, y + 0.1, sd * 0.3], [0.4, y + 0.36, sd * 0.42], [0.05, y + 0.98, sd * 0.36], [-0.42, y + 0.98, sd * 0.36], [-0.95, y + 0.32, sd * 0.34]], 0.036, 0.036, acc, 'paint').tube(hull, [[0.4, y + 0.34, sd * 0.42], [-0.3, y + 0.32, sd * 0.5], [-0.42, y + 0.96, sd * 0.36]], 0.03, 0.03, acc, 'paint');
        k.rod(hull, [0.72, y + 0.3, sd * 0.3], [0.76, wr, sd * 0.5], 0.045, 0.04, '#c8a030', 'paint').rod(hull, [-0.62, y + 0.5, sd * 0.3], [-0.7, wr, sd * 0.5], 0.05, 0.045, '#c8a030', 'paint').ball(hull, [0.88, y + 0.26, sd * 0.2], [0.05, 0.08, 0.08], '#ffe0a0', 'glow', 10);
        k.tube(hull, [[-0.75, y + 0.35, sd * 0.12], [-1.05, y + 0.42, sd * 0.2], [-1.12, y + 0.85, sd * 0.22]], 0.05, 0.065, '#8a7a6a', 'chrome');
        k.block(hull, [-0.05, y + 0.24, sd * 0.47], [0.36, 0.13, 0.02], RUSTY, 'paint', [0, 0, 0.06]);
      }
      for (const x of [0.05, -0.42]) k.rod(hull, [x, y + 0.98, -0.36], [x, y + 0.98, 0.36], 0.034, 0.034, acc, 'paint');
      k.slab(hull, [-0.72, y + 0.3, 0], [0.24, 0.2, 0.24], 0.05, '#3a3d42', { k: 0.03, s: 'metal' });
      for (let i = 0; i < 4; i++) for (const sd of SIDES) k.rod(hull, [-0.58 - i * 0.1, y + 0.45, sd * 0.1], [-0.6 - i * 0.1, y + 0.62, sd * 0.2], 0.03, 0.035, STEEL, 'chrome', 8);
      // The driver.
      k.limb(hull, [-0.22, y + 0.2, 0], [-0.24, y + 0.56, 0], 0.17, 0.18, LEATHER, { k: 0.06, s: 'leather' }).ell(hull, [-0.18, y + 0.78, 0], [0.12, 0.14, 0.115], '#b8805a', { k: 0.04, s: 'skin' }).block(hull, [-0.07, y + 0.8, 0], [0.03, 0.035, 0.1], '#1a1c1e', 'rubber');
      for (const sd of SIDES) k.limb(hull, [-0.22, y + 0.54, sd * 0.18], [0.06, y + 0.44, sd * 0.16], 0.065, 0.045, '#b8805a', { k: 0.04, s: 'skin' });
      k.ring(hull, [0.1, y + 0.46, 0], 0.13, 0.018, [-0.8, 0.5, 0], '#17181a', 'rubber');
      k.block(hull, [0.98, y + 0.05, 0], [0.04, 0.12, 0.46], RUSTY, 'paint', [0, 0, -0.2]);
    } else {
      const cx = L * 0.3, ch = rig || barge ? 0.52 : 0.46;
      // Cab: bonnet, grille, armoured windscreen with slats, doors.
      k.slab(hull, [cx - 0.05, y + 0.18 + ch, 0], [0.34, ch, W * 0.46], 0.07, P, { k: 0.03, s: 'paint' }).slab(hull, [cx + 0.48, y + 0.38, 0], [0.3, 0.3, W * 0.4], 0.07, P, { k: 0.05, s: 'paint' });
      k.block(hull, [cx + 0.79, y + 0.36, 0], [0.02, 0.22, W * 0.3], '#17191b');
      for (let i = 0; i < 7; i++) k.block(hull, [cx + 0.82, y + 0.36, (i / 6 - 0.5) * W * 0.54], [0.014, 0.21, 0.014], STEEL, 'chrome');
      k.block(hull, [cx + 0.29, y + 0.3 + ch * 1.35, 0], [0.02, ch * 0.32, W * 0.38], G, 'glass', [0, 0, 0.12]);
      for (let i = 0; i < 4; i++) k.block(hull, [cx + 0.325, y + 0.18 + ch * (1.22 + i * 0.16), 0], [0.012, 0.014, W * 0.42], RUSTY, 'paint');
      for (const sd of SIDES) {
        k.block(hull, [cx - 0.02, y + 0.2 + ch * 0.8, sd * W * 0.47], [0.24, ch * 0.55, 0.02], P2, 'paint').block(hull, [cx, y + 0.24 + ch * 1.45, sd * W * 0.468], [0.18, ch * 0.24, 0.015], G, 'glass');
        k.ball(hull, [cx + 0.8, y + 0.2, sd * W * 0.36], [0.05, 0.08, 0.08], '#ffe0a0', 'glow', 10).rod(hull, [cx - 0.42, y + 0.2, sd * W * 0.44], [cx - 0.46, y + 1.55, sd * W * 0.44], 0.055, 0.06, '#7a7068', 'chrome').rod(hull, [cx - 0.46, y + 1.55, sd * W * 0.44], [cx - 0.56, y + 1.72, sd * W * 0.44], 0.06, 0.065, '#4a4440', 'chrome');
        k.slab(hull, [cx + 0.45, y + 0.35, sd * W * 0.5], [0.42, 0.045, 0.14], 0.03, P2, { k: 0.02, s: 'paint' });
      }
      rivets(k, hull, [cx - 0.3, y + 0.25 + ch * 1.96, W * 0.4], [cx + 0.2, y + 0.25 + ch * 1.96, W * 0.4], 6);
      // The ram: a plough of scrap plate and spikes.
      const pl = barge ? 7 : 5;
      for (const sd of SIDES) k.block(hull, [L * 0.5 + 0.22, y - 0.02, sd * W * 0.27], [0.035, 0.26, W * 0.3], sd < 0 ? RUSTY : '#5a5e64', 'paint', [0, sd * -0.42, -0.22]);
      for (let i = 0; i < pl; i++) {
        const z = (i / (pl - 1) - 0.5) * W;
        k.horn(hull, [L * 0.5 + 0.3 - Math.abs(z) * 0.35, y + 0.02, z], [L * 0.5 + 0.72 - Math.abs(z) * 0.4, y + 0.12, z * 1.1], 0.055, STEEL, [0, 0, 0], 'metal', 3);
      }
      const bx = -L * 0.2, bl = L * (barge ? 0.42 : 0.36);
      if (rig) {
        // A tanker drum, banded, chained down, with a walkway.
        k.rod(hull, [bx - bl, y + 0.62, 0], [bx + bl * 0.75, y + 0.62, 0], 0.5, 0.5, blend(P, '#8a8a84', 0.4), 'paint', 24);
        for (let i = 0; i < 5; i++) k.ring(hull, [bx - bl * 0.9 + i * bl * 0.4, y + 0.62, 0], 0.505, 0.03, [1, 0, 0], i % 2 ? RUSTY : IRON, 'paint');
        k.block(hull, [bx - bl * 0.12, y + 1.14, 0], [bl * 0.8, 0.02, 0.17], IRON);
        for (const sd of SIDES) k.tube(hull, [[bx - bl * 0.9, y + 1.36, sd * 0.17], [bx + bl * 0.65, y + 1.36, sd * 0.17]], 0.014, 0.014, STEEL).block(hull, [bx - bl * 0.1, y + 0.3, sd * W * 0.52], [bl * 0.85, 0.24, 0.025], sd > 0 ? RUSTY : P2, 'paint', [sd * 0.14, 0, 0]);
      } else if (barge) {
        // Decks of a wheeled galley: planked sides, shields along the rail, a torn sail.
        k.slab(hull, [bx - 0.05, y + 0.5, 0], [bl * 1.12, 0.36, W * 0.52], 0.06, '#6a4a30', { k: 0.03, s: 'wood' }).slab(hull, [bx - bl * 0.75, y + 1.02, 0], [bl * 0.36, 0.26, W * 0.46], 0.05, '#5a3e28', { k: 0.03, s: 'wood' });
        for (const sd of SIDES) for (let i = 0; i < 6; i++) k.rod(hull, [bx - bl * 0.95 + i * bl * 0.38, y + 0.74, sd * W * 0.52], [bx - bl * 0.95 + i * bl * 0.38, y + 0.74, sd * W * 0.57], 0.17, 0.16, [RUSTY, P, '#5a5e64'][i % 3], 'paint', 14).ball(hull, [bx - bl * 0.95 + i * bl * 0.38, y + 0.74, sd * W * 0.58], 0.05, STEEL, 'metal', 8);
        k.rod(hull, [bx + 0.1, y + 0.8, 0], [bx + 0.02, y + 2.9, 0], 0.055, 0.035, '#4a3420', 'wood').rod(hull, [bx + 0.06, y + 2.6, -0.95], [bx + 0.06, y + 2.6, 0.95], 0.032, 0.032, '#4a3420', 'wood');
        k.plate(hull, [[bx + 0.1, y + 2.58, -0.9], [bx + 0.1, y + 2.58, 0.9], [bx + 0.3, y + 1.9, 0.86], [bx + 0.2, y + 1.3, 0.72], [bx + 0.26, y + 1.42, 0.3], [bx + 0.24, y + 1.18, -0.1], [bx + 0.28, y + 1.4, -0.4], [bx + 0.2, y + 1.24, -0.8], [bx + 0.3, y + 1.9, -0.88]], 0.02, '#a88a64', 'cloth').ell(hull, [bx + 0.2, y + 2.1, 0], [0.12, 0.24, 0.24], s.glow, { k: 0.03, s: 'cloth', paint: true });
      } else {
        k.block(hull, [bx, y + 0.24, 0], [bl, 0.05, W * 0.48], IRON);
        for (const sd of SIDES) k.block(hull, [bx, y + 0.56, sd * W * 0.47], [bl, 0.28, 0.03], P, 'paint', [sd * 0.08, 0, 0]).block(hull, [bx + bl * 0.3, y + 0.62, sd * W * 0.505], [bl * 0.35, 0.2, 0.02], RUSTY, 'paint', [0, 0, 0.1]);
        k.block(hull, [bx - bl, y + 0.52, 0], [0.03, 0.26, W * 0.45], P2, 'paint');
        for (let i = 0; i < 4; i++) k.slab(hull, [bx - bl * 0.6 + (i % 2) * 0.42, y + 0.44, i < 2 ? -0.26 : 0.26], [0.18, 0.15, 0.17], 0.02, i % 2 ? '#5a6a3a' : '#7a5a34', { k: 0.01, s: i % 2 ? 'paint' : 'wood' });
      }
      for (const sd of SIDES) for (let i = 0; i < 3; i++) k.horn(hull, [bx - bl * 0.6 + i * bl * 0.6, y + 0.7, sd * W * 0.5], [bx - bl * 0.6 + i * bl * 0.6, y + 0.92, sd * W * 0.74], 0.04, STEEL, [0, 0, 0], 'metal', 2);
    }
    const tx = bug ? -0.18 : -L * 0.12, ty = bug ? y + 1.02 : rig ? y + 1.16 : barge ? y + 0.9 : y + 0.52;
    turret = k.bone(hull, tx, ty, 0);
    const g = rig || barge ? 1.35 : 1;
    k.rod(turret, [tx, ty - 0.04, 0], [tx, ty + 0.2 * g, 0], 0.1 * g, 0.07 * g, IRON).block(turret, [tx + 0.02, ty + 0.27 * g, 0], [0.2 * g, 0.075 * g, 0.07 * g], '#2b2e33').block(turret, [tx - 0.02, ty + 0.25 * g, 0.13 * g], [0.09 * g, 0.075 * g, 0.05 * g], '#5a5a3a', 'paint').block(turret, [tx + 0.22 * g, ty + 0.3 * g, 0], [0.018, 0.2 * g, 0.26 * g], RUSTY, 'paint', [0, 0, 0.12]);
    flashes.push(muzzle(k, turret, add(barrel(k, turret, [tx + 0.2 * g, ty + 0.27 * g, 0], 0.72 * g, 0.032 * g), 0.08), 0.1 * g));
  }
  return finish(k, (p, atk) => {
    const w = p * TAU, t = thrust(atk);
    for (const q of wheels) k.joint(q.b).rotation.z = -w * (v === 'tank' ? 2 : 1);
    k.joint(hull).position.y = Math.sin(w * 2) * 0.015;
    k.joint(hull).rotation.x = Math.sin(w) * 0.012;
    k.joint(hull).rotation.z = t * 0.03;
    if (turret) k.joint(turret).rotation.y = Math.sin(w) * 0.08 * (atk > 0 ? 0 : 1);
    flashOn(k, flashes, atk);
  });
}
const add = (a: V3, x: number): V3 => [a[0] + x, a[1], a[2]];

export function treadbot(s: Spec, lod: Lod): Built {
  const k = new Sculpt({ cell: cellFor(lod, 0.05), q: qFor(lod) });
  const P = blend(s.body, '#7a828a', 0.35), P2 = tint(P, -0.35), wheels: number[] = [], flashes: number[] = [];
  for (const sd of SIDES) {
    track(k, 0, [0, 0.27, sd * 0.5], 1.5, 0.5, 0.32, P2).forEach((b) => wheels.push(b));
    k.block(0, [0, 0.57, sd * 0.5], [0.78, 0.03, 0.19], P, 'paint');
  }
  k.slab(0, [0, 0.56, 0], [0.56, 0.17, 0.34], 0.06, P2, { k: 0.04, s: 'metal' }).rod(0, [0, 0.68, 0], [0, 0.82, 0], 0.27, 0.22, IRON);
  const top = k.bone(0, 0, 0.8, 0), head = k.bone(top, 0.02, 1.42, 0);
  k.slab(top, [-0.02, 1.08, 0], [0.32, 0.27, 0.33], 0.1, P, { k: 0.05, s: 'paint' }).slab(top, [0.24, 1.12, 0], [0.12, 0.18, 0.24], 0.06, P, { k: 0.05, s: 'paint' }).block(top, [0.37, 1.1, 0], [0.014, 0.05, 0.13], s.glow, 'glow').block(top, [-0.36, 1.1, 0], [0.09, 0.2, 0.22], IRON);
  for (let i = 0; i < 4; i++) k.block(top, [-0.46, 0.98 + i * 0.08, 0], [0.01, 0.018, 0.17], '#17191b');
  k.rod(top, [0.02, 1.32, 0], [0.02, 1.42, 0], 0.09, 0.08, IRON).slab(head, [0.05, 1.54, 0], [0.18, 0.12, 0.16], 0.05, P, { k: 0.02, s: 'paint' }).block(head, [0.235, 1.55, 0], [0.012, 0.03, 0.12], s.glow, 'glow').rod(head, [-0.05, 1.64, 0.1], [-0.08, 1.98, 0.12], 0.01, 0.005, STEEL, 'metal', 5);
  for (const sd of SIDES) k.block(head, [0.02, 1.55, sd * 0.175], [0.08, 0.06, 0.02], P2);
  const arms = SIDES.map((sd) => {
    const b = k.bone(top, 0, 1.2, sd * 0.42, true);
    k.ball(b, [0, 1.2, sd * 0.42], 0.15, P2, 'metal', 14).slab(b, [0, 1.3, sd * 0.47], [0.2, 0.05, 0.12], 0.04, P, { k: 0.02, s: 'paint' }).block(b, [0.2, 1.08, sd * 0.5], [0.28, 0.1, 0.085], IRON).tube(b, [[-0.05, 1.1, sd * 0.44], [-0.1, 0.92, sd * 0.4], [0.05, 0.98, sd * 0.36]], 0.025, 0.025, RUBBER, 'rubber');
    for (const o of [-0.045, 0.045]) flashes.push(muzzle(k, b, add(barrel(k, b, [0.44, 1.08, sd * 0.5 + o], 0.55, 0.028), 0.06), 0.075));
    return b;
  });
  return finish(k, (p, atk) => {
    const w = p * TAU, t = thrust(atk);
    wheels.forEach((b) => (k.joint(b).rotation.z = -w * 2));
    k.joint(top).rotation.y = atk > 0 ? 0 : Math.sin(w) * 0.16;
    k.joint(head).rotation.y = Math.sin(w + 1) * 0.25;
    arms.forEach((b, i) => {
      k.joint(b).position.x = -t * 0.07;
      k.joint(b).rotation.z = Math.sin(w + i) * 0.03 + t * 0.05;
    });
    flashOn(k, flashes, atk);
  });
}

/** A walker mech on reverse-jointed legs: hydraulic hips, an armoured cockpit, a gun and a missile rack on its shoulders. */
export function mech(s: Spec, lod: Lod): Built {
  const k = new Sculpt({ cell: cellFor(lod, 0.07), q: qFor(lod) });
  const P = blend(s.body, '#6e747a', 0.35), P2 = tint(P, -0.4), acc = blend(s.accent, '#c8882a', 0.35), HY = 1.75, flashes: number[] = [];
  const o = (kk: number, kd: Kind = 'paint'): { k: number; s: Kind } => ({ k: kk, s: kd });
  const hips = k.bone(0, 0, HY, 0), cab = k.bone(hips, 0, HY + 0.28, 0);
  k.slab(hips, [0, HY, 0], [0.28, 0.18, 0.36], 0.06, P2, o(0.04, 'metal')).rod(hips, [0, HY + 0.1, 0], [0, HY + 0.3, 0], 0.3, 0.26, IRON, 'metal', 20).block(hips, [0.3, HY - 0.05, 0], [0.04, 0.16, 0.14], acc, 'paint', [0, 0, 0.2]);
  const legs = SIDES.map((sd) => {
    const z = sd * 0.5, a = k.bone(hips, 0, HY, z, true), kx = 0.5, ky = HY - 0.62, b = k.bone(a, kx, ky, z + sd * 0.06), hx = -0.34, hy = 0.62, c = k.bone(b, hx, hy, z + sd * 0.08), f = k.bone(c, 0.12, 0.2, z + sd * 0.08), zz = z + sd * 0.07;
    k.ball(a, [0, HY, z], 0.23, IRON, 'metal', 16).slab(a, [0.26, HY - 0.28, zz], [0.42, 0.16, 0.14], 0.07, P, { ...o(0.03), r: [0, 0, -0.9] }).rod(a, [-0.1, HY - 0.12, zz - sd * 0.05], [kx - 0.18, ky - 0.05, zz - sd * 0.05], 0.05, 0.05, IRON).rod(a, [0.1, HY - 0.3, zz - sd * 0.05], [kx - 0.1, ky - 0.02, zz - sd * 0.05], 0.032, 0.032, STEEL, 'chrome');
    k.rod(b, [kx, ky, zz - 0.17], [kx, ky, zz + 0.17], 0.15, 0.15, P2, 'metal', 18).ball(b, [kx, ky, zz + sd * 0.19], [0.09, 0.09, 0.03], acc, 'paint').slab(b, [0.1, (ky + hy) / 2 + 0.02, zz], [0.5, 0.12, 0.11], 0.05, P, { ...o(0.03), r: [0, 0, 0.56] }).rod(b, [kx - 0.12, ky - 0.18, zz], [hx + 0.14, hy - 0.02, zz], 0.045, 0.045, STEEL, 'chrome');
    k.rod(c, [hx, hy, zz - 0.15], [hx, hy, zz + 0.15], 0.12, 0.12, P2, 'metal', 16).slab(c, [-0.12, 0.38, zz], [0.31, 0.09, 0.1], 0.04, P2, { ...o(0.03, 'metal'), r: [0, 0, -0.74] });
    k.slab(f, [0.14, 0.12, zz], [0.2, 0.09, 0.19], 0.05, P, o(0.03));
    for (const u of [-1, 0, 1]) k.block(f, [0.42 - Math.abs(u) * 0.05, 0.08, zz + u * 0.17], [0.17, 0.06, 0.065], P2, 'metal', [0, -u * 0.25, -0.12]).horn(f, [0.54, 0.09, zz + u * 0.2], [0.78 - Math.abs(u) * 0.05, 0, zz + u * 0.25], 0.05, STEEL, [0, 0.03, 0], 'metal', 2);
    k.block(f, [-0.14, 0.08, zz], [0.13, 0.05, 0.08], P2, 'metal', [0, 0, 0.2]);
    return { a, b, c, f };
  });
  // Cockpit: a wedge of plate with a lit slit, vents and tanks behind.
  const y = HY + 0.72;
  k.slab(cab, [0, y, 0], [0.62, 0.36, 0.46], 0.12, P, o(0.04)).slab(cab, [0.62, y - 0.04, 0], [0.3, 0.24, 0.32], 0.1, P, { ...o(0.06), r: [0, 0, -0.12] }).slab(cab, [0.15, y + 0.34, 0], [0.4, 0.1, 0.32], 0.06, tint(P, 0.08), o(0.03)).slab(cab, [0.55, y - 0.32, 0], [0.24, 0.1, 0.24], 0.05, P2, o(0.04, 'metal'));
  k.block(cab, [0.86, y + 0.06, 0], [0.09, 0.06, 0.27], '#0b0f12', 'glass', [0, 0, 0.25]).block(cab, [0.94, y + 0.07, 0], [0.015, 0.028, 0.24], s.glow, 'glow', [0, 0, 0.25]);
  for (const sd of SIDES) {
    k.block(cab, [0.35, y - 0.05, sd * 0.47], [0.24, 0.2, 0.02], acc, 'paint', [0, sd * 0.05, 0]).rod(cab, [-0.5, y - 0.1, sd * 0.26], [-0.86, y - 0.1, sd * 0.26], 0.15, 0.13, IRON).ball(cab, [-0.87, y - 0.1, sd * 0.26], [0.03, 0.09, 0.09], '#ff8a30', 'glow', 10).tube(cab, [[-0.4, y + 0.3, sd * 0.3], [-0.72, y + 0.45, sd * 0.34], [-0.66, y + 0.02, sd * 0.44]], 0.035, 0.035, RUBBER, 'rubber').rod(cab, [-0.45, y + 0.36, sd * 0.3], [-0.55, y + 0.8, sd * 0.32], 0.055, 0.06, '#5a5450', 'chrome');
    k.ball(cab, [0.72, y - 0.24, sd * 0.2], [0.04, 0.05, 0.05], '#ffe0a0', 'glow', 8);
  }
  rivets(k, cab, [-0.4, y + 0.24, 0.47], [0.5, y + 0.24, 0.47], 8, 0.022);
  k.rod(cab, [-0.35, y + 0.4, 0], [-0.4, y + 1.25, 0.02], 0.012, 0.005, STEEL, 'metal', 5);
  const gun = k.bone(cab, 0.02, y + 0.02, 0.72, true), rack = k.bone(cab, 0, y + 0.1, -0.72, true);
  k.rod(cab, [0, y + 0.02, -0.8], [0, y + 0.02, 0.8], 0.11, 0.11, IRON);
  k.slab(gun, [0.1, y + 0.02, 0.76], [0.4, 0.17, 0.16], 0.05, P, o(0.03)).slab(gun, [-0.05, y + 0.2, 0.78], [0.3, 0.05, 0.2], 0.03, acc, o(0.02)).rod(gun, [-0.15, y - 0.2, 0.8], [0.15, y - 0.2, 0.8], 0.14, 0.14, '#4a4a30', 'paint', 16);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU, e = barrel(k, gun, [0.48, y + 0.02 + Math.cos(a) * 0.07, 0.76 + Math.sin(a) * 0.07], 0.95, 0.036);
    if (i === 0) flashes.push(muzzle(k, gun, [e[0] + 0.12, y + 0.02, 0.76], 0.17));
  }
  k.ring(gun, [1.2, y + 0.02, 0.76], 0.12, 0.02, [1, 0, 0], STEEL);
  k.slab(rack, [0.05, y + 0.2, -0.78], [0.36, 0.25, 0.22], 0.04, P, o(0.02));
  for (let i = 0; i < 6; i++) k.rod(rack, [0.36, y + 0.09 + (i % 2) * 0.21, -0.92 + (i >> 1) * 0.14], [0.43, y + 0.09 + (i % 2) * 0.21, -0.92 + (i >> 1) * 0.14], 0.06, 0.06, '#141618', 'metal', 12).horn(rack, [0.4, y + 0.09 + (i % 2) * 0.21, -0.92 + (i >> 1) * 0.14], [0.52, y + 0.09 + (i % 2) * 0.21, -0.92 + (i >> 1) * 0.14], 0.045, '#c83a20', [0, 0, 0], 'paint', 2);
  flashes.push(muzzle(k, rack, [0.62, y + 0.2, -0.78], 0.15, '#ffb050'));
  return finish(k, (p, atk) => {
    const w = p * TAU, t = thrust(atk), u = windup(atk);
    legs.forEach((l, i) => {
      const q = w + i * Math.PI, sw = Math.sin(q), lift = Math.max(0, Math.cos(q));
      k.joint(l.a).rotation.z = sw * 0.34 + lift * 0.22;
      k.joint(l.b).rotation.z = lift * -0.35 - sw * 0.05;
      k.joint(l.c).rotation.z = lift * 0.4 - sw * 0.1;
      k.joint(l.f).rotation.z = -(sw * 0.19 + lift * 0.27) - lift * 0.2;
    });
    k.joint(hips).position.y = HY - 0.05 + Math.abs(Math.cos(w)) * 0.09;
    k.joint(hips).rotation.x = Math.sin(w) * 0.035;
    k.joint(cab).rotation.y = Math.sin(w) * 0.06;
    k.joint(cab).rotation.z = -Math.abs(Math.sin(w)) * 0.03 + t * 0.06;
    k.joint(gun).rotation.z = Math.sin(w * 2) * 0.03;
    k.joint(gun).position.x = 0.02 - t * 0.1;
    k.joint(rack).rotation.z = u * 0.2;
    flashOn(k, flashes, atk);
  });
}

export function rotor(s: Spec, lod: Lod): Built {
  const k = new Sculpt({ cell: cellFor(lod, 0.05), q: qFor(lod) });
  const v = s.rotor, P = blend(s.body, '#6a747c', 0.4), P2 = tint(P, -0.4), Y = 0.7, flashes: number[] = [], props: number[] = [];
  const body = k.bone(0, 0, Y, 0);
  const o = (kk: number, kd: Kind = 'paint'): { k: number; s: Kind } => ({ k: kk, s: kd });
  if (v === 'drone') {
    k.ell(body, [0, Y + 0.02, 0], [0.46, 0.17, 0.34], P, o(0.04)).slab(body, [-0.08, Y + 0.14, 0], [0.26, 0.05, 0.18], 0.03, P2, o(0.03, 'metal')).slab(body, [0.26, Y + 0.03, 0], [0.2, 0.09, 0.2], 0.05, P, o(0.05));
    k.ball(body, [0.4, Y - 0.12, 0], 0.13, IRON, 'metal', 14).ball(body, [0.5, Y - 0.13, 0], [0.05, 0.075, 0.075], s.glow, 'glow', 12).ring(body, [0.49, Y - 0.13, 0], 0.085, 0.016, [1, 0, 0], '#0f1114');
    for (const sd of SIDES) k.block(body, [0.44, Y + 0.07, sd * 0.12], [0.03, 0.02, 0.05], s.glow, 'glow', [0, sd * -0.3, 0]).horn(body, [-0.35, Y + 0.05, sd * 0.12], [-0.7, Y + 0.32, sd * 0.2], 0.05, P2, [0, 0, 0], 'metal', 3);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4, x = Math.cos(a) * 0.78, z = Math.sin(a) * 0.78, b = k.bone(body, x, Y + 0.13, z);
      k.limb(body, [x * 0.35, Y + 0.02, z * 0.35], [x, Y + 0.06, z], 0.06, 0.04, P2, o(0.03, 'metal')).rod(body, [x, Y - 0.02, z], [x, Y + 0.12, z], 0.08, 0.07, IRON).ring(body, [x, Y + 0.12, z], 0.37, 0.022, [0, 1, 0], P, 'paint').ball(body, [x, Y - 0.04, z], 0.03, i % 2 ? '#ff4030' : s.glow, 'glow', 6);
      for (let q = 0; q < 3; q++) k.plate(b, blade([x, Y + 0.15, z], (q / 3) * TAU, 0.34, 0.05), 0.012, '#1b1d20', 'metal');
      props.push(b);
    }
    k.slab(body, [0.16, Y - 0.2, 0], [0.2, 0.05, 0.05], 0.03, IRON, o(0.01, 'metal'));
    flashes.push(muzzle(k, body, add(barrel(k, body, [0.3, Y - 0.24, 0], 0.4, 0.026), 0.06), 0.09));
  } else {
    const rv = v === 'reaver';
    k.limb(body, [0.75, Y, 0], [-0.4, Y + 0.05, 0], 0.27, 0.32, P, o(0.08)).ell(body, [0.95, Y - 0.06, 0], [0.42, 0.21, 0.2], P, o(0.08)).limb(body, [-0.5, Y + 0.12, 0], [-1.9, Y + 0.24, 0], 0.2, 0.07, P, o(0.1)).slab(body, [-0.1, Y + 0.32, 0], [0.5, 0.13, 0.2], 0.08, P2, o(0.05, 'metal'));
    k.ball(body, [0.78, Y + 0.17, 0], [0.36, 0.2, 0.17], '#14202a', 'glass', 16).tube(body, [[1.1, Y + 0.13, 0], [0.8, Y + 0.375, 0], [0.42, Y + 0.32, 0]], 0.014, 0.014, P2, 'metal').ball(body, [1.24, Y - 0.17, 0], 0.09, IRON, 'metal', 10).ball(body, [1.32, Y - 0.17, 0], 0.045, s.glow, 'glow', 8);
    k.plate(body, [[-1.6, Y + 0.28, 0], [-1.95, Y + 0.95, 0], [-2.15, Y + 0.95, 0], [-2.02, Y + 0.18, 0]], 0.05, P, 'paint');
    for (const sd of SIDES) {
      k.plate(body, [[-1.7, Y + 0.24, sd * 0.05], [-1.85, Y + 0.26, sd * 0.5], [-2.05, Y + 0.26, sd * 0.5], [-1.98, Y + 0.24, sd * 0.05]], 0.03, P2, 'paint');
      const w = rv ? 1.7 : 0.95;
      if (rv) k.plate(body, [[0.35, Y + 0.02, sd * 0.24], [-0.7, Y - 0.02, sd * w], [-1.05, Y - 0.02, sd * w], [-0.65, Y + 0.04, sd * 0.24]], 0.07, P, 'paint').plate(body, [[0.65, Y - 0.05, sd * 0.2], [0.35, Y - 0.12, sd * 0.75], [0.2, Y - 0.12, sd * 0.72], [0.25, Y - 0.04, sd * 0.2]], 0.05, P2, 'paint');
      else k.plate(body, [[0.25, Y, sd * 0.26], [0.1, Y - 0.06, sd * w], [-0.2, Y - 0.06, sd * w], [-0.25, Y, sd * 0.26]], 0.07, P, 'paint');
      const pz = sd * (rv ? 0.85 : 0.72);
      k.rod(body, [0.18, Y - 0.17, pz], [-0.3, Y - 0.17, pz], 0.12, 0.12, '#3c4238', 'paint', 16);
      for (let i = 0; i < 7; i++) k.ball(body, [0.185, Y - 0.17 + (i ? Math.sin(i * 1.047) * 0.07 : 0), pz + (i ? Math.cos(i * 1.047) * 0.07 : 0)], [0.015, 0.025, 0.025], '#c83a20', 'paint', 6);
      k.rod(body, [-0.15, Y + 0.24, sd * 0.26], [-0.62, Y + 0.28, sd * 0.28], 0.13, 0.1, IRON).ball(body, [-0.63, Y + 0.28, sd * 0.28], [0.03, 0.075, 0.075], '#ff8a30', 'glow', 10);
      if (rv) k.horn(body, [1.1, Y - 0.15, sd * 0.14], [1.75, Y - 0.32, sd * 0.24], 0.07, STEEL, [0, 0.08, sd * 0.08], 'metal', 6).rod(body, [-0.7, Y - 0.02, sd * w], [-1.05, Y - 0.02, sd * w], 0.05, 0.05, s.glow, 'glow');
      else k.tube(body, [[0.45, Y - 0.24, sd * 0.2], [0.42, Y - 0.5, sd * 0.32], [0.75, Y - 0.52, sd * 0.33]], 0.022, 0.022, IRON).tube(body, [[0.75, Y - 0.52, sd * 0.33], [-0.7, Y - 0.52, sd * 0.33]], 0.024, 0.024, IRON).rod(body, [-0.3, Y - 0.22, sd * 0.2], [-0.32, Y - 0.52, sd * 0.33], 0.02, 0.02, IRON);
    }
    if (!rv) {
      k.rod(body, [-0.05, Y + 0.4, 0], [-0.05, Y + 0.6, 0], 0.06, 0.05, STEEL);
      const b = k.bone(body, -0.05, Y + 0.6, 0);
      k.rod(b, [-0.05, Y + 0.56, 0], [-0.05, Y + 0.65, 0], 0.12, 0.09, IRON);
      for (let q = 0; q < 4; q++) k.plate(b, blade([-0.05, Y + 0.61, 0], (q / 4) * TAU, 1.75, 0.09), 0.022, '#1b1d20', 'metal');
      props.push(b);
      const tr = k.bone(body, -2, Y + 0.72, 0.07);
      for (let q = 0; q < 4; q++) {
        const a = (q / 4) * TAU;
        k.plate(tr, [[-2 + Math.cos(a) * 0.03, Y + 0.72 + Math.sin(a) * 0.03, 0.09], [-2 + Math.cos(a - 0.12) * 0.36, Y + 0.72 + Math.sin(a - 0.12) * 0.36, 0.09], [-2 + Math.cos(a + 0.12) * 0.36, Y + 0.72 + Math.sin(a + 0.12) * 0.36, 0.09]], 0.015, '#1b1d20', 'metal');
      }
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU, e = barrel(k, body, [1, Y - 0.3 + Math.cos(a) * 0.035, Math.sin(a) * 0.035], 0.65, 0.02);
      if (!i) flashes.push(muzzle(k, body, [e[0] + 0.08, Y - 0.3, 0], 0.13));
    }
  }
  return finish(k, (p, atk) => {
    const w = p * TAU, t = thrust(atk);
    // Whole turns of their own a cycle, so the loop closes.
    props.forEach((b, i) => (k.joint(b).rotation.y = (i % 2 ? -1 : 1) * w * 3));
    k.joint(body).position.y = Y + Math.sin(w) * 0.07;
    k.joint(body).rotation.z = -0.1 - t * 0.1;
    k.joint(body).rotation.x = Math.sin(w) * 0.05;
    flashOn(k, flashes, atk);
  });
}
function blade(c: V3, a: number, r: number, w: number): V3[] {
  const f = (u: number, v: number): V3 => [c[0] + Math.cos(a) * u - Math.sin(a) * v, c[1] + v * 0.12, c[2] + Math.sin(a) * u + Math.cos(a) * v];
  return [f(0.03, -w * 0.5), f(r, -w * 0.4), f(r, w * 0.4), f(0.03, w * 0.6)];
}
