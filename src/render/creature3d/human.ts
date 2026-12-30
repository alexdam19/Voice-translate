import { ringAt, Skin, Tube, type Drape, type Ring, type Weights } from '../sculpt/loft';
import { arm, face } from './biped';
import { blend, finish, LEATHER, SIDES, STEEL, Sculpt, tint, type Built, type Kind, type Lod, type V3 } from './kit';
import { loopOf, poseHuman } from './motion';
import type { Spec } from './rigs';

/**
 * Our own people: a body in rings and strips, on a skeleton with a waist, a spine, a neck, collarbones, forearms that
 * turn, and every finger. One-piece trousers that part into two legs, sleeves set into a jacket, a coat whose skirts
 * follow the thighs, gloves or bare hands, boots with soles; and what each trade wears over it, cut from the same
 * shapes so it lies on the body. Measured from a grown person of 1.75 m, who stands 3.42 units tall.
 */
export const BODY = { hipY: 1.8, knY: 0.97, ankle: 0.17, pel: 1.86, spine: 2.12, chest: 2.4, neck: 2.92, sh: 2.755, el: 2.16, wr: 1.63, armZ: 0.385, hipZ: 0.18 };

/** The parts of the body, for shading one by another. */
const TRUNK = 1, ARM = [2, 4], LEG = 8, HEAD = 16;
const D = Math.PI / 180;

export function human(s: Spec, lod: Lod): Built {
  const kit = s.kit!, far = lod === 0, q = [0.42, 0.72, 1][lod];
  const k = new Sculpt({ cell: lod === 2 ? 0.045 : lod === 1 ? 0.058 : 0.1, q: [0.5, 0.8, 1.2][lod], plain: true });
  const B = BODY;
  /* ---- the skeleton ---- */
  const pel = k.bone(0, 0, B.pel, 0), spine = k.bone(pel, -0.02, B.spine, 0), chest = k.bone(spine, -0.02, B.chest, 0), neck = k.bone(chest, -0.03, B.neck, 0), hd = k.bone(neck, 0, 3.05, 0, true);
  k.detail(hd, lod === 2 ? 0.26 : lod === 1 ? 0.42 : 0.6);
  const jaw = k.bone(hd, 0.05, 3.1, 0);
  const arms = SIDES.map((sd) => {
    const cl = k.bone(chest, 0.02, 2.84, sd * 0.06), sh = k.bone(cl, 0, B.sh, sd * B.armZ), el = k.bone(sh, 0, B.el, sd * B.armZ), tw = k.bone(el, 0, 1.9, sd * B.armZ), ha = k.bone(tw, 0, B.wr, sd * B.armZ);
    // The thumb, then four fingers: three joints each.
    const fing = FINGERS.map((f) => {
      const at = (t: number): V3 => [f.a[0] + (f.b[0] - f.a[0]) * t, f.a[1] + (f.b[1] - f.a[1]) * t, sd * (B.armZ - f.a[2] - (f.b[2] - f.a[2]) * t)];
      const a = k.bone(ha, ...at(0)), b = k.bone(a, ...at(0.45)), c = k.bone(b, ...at(0.75));
      return [a, b, c];
    });
    return { cl, sh, el, tw, ha, fing };
  });
  const legs = SIDES.map((sd) => {
    const hip = k.bone(pel, 0, B.hipY, sd * B.hipZ), kn = k.bone(hip, 0.01, B.knY, sd * 0.158), ft = k.bone(kn, -0.02, B.ankle, sd * 0.15), toe = k.bone(ft, 0.2, 0.05, sd * 0.155);
    return { hip, kn, ft, toe };
  });

  /* ---- what they wear ---- */
  const c = s.body, coat = kit === 'medic' || kit === 'scientist' ? '#d8d8d0' : kit === 'officer' ? c : null;
  const shirt = kit === 'cook' ? '#e4e0d8' : coat && kit !== 'officer' ? c : c, trou = kit === 'cook' ? '#3a3c42' : kit === 'medic' || kit === 'scientist' ? '#3c444e' : kit === 'officer' ? tint(c, -0.15) : tint(c, -0.06);
  const boots = '#231e1a', bare = kit === 'medic' || kit === 'scientist' || kit === 'cook' || kit === 'officer' || kit === 'crew', glove = bare ? s.skin : kit === 'soldier' ? '#26282a' : '#33302c';
  const top = new Skin(q), low = new Skin(q), flesh = new Skin(q), gear = new Skin(q);
  const crease = far ? 0 : 1;

  /* Trousers: round the hips as one, then parted at the crotch. */
  const hips = new Tube([
    { c: [-0.012, 2.17, 0], f: 0.242, b: 0.217, s: 0.32, p: 2.2, w: [[spine, 0.7], [pel, 0.3]] },
    { c: [-0.012, 2.04, 0], f: 0.242, b: 0.236, s: 0.342, p: 2.2, w: [[pel, 1]] },
    { c: [-0.018, 1.9, 0], f: 0.226, b: 0.254, s: 0.35, p: 2.25, w: [[pel, 1]] },
    { c: [-0.02, 1.75, 0], f: 0.205, b: 0.25, s: 0.35, p: 2.3, w: [[pel, 1]] },
  ]);
  const legT = SIDES.map((sd, i) => {
    const l = legs[i], Q = (x: number, y: number, z: number, f: number, b: number, o: number, n: number, w: Ring['w']): Ring => ({ c: [x, y, sd * z], f, b, s: sd > 0 ? o : n, t: sd > 0 ? n : o, p: 2.05, w });
    return new Tube([
      Q(-0.005, 1.6, 0.178, 0.182, 0.185, 0.168, 0.16, [[l.hip, 0.85], [pel, 0.15]]),
      Q(0.004, 1.42, 0.176, 0.168, 0.162, 0.152, 0.142, [[l.hip, 1]]),
      Q(0.012, 1.22, 0.168, 0.146, 0.136, 0.134, 0.126, [[l.hip, 1]]),
      Q(0.012, 1.08, 0.161, 0.126, 0.116, 0.117, 0.112, [[l.hip, 0.88], [l.kn, 0.12]]),
      Q(0.016, 0.97, 0.158, 0.117, 0.108, 0.109, 0.105, [[l.hip, 0.5], [l.kn, 0.5]]),
      Q(0.004, 0.86, 0.156, 0.107, 0.112, 0.106, 0.103, [[l.kn, 0.88], [l.hip, 0.12]]),
      Q(-0.012, 0.7, 0.154, 0.094, 0.12, 0.107, 0.1, [[l.kn, 1]]),
      Q(-0.016, 0.53, 0.152, 0.092, 0.108, 0.1, 0.095, [[l.kn, 1]]),
      Q(-0.018, 0.43, 0.151, 0.103, 0.114, 0.108, 0.103, [[l.kn, 1]]),
      Q(-0.018, 0.385, 0.15, 0.084, 0.092, 0.086, 0.083, [[l.kn, 1]]),
    ]);
  });
  trousers(low, hips, legT, legs, pel, trou, crease);

  /* The trunk: a jacket (or the shirt under a coat). */
  const cw = (w: Weights, p: readonly number[]): Weights => {
    // Toward the shoulders the collarbones take a share.
    const z = Math.abs(p[2]), a = Math.min(0.6, Math.max(0, (z - 0.17) / 0.2)) * Math.min(1, Math.max(0, (p[1] - 2.5) / 0.22));
    if (a < 0.02) return w;
    const m: Weights = new Map([...w].map(([b, v]) => [b, v * (1 - a)]));
    m.set(arms[p[2] < 0 ? 0 : 1].cl, a);
    return m;
  };
  const trunk = new Tube([
    { c: [-0.012, 1.93, 0], f: 0.238, b: 0.264, s: 0.356, p: 2.2, w: [[pel, 1]] },
    { c: [-0.012, 2.06, 0], f: 0.238, b: 0.226, s: 0.328, p: 2.2, w: [[pel, 0.85], [spine, 0.15]] },
    { c: [-0.012, 2.18, 0], f: 0.232, b: 0.208, s: 0.308, p: 2.2, w: [[pel, 0.35], [spine, 0.65]] },
    { c: [-0.01, 2.32, 0], f: 0.246, b: 0.21, s: 0.318, p: 2.25, w: [[spine, 0.75], [chest, 0.25]] },
    { c: [-0.008, 2.47, 0], f: 0.266, b: 0.222, s: 0.342, p: 2.3, w: [[chest, 0.92], [spine, 0.08]] },
    { c: [-0.014, 2.6, 0], f: 0.272, b: 0.236, s: 0.36, p: 2.35, w: [[chest, 1]] },
    { c: [-0.024, 2.71, 0], f: 0.25, b: 0.24, s: 0.352, p: 2.3, w: [[chest, 1]] },
    { c: [-0.034, 2.795, 0], f: 0.205, b: 0.222, s: 0.305, p: 2.2, w: [[chest, 1]] },
    { c: [-0.042, 2.858, 0], f: 0.155, b: 0.18, s: 0.222, p: 2.1, w: [[chest, 0.9], [neck, 0.1]] },
    { c: [-0.042, 2.905, 0], f: 0.122, b: 0.142, s: 0.152, p: 2, w: [[chest, 0.65], [neck, 0.35]] },
    { c: [-0.038, 2.945, 0], f: 0.105, b: 0.12, s: 0.122, p: 2, w: [[chest, 0.4], [neck, 0.6]] },
  ]);
  const tY = (y: number): number => trunk.uAt(y);
  /** The chest's own shape: breast and shoulder blades, and the folds that gather at the waist. */
  const cloth = (y: number, th: number): number => {
    const f = Math.cos(th), a = Math.abs(Math.sin(th));
    const chestUp = Math.exp(-(((y - 2.62) / 0.11) ** 2)) * Math.max(0, f) * Math.exp(-(((a - 0.5) / 0.3) ** 2)) * 0.02;
    const blade = Math.exp(-(((y - 2.62) / 0.14) ** 2)) * Math.max(0, -f) * Math.exp(-(((a - 0.55) / 0.28) ** 2)) * 0.018;
    const spineLine = -Math.exp(-(((y - 2.45) / 0.22) ** 2)) * Math.max(0, -f) * Math.exp(-((a / 0.16) ** 2)) * 0.014;
    const folds = crease * Math.exp(-(((y - 2.2) / 0.09) ** 2)) * Math.sin(y * 62 + Math.sin(th * 2) * 2.2) * 0.0055 * (0.4 + a);
    const pull = crease * Math.exp(-(((y - 2.74) / 0.07) ** 2)) * Math.sin(y * 70 + a * 5) * 0.003 * Math.max(0, f);
    return chestUp + blade + spineLine + folds + pull;
  };
  /** The same folds, for something lying between two heights (or two places) on it. */
  const over = (u0: number, u1: number) => (v: number, th: number): number => cloth(trunk.ring(u0 + (u1 - u0) * v)[1], th);
  top.drape(trunk, { u0: tY(2.09), u1: tY(2.94), col: shirt, seg: 40, rings: 28, fold: over(tY(2.09), tY(2.94)), w: cw, tag: TRUNK, hemA: true, hemB: true });

  /* Sleeves, set in at the shoulder. */
  const rolled = kit === 'crew';
  const sleeve = SIDES.map((sd, i) => {
    const a = arms[i], Z = B.armZ, R = (x: number, y: number, z: number, dy: number, dz: number, f: number, b: number, o: number, n: number, w: Ring['w']): Ring => {
      // The side axis turns from "up" at the shoulder to "out" down the arm.
      const l = Math.hypot(dy, dz) || 1, ay = (sd * dz) / l, az = -dy / l;
      return { c: [x, y, sd * z], z: [0, ay, az], f, b, s: sd > 0 ? o : n, t: sd > 0 ? n : o, p: 2.05, w };
    };
    return new Tube([
      R(-0.012, 2.742, 0.18, -0.12, 1, 0.128, 0.142, 0.092, 0.13, [[chest, 0.65], [a.cl, 0.35]]),
      R(-0.01, 2.738, 0.275, -0.3, 1, 0.13, 0.142, 0.106, 0.13, [[a.cl, 0.62], [chest, 0.16], [a.sh, 0.22]]),
      R(-0.006, 2.708, 0.352, -0.85, 1, 0.128, 0.136, 0.114, 0.122, [[a.sh, 0.72], [a.cl, 0.28]]),
      R(-0.004, 2.64, Z, -1, 0.35, 0.12, 0.125, 0.104, 0.104, [[a.sh, 0.95], [a.cl, 0.05]]),
      R(-0.002, 2.53, Z + 0.002, -1, 0, 0.112, 0.112, 0.094, 0.092, [[a.sh, 1]]),
      R(0, 2.38, Z, -1, 0, 0.104, 0.1, 0.088, 0.086, [[a.sh, 1]]),
      R(-0.004, 2.26, Z, -1, 0, 0.094, 0.095, 0.085, 0.083, [[a.sh, 0.88], [a.el, 0.12]]),
      R(-0.008, 2.16, Z, -1, 0, 0.088, 0.096, 0.086, 0.084, [[a.sh, 0.5], [a.el, 0.5]]),
      R(0, 2.06, Z, -1, 0, 0.092, 0.086, 0.088, 0.084, [[a.el, 0.88], [a.sh, 0.12]]),
      R(0.002, 1.95, Z, -1, 0, 0.088, 0.078, 0.084, 0.078, [[a.el, 0.75], [a.tw, 0.25]]),
      R(0, 1.82, Z, -1, 0, 0.076, 0.07, 0.072, 0.067, [[a.tw, 0.9], [a.el, 0.1]]),
      R(0, 1.7, Z, -1, 0, 0.068, 0.064, 0.063, 0.06, [[a.tw, 0.85], [a.ha, 0.15]]),
      R(0, 1.655, Z, -1, 0, 0.066, 0.062, 0.06, 0.057, [[a.tw, 0.6], [a.ha, 0.4]]),
    ]);
  });
  const arm2 = coat ?? shirt;
  sleeve.forEach((t, i) => {
    const end = rolled ? t.uAt(2.06) : t.last, a = arms[i];
    const fold = (v: number, th: number): number => {
      const u = v * end, near = Math.exp(-(((u - 7) / 0.8) ** 2)), up = Math.exp(-(((u - 3.3) / 0.8) ** 2));
      return crease * (near * Math.sin(u * 7.5 + Math.cos(th) * 1.6) * 0.0068 * (0.65 + 0.35 * Math.cos(th)) + up * Math.sin(u * 6 + th) * 0.0035);
    };
    top.drape(t, { u1: end, col: arm2, seg: 26, rings: rolled ? 26 : 34, fold, tag: ARM[i] | TRUNK, off: coat ? 0.012 : 0, hemB: !rolled });
    if (rolled) gear.drape(t, { u0: t.uAt(2.115), u1: t.uAt(2.03), off: 0.013, col: tint(arm2, 0.06), seg: 24, rings: 3, hemA: true, hemB: true, tag: ARM[i] | TRUNK });
    else if (kit !== 'cook' && !far) gear.drape(t, { u0: t.uAt(1.725), u1: t.last, off: coat ? 0.018 : 0.007, col: tint(arm2, -0.12), seg: 24, rings: 3, hemA: true, hemB: true, tag: ARM[i] | TRUNK });
    // The forearm and hand themselves.
    const sd = SIDES[i];
    if (rolled) flesh.drape(new Tube([
      { c: [0, 2.14, sd * B.armZ], f: 0.074, b: 0.076, s: 0.072, w: [[a.sh, 0.4], [a.el, 0.6]] },
      { c: [0.004, 2.0, sd * B.armZ], f: 0.079, b: 0.068, s: 0.074, w: [[a.el, 0.85], [a.tw, 0.15]] },
      { c: [0.002, 1.88, sd * B.armZ], f: 0.066, b: 0.06, s: 0.06, w: [[a.tw, 0.6], [a.el, 0.4]] },
      { c: [0, 1.74, sd * B.armZ], f: 0.052, b: 0.05, s: 0.042, w: [[a.tw, 0.95], [a.ha, 0.05]] },
      { c: [0, 1.655, sd * B.armZ], f: 0.049, b: 0.047, s: 0.036, w: [[a.tw, 0.55], [a.ha, 0.45]] },
      { c: [0, 1.61, sd * B.armZ], f: 0.05, b: 0.048, s: 0.035, w: [[a.ha, 1]] },
    ]), { col: s.skin, kind: 'face', seg: 20, rings: 16, tag: ARM[i] });
    hand(flesh, a, sd, glove, bare ? 'face' : 'leather', ARM[i], !bare);
  });

  /* The neck, and a collar standing round it. */
  flesh.drape(new Tube([
    { c: [-0.042, 2.82, 0], f: 0.1, b: 0.125, s: 0.125, w: [[chest, 0.8], [neck, 0.2]] },
    { c: [-0.036, 2.92, 0], f: 0.086, b: 0.1, s: 0.095, w: [[neck, 0.7], [chest, 0.3]] },
    { c: [-0.02, 3.0, 0], f: 0.082, b: 0.098, s: 0.088, w: [[neck, 0.7], [hd, 0.3]] },
    { c: [-0.004, 3.07, 0], f: 0.084, b: 0.1, s: 0.09, w: [[hd, 0.85], [neck, 0.15]] },
    { c: [0.002, 3.16, 0], f: 0.07, b: 0.09, s: 0.085, w: [[hd, 1]] },
  ]), { col: s.skin, kind: 'face', seg: 22, rings: 12, tag: HEAD, fold: (v, th) => 0.006 * Math.exp(-(((Math.abs(Math.sin(th)) - 0.72) / 0.16) ** 2)) * Math.max(0, Math.cos(th)) * (1 - v) });
  const collar = new Tube([
    { c: [-0.042, 2.9, 0], f: 0.142, b: 0.158, s: 0.172, w: [[chest, 0.75], [neck, 0.25]] },
    { c: [-0.044, 2.955, 0], f: 0.118, b: 0.138, s: 0.136, w: [[chest, 0.4], [neck, 0.6]] },
    { c: [-0.046, 3.005, 0], f: 0.12, b: 0.136, s: 0.134, w: [[chest, 0.25], [neck, 0.75]] },
  ]);
  gear.drape(collar, { a0: (v) => (10 + v * 22) * D, a1: (v) => (350 - v * 22) * D, col: tint(shirt, -0.1), seg: 26, rings: 5, thick: 0.016, tag: TRUNK });

  /* Boots. */
  SIDES.forEach((sd, i) => {
    const l = legs[i], F = (al: number, x: number, y: number, f: number, b: number, sr: number, p: number, w: Ring['w']): Ring => ({ c: [x, y, sd * 0.152], x: [Math.cos(al * D), Math.sin(al * D), 0], f, b, s: sr, p, w });
    const boot = new Tube([
      F(0, -0.02, 0.47, 0.082, 0.092, 0.084, 2, [[l.kn, 1]]),
      F(0, -0.02, 0.36, 0.084, 0.092, 0.084, 2, [[l.kn, 1]]),
      F(4, -0.02, 0.25, 0.08, 0.09, 0.077, 2, [[l.kn, 0.8], [l.ft, 0.2]]),
      F(16, -0.015, 0.175, 0.084, 0.102, 0.076, 2.1, [[l.ft, 0.65], [l.kn, 0.35]]),
      F(40, 0.01, 0.12, 0.09, 0.135, 0.079, 2.3, [[l.ft, 1]]),
      F(64, 0.085, 0.095, 0.075, 0.1, 0.08, 2.4, [[l.ft, 1]]),
      F(82, 0.175, 0.075, 0.058, 0.07, 0.088, 2.6, [[l.ft, 0.7], [l.toe, 0.3]]),
      F(90, 0.265, 0.066, 0.048, 0.056, 0.087, 2.6, [[l.toe, 0.9], [l.ft, 0.1]]),
      F(90, 0.33, 0.06, 0.036, 0.046, 0.068, 2.4, [[l.toe, 1]]),
    ]);
    low.drape(boot, { col: boots, kind: 'leather', seg: 22, rings: 22, tag: LEG, capB: true, dye: (v) => (v < 0.06 ? tint(boots, 0.08) : null) });
    for (let j = low.pos.length / 3 - 1; j >= 0 && low.col[j] !== trou; j--) if (low.pos[j * 3 + 1] < 0.02) low.pos[j * 3 + 1] = 0.02;
    const heel: Ring['w'] = [[l.ft, 1]];
    gear.drape(new Tube([
      { c: [0.105, 0.042, sd * 0.155], f: 0.252, b: 0.248, s: 0.092, p: 2.7, w: heel },
      { c: [0.105, 0.0, sd * 0.155], f: 0.25, b: 0.246, s: 0.09, p: 2.7, w: heel },
    ]), { col: '#100f0e', kind: 'rubber', seg: 22, rings: 1, capA: true, capB: false, tag: LEG, w: (_w, p) => (p[0] > 0.2 ? new Map([[l.toe, 1]]) : p[0] > 0.12 ? new Map([[l.toe, 0.4], [l.ft, 0.6]]) : new Map([[l.ft, 1]])) });
    if (!far) for (let j = 0; j < 4; j++) k.tube(l.ft, [[0.062 + j * 0.03, 0.168 - j * 0.016, sd * 0.152 - 0.035], [0.078 + j * 0.03, 0.178 - j * 0.017, sd * 0.152], [0.062 + j * 0.03, 0.168 - j * 0.016, sd * 0.152 + 0.035]], 0.006, 0.006, '#4a4036', 'cloth', 4);
  });

  /* ---- the head ---- */
  face(k, s, { h: hd, j: jaw, x: 0.03, y: 3.045, z: 0 }, s.skin, true);

  if (s.cut !== 'bald' && s.head === 'human') hair(k, gear, hd, s.cut ?? 'short', s.hair ?? '#2a1c14');

  /* ---- each trade's own ---- */
  const on = (y: number, deg: number, off = 0): { p: V3; r: V3 } => ({ p: trunk.at(tY(y), deg * D, off), r: [0, -Math.atan2(Math.sin(deg * D), Math.cos(deg * D) * 1.1), 0] });
  const held = (y: number): number => (y > 2.36 ? chest : y > 2.16 ? spine : pel);
  const patch = (y0: number, y1: number, d0: number, d1: number, o: Partial<Drape> & { col: string }): void => void gear.drape(trunk, { u0: tY(y0), u1: tY(y1), a0: d0 * D, a1: d1 * D, seg: Math.max(3, Math.round(Math.abs(d1 - d0) / 9)), rings: Math.max(2, Math.round((y1 - y0) / 0.05)), off: 0.012, w: cw, tag: TRUNK, fold: over(tY(y0), tY(y1)), ...o });
  const both = (f: (sd: number) => void): void => SIDES.forEach(f);
  const pocket = (y0: number, y1: number, d0: number, d1: number, col: string, off = 0.014): void => both((sd) => {
    const [a, b] = sd > 0 ? [d0, d1] : [-d1, -d0];
    patch(y0, y1, a, b, { col, off });
    patch(y1 - 0.045, y1 + 0.006, a - 1, b + 1, { col: tint(col, -0.08), off: off + 0.007 });
  });
  const belt = (y: number, col = '#2a2018'): void => {
    gear.drape(trunk, { u0: tY(y - 0.03), u1: tY(y + 0.03), off: coat ? 0.034 : 0.014, col, kind: 'leather', seg: 34, rings: 2, hemA: true, hemB: true, tag: TRUNK });
    const b = on(y, 0, coat ? 0.04 : 0.02);
    k.block(pel, b.p, [0.012, 0.034, 0.042], '#b8a060', 'chrome');
  };
  const skirt = (y1: number, col: string, gap: [number, number], flare: number): void => {
    // A coat's skirts: hung from the waist, carried by whichever thigh is under them.
    const t = new Tube([
      { c: [-0.012, 2.2, 0], f: 0.262, b: 0.238, s: 0.346, p: 2.2, w: [[pel, 0.4], [spine, 0.6]] },
      { c: [-0.012, 2.04, 0], f: 0.268, b: 0.262, s: 0.366, p: 2.2, w: [[pel, 1]] },
      { c: [-0.012, 1.86, 0], f: 0.27, b: 0.29, s: 0.386, p: 2.2, w: [[pel, 1]] },
      { c: [-0.012, 1.62, 0], f: 0.272 + flare * 0.3, b: 0.292 + flare * 0.3, s: 0.392 + flare * 0.3, p: 2.2, w: [[pel, 1]] },
      { c: [-0.012, y1, 0], f: 0.27 + flare, b: 0.29 + flare, s: 0.39 + flare, p: 2.2, w: [[pel, 1]] },
    ]);
    gear.drape(t, { a0: (v) => (gap[0] + v * (gap[1] - gap[0])) * D, a1: (v) => (360 - gap[0] - v * (gap[1] - gap[0])) * D, col, seg: 44, rings: 16, thick: 0.012, tag: TRUNK | LEG,
      fold: (v, th) => crease * v * v * Math.sin(th * 9 + 1) * 0.016,
      w: (w, p, v, th) => {
        const a = Math.max(0, (v - 0.22) / 0.78), side = 0.5 + 0.5 * Math.tanh(p[2] * 9), m = Math.min(0.72, a * 0.95) * (0.62 + 0.38 * Math.abs(Math.cos(th)));
        const o: Weights = new Map([...w].map(([b, x]) => [b, x * (1 - m)]));
        o.set(legs[1].hip, m * side);
        o.set(legs[0].hip, m * (1 - side));
        return o;
      } });
  };
  const lapels = (col: string, y0: number, open: number): void => both((sd) => {
    const e = (v: number): number => 3 + open * v, a = (v: number): number => (sd > 0 ? e(v) : -e(v) - 5 - 24 * Math.sin(Math.min(1, v * 1.25) * Math.PI * 0.62)), b = (v: number): number => (sd > 0 ? e(v) + 5 + 24 * Math.sin(Math.min(1, v * 1.25) * Math.PI * 0.62) : -e(v));
    gear.drape(trunk, { u0: tY(y0), u1: tY(2.9), a0: (v) => a(v) * D, a1: (v) => b(v) * D, off: 0.034, col, seg: 4, rings: 9, thick: 0.01, w: cw, tag: TRUNK, fold: over(tY(y0), tY(2.9)) });
  });

  if (coat) {
    const open = kit === 'officer' ? 13 : 26, y0 = kit === 'officer' ? 2.5 : 2.34, col = coat;
    const e = (v: number): number => {
      const y = 2.12 + v * 0.81;
      return 2 + open * Math.max(0, (y - y0) / (2.93 - y0));
    };
    gear.drape(trunk, { u0: tY(2.12), u1: tY(2.925), a0: (v) => e(v) * D, a1: (v) => (360 - e(v)) * D, off: 0.024, col, seg: 40, rings: 24, thick: 0.014, w: cw, tag: TRUNK, fold: over(tY(2.12), tY(2.925)) });
    skirt(kit === 'officer' ? 1.02 : 1.16, col, kit === 'officer' ? [1, 9] : [2, 12], kit === 'officer' ? 0.05 : 0.035);
    lapels(tint(col, kit === 'officer' ? 0.05 : -0.05), y0, open);
    gear.drape(collar, { a0: (v) => (30 + v * 14) * D, a1: (v) => (330 - v * 14) * D, off: 0.02, col: tint(col, -0.04), seg: 26, rings: 4, thick: 0.014, tag: TRUNK });
    if (kit === 'officer') {
      // Double-breasted, belted, gold at the shoulders.
      belt(2.16, '#1c1712');
      patch(2.62, 2.9, -4, 4, { col: '#d4d0c4', off: 0.006 });
      patch(2.56, 2.9, -2.4, 2.4, { col: '#1a1c20', off: 0.016 });
      both((sd) => {
        for (let i = 0; i < 4; i++) k.ball(held(2.24 + i * 0.1), on(2.24 + i * 0.1, sd * 17, 0.032).p, 0.016, '#d9a520', 'gold', 8);
        k.slab(arms[sd < 0 ? 0 : 1].cl, [-0.03, 2.868, sd * 0.262], [0.052, 0.012, 0.098], 0.01, '#d9a520', { k: 0.004, s: 'gold', r: [sd * 0.42, 0, 0] });
      });
      for (let i = 0; i < 6; i++) k.block(chest, on(2.63 + (i > 2 ? 0.045 : 0), -(30 + (i % 3) * 8), 0.034).p, [0.007, 0.018, 0.018], ['#c03030', '#3060c0', '#d9a520', '#30a050', '#c0c0c0', '#8030a0'][i], 'cloth', on(2.63, -38).r);
    } else {
      both((sd) => {
        const [a, b] = sd > 0 ? [24, 50] : [-50, -24];
        patch(2.13, 2.27, a, b, { col: tint(col, -0.05), off: 0.034 });
      });
      patch(2.52, 2.64, -50, -26, { col: tint(col, -0.05), off: 0.034 });
      if (kit === 'medic') {
        const m = on(2.6, -38, 0.05), t = (y: number, d: number, o = 0.052): V3 => on(y, d, o).p;
        k.block(chest, m.p, [0.006, 0.042, 0.014], '#d02828', 'paint', m.r).block(chest, m.p, [0.006, 0.014, 0.042], '#d02828', 'paint', m.r);
        k.tube(chest, [[-0.13, 2.93, -0.12], t(2.86, -58), t(2.7, -25), t(2.52, -8), t(2.44, 4), t(2.52, 13), t(2.7, 27), t(2.86, 58), [-0.13, 2.93, 0.12]], 0.011, 0.011, '#1c1e22', 'rubber', 7).rod(chest, t(2.42, 4, 0.05), t(2.42, 4, 0.072), 0.026, 0.026, STEEL, 'chrome', 12);
      } else for (let i = 0; i < 3; i++) {
        const a = on(2.6, -32 - i * 5, 0.045).p;
        k.rod(chest, a, [a[0], a[1] + 0.09, a[2]], 0.007, 0.007, ['#3060c0', '#c03030', '#202020'][i], 'paint', 6);
      }
    }
  } else if (kit === 'cook') {
    // Whites, double-breasted, under an apron to the knee.
    both((sd) => {
      for (let i = 0; i < 3; i++) k.ball(chest, on(2.66 + i * 0.07, sd * 13, 0.006).p, 0.012, '#8a8680', 'smooth', 7);
    });
    patch(2.1, 2.62, -58, 58, { col: '#cfcabc', off: 0.016, a0: (v) => (-64 + v * 40) * D, a1: (v) => (64 - v * 40) * D, seg: 14 });
    skirt(1.12, '#cfcabc', [0, 0], 0.01);
    both((sd) => void k.tube(chest, [on(2.61, sd * 24, 0.02).p, on(2.78, sd * 50, 0.02).p, [-0.06, 2.93, sd * 0.13], [-0.18, 2.92, 0]], 0.009, 0.009, '#b8b2a2', 'cloth', 5));
    belt(2.15, '#b8b2a2');
  } else if (kit === 'soldier') {
    const v = blend(c, '#2e3426', 0.6), pc = blend(c, '#4a4a34', 0.5);
    belt(2.12, '#2a2a22');
    // A plate carrier: front and back plates in cloth, a cummerbund, straps over the shoulders.
    patch(2.3, 2.74, -46, 46, { col: v, off: 0.045, thick: 0.045, seg: 12 });
    patch(2.3, 2.76, 134, 226, { col: v, off: 0.045, thick: 0.045, seg: 12 });
    patch(2.3, 2.48, 44, 136, { col: tint(v, -0.12), off: 0.024, thick: 0.02, seg: 8 });
    patch(2.3, 2.48, -136, -44, { col: tint(v, -0.12), off: 0.024, thick: 0.02, seg: 8 });
    both((sd) => {
      k.tube(chest, [on(2.72, sd * 34, 0.035).p, on(2.81, sd * 52, 0.03).p, [-0.03, 2.885, sd * 0.2], on(2.81, sd * 128, 0.03).p, on(2.73, sd * 146, 0.035).p], 0.026, 0.026, v, 'cloth', 8);
      gear.drape(sleeve[sd < 0 ? 0 : 1], { u0: 6.3, u1: 7.9, a0: 115 * D, a1: 245 * D, off: 0.016, thick: 0.016, col: '#1c1e20', kind: 'rubber', seg: 8, rings: 5, tag: ARM[sd < 0 ? 0 : 1] });
      gear.drape(legT[sd < 0 ? 0 : 1], { u0: 3.3, u1: 4.8, a0: -62 * D, a1: 62 * D, off: 0.018, thick: 0.018, col: '#1c1e20', kind: 'rubber', seg: 8, rings: 6, tag: LEG });
      gear.drape(legT[sd < 0 ? 0 : 1], { u0: 0.7, u1: 1.5, a0: (sd > 0 ? 62 : 242) * D, a1: (sd > 0 ? 118 : 298) * D, off: 0.05, thick: 0.05, col: pc, seg: 5, rings: 4, tag: LEG });
    });
    for (let i = 0; i < 4; i++) patch(2.33, 2.49, -39 + i * 20, -21 + i * 20, { col: pc, off: 0.088, thick: 0.044, seg: 3 });
    patch(2.36, 2.72, 146, 214, { col: pc, off: 0.13, thick: 0.09, seg: 8 });
    const r = on(2.68, -34, 0.07);
    k.block(chest, r.p, [0.022, 0.05, 0.03], '#17191c', 'metal', r.r).rod(chest, [r.p[0], r.p[1] + 0.04, r.p[2]], [r.p[0] - 0.02, r.p[1] + 0.26, r.p[2] - 0.02], 0.006, 0.004, '#17191c', 'metal', 5);
  } else {
    // Coveralls: a zip, chest pockets, tools on the belt; the engineers in vests with bright bands.
    belt(2.13);
    patch(2.18, 2.9, -1.1, 1.1, { col: '#8a8f94', kind: 'metal', off: 0.007, thick: 0.007, seg: 1, rings: 14 });
    if (kit === 'engineer') {
      const vest = '#c8581a', bright = '#dfe8a0', e = (v: number): number => 5 + Math.max(0, v - 0.55) * 34;
      gear.drape(trunk, { u0: tY(2.16), u1: tY(2.88), a0: (v) => e(v) * D, a1: (v) => (360 - e(v)) * D, off: 0.024, thick: 0.02, col: vest, seg: 40, rings: 22, w: cw, tag: TRUNK, fold: over(tY(2.16), tY(2.88)) });
      for (const y of [2.25, 2.42]) {
        const v = (y - 2.16) / 0.72;
        gear.drape(trunk, { u0: tY(y), u1: tY(y + 0.05), a0: e(v) * D, a1: (360 - e(v)) * D, off: 0.029, thick: 0.01, col: bright, kind: 'smooth', seg: 40, rings: 2, w: cw, tag: TRUNK, fold: over(tY(y), tY(y + 0.05)) });
      }
      both((sd) => {
        for (const [a, b] of sd > 0 ? [[36, 44], [136, 144]] : [[-44, -36], [-144, -136]]) gear.drape(trunk, { u0: tY(2.47), u1: tY(2.86), a0: a * D, a1: b * D, off: 0.029, thick: 0.01, col: bright, kind: 'smooth', seg: 2, rings: 12, w: cw, tag: TRUNK, fold: over(tY(2.47), tY(2.86)) });
      });
    } else {
      pocket(2.5, 2.64, 22, 48, tint(c, -0.05));
      patch(2.655, 2.685, 26, 46, { col: '#d8d0b8', off: 0.012, kind: 'smooth' });
    }
    // Side pockets on the thighs, the radio, the pouch and the spanner.
    SIDES.forEach((sd, i) => gear.drape(legT[i], { u0: 0.95, u1: 2.0, a0: (sd > 0 ? 55 : 235) * D, a1: (sd > 0 ? 125 : 305) * D, off: 0.016, thick: 0.016, col: tint(trou, -0.05), seg: 6, rings: 5, tag: LEG }));
    const p1 = on(2.1, -72, 0.045), p2 = on(2.1, 74, 0.04);
    k.block(pel, p1.p, [0.075, 0.075, 0.035], LEATHER, 'leather').rod(pel, [p1.p[0] + 0.03, 2.16, p1.p[2]], [p1.p[0] + 0.03, 2.27, p1.p[2]], 0.014, 0.018, '#c03020', 'paint', 8).rod(pel, [p1.p[0] - 0.03, 2.16, p1.p[2]], [p1.p[0] - 0.03, 2.25, p1.p[2]], 0.012, 0.012, STEEL, 'chrome', 6);
    k.block(pel, p2.p, [0.045, 0.065, 0.028], '#1c1e22', 'rubber').rod(pel, [p2.p[0] - 0.02, 2.16, p2.p[2]], [p2.p[0] - 0.02, 2.3, p2.p[2]], 0.007, 0.005, '#1c1e22', 'rubber', 5);
  }
  // A band of rank on the left arm.
  if (kit !== 'cook') gear.drape(sleeve[0], { u0: 3.9, u1: 4.2, off: coat ? 0.02 : 0.008, col: s.accent, seg: 22, rings: 1, hemA: true, hemB: true, tag: ARM[0] | TRUNK });

  for (const m of [low, top, flesh, gear]) k.skin(m);
  /* What shades what. */
  k.stand(TRUNK, [-0.01, 2.52, 0], [0.22, 0.32, 0.3]).stand(TRUNK, [-0.01, 2.0, 0], [0.2, 0.28, 0.3]).stand(HEAD, [0.02, 3.2, 0], [0.17, 0.2, 0.14]);
  SIDES.forEach((sd, i) => {
    const Z = sd * B.armZ, z = sd * 0.165;
    k.stand(ARM[i], [0, 2.46, Z], 0.08, [0, B.el, Z], 0.075).stand(ARM[i], [0, B.el, Z], 0.075, [0, B.wr, Z], 0.05).stand(LEG, [0, 1.68, z], 0.14, [0, B.knY, z], 0.1).stand(LEG, [0, B.knY, z], 0.095, [0, 0.3, z], 0.075);
  });

  const flash = s.weapon === 'none' ? 0 : arm(k, s, { el: arms[1].el, ha: arms[1].ha }, { el: arms[0].el, ha: arms[0].ha }, false, B.armZ);
  const man = { flash, pel, chest, head: hd, jaw, arms, legs, hipY: B.pel, body: { spine, neck } };
  const built: Built = finish(k, (p) => poseHuman(k.joints(), man, 'walk', p * loopOf('walk'), 0, { loop: true }));
  built.man = man;
  return built;
}

/** Where the fingers start and end, hanging straight: x forward, y, and how far in toward the palm. The thumb first. */
const FINGERS: { a: V3; b: V3; r: number }[] = [
  { a: [0.044, 1.575, 0.012], b: [0.128, 1.415, 0.05], r: 0.0225 },
  { a: [0.053, 1.448, 0], b: [0.064, 1.296, 0.012], r: 0.0186 },
  { a: [0.018, 1.44, -0.002], b: [0.02, 1.272, 0.012], r: 0.0192 },
  { a: [-0.017, 1.444, 0], b: [-0.021, 1.286, 0.012], r: 0.0182 },
  { a: [-0.049, 1.458, 0.004], b: [-0.06, 1.33, 0.014], r: 0.0162 },
];

/** A hand: the palm, broad and flat, and five fingers with knuckles. */
function hand(k: Skin, a: { tw: number; ha: number; fing: number[][] }, sd: number, col: string, kind: 'face' | 'leather', tag: number, gloved: boolean): void {
  const Z = sd * BODY.armZ, g = gloved ? 1.1 : 1, palm = -sd;
  const P = (x: number, y: number, f: number, b: number, back: number, inn: number, w: Ring['w']): Ring => ({ c: [x, y, Z], f: f * g, b: b * g, s: (palm > 0 ? inn : back) * g, t: (palm > 0 ? back : inn) * g, p: 2.35, w });
  k.drape(new Tube([
    P(0, 1.7, 0.046, 0.044, 0.034, 0.034, [[a.tw, 0.8], [a.ha, 0.2]]),
    P(0, 1.63, 0.045, 0.043, 0.031, 0.032, [[a.ha, 0.7], [a.tw, 0.3]]),
    P(0.002, 1.575, 0.056, 0.05, 0.031, 0.037, [[a.ha, 1]]),
    P(0.002, 1.51, 0.068, 0.062, 0.03, 0.036, [[a.ha, 1]]),
    P(0.002, 1.455, 0.073, 0.07, 0.028, 0.031, [[a.ha, 1]]),
    P(0.001, 1.432, 0.069, 0.067, 0.022, 0.024, [[a.ha, 1]]),
  ]), { col, kind, seg: 18, rings: 11, tag, capB: true });
  if (gloved) k.drape(new Tube([
    P(0, 1.725, 0.068, 0.064, 0.058, 0.058, [[a.tw, 0.9], [a.ha, 0.1]]),
    P(0, 1.64, 0.055, 0.052, 0.043, 0.043, [[a.ha, 0.6], [a.tw, 0.4]]),
  ]), { col: tint(col, -0.12), kind, seg: 16, rings: 3, tag, hemA: true });
  FINGERS.forEach((f, i) => {
    const [j0, j1, j2] = a.fing[i], d = [f.b[0] - f.a[0], f.b[1] - f.a[1], sd * -(f.b[2] - f.a[2])], l = Math.hypot(...d);
    // Its front (angle 0) is across the hand; the side is the palm's.
    const y: V3 = [d[0] / l, d[1] / l, d[2] / l], z0: V3 = [0, 0, 1], dt = y[2], zz: V3 = [-dt * y[0], -dt * y[1], z0[2] - dt * y[2]], zl = Math.hypot(...zz), z: V3 = [zz[0] / zl, zz[1] / zl, zz[2] / zl];
    const x: V3 = [z[1] * y[2] - z[2] * y[1], z[2] * y[0] - z[0] * y[2], z[0] * y[1] - z[1] * y[0]];
    const R = (t: number, r: number, w: Ring['w']): Ring => ({ c: [f.a[0] + d[0] * t, f.a[1] + d[1] * t, Z + sd * -f.a[2] + d[2] * t], x, z, f: f.r * r * g, s: f.r * r * g * 0.96, p: 2.1, w });
    k.drape(new Tube([
      R(-0.12, i ? 0.95 : 1.25, [[a.ha, 0.8], [j0, 0.2]]),
      R(0.06, i ? 1.04 : 1.2, [[j0, 0.65], [a.ha, 0.35]]),
      R(0.24, 0.97, [[j0, 1]]),
      R(0.38, 0.99, [[j0, 0.85], [j1, 0.15]]),
      R(0.45, 1.05, [[j0, 0.5], [j1, 0.5]]),
      R(0.52, 0.97, [[j1, 0.85], [j0, 0.15]]),
      R(0.68, 0.9, [[j1, 0.85], [j2, 0.15]]),
      R(0.75, 0.94, [[j1, 0.5], [j2, 0.5]]),
      R(0.82, 0.87, [[j2, 0.9], [j1, 0.1]]),
      R(0.96, 0.72, [[j2, 1]]),
    ]), { col, kind, seg: 10, rings: 14, tag, capB: true });
    // The nail.
    if (!gloved && k.q >= 1) {
      const nail = R(0.93, 0.8, [[j2, 1]]), c = nail.c, n = sd > 0 ? 1 : -1;
      k.drape(new Tube([{ ...nail, c: [c[0], c[1] + 0.014, c[2] + n * 0.0035], f: f.r * 0.62, s: f.r * 0.7 }, { ...nail, c: [c[0] - y[0] * -0.012, c[1] - 0.012, c[2] + n * 0.0025], f: f.r * 0.52, s: f.r * 0.55 }]), { a0: (sd > 0 ? 25 : 205) * D, a1: (sd > 0 ? 155 : 335) * D, off: 0.001, thick: 0.003, seg: 5, rings: 2, col: blend(col, '#f0d0c0', 0.35), kind: 'face', tag });
    }
  });
}

/** Hair, laid over the skull from the crown to the hairline, in locks that run the way it's combed. */
function hair(k: Sculpt, g: Skin, hd: number, cut: NonNullable<Spec['cut']>, col: string): void {
  const C: V3 = [0, 3.255, 0], R: V3 = [0.179, 0.167, 0.144], W: Weights = new Map([[hd, 1]]);
  const S = Math.max(12, Math.round(48 * g.q)), N = Math.max(4, Math.round(12 * g.q)), long = cut === 'long', bun = cut === 'bun', crop = cut === 'crop';
  /** How far down it comes at each angle round the head (degrees above the level of the brow's middle). */
  const line = (a: number): number => {
    const d = (Math.acos(Math.cos(a)) * 180) / Math.PI, ramp = (x0: number, x1: number): number => {
      const t = Math.min(1, Math.max(0, (d - x0) / (x1 - x0)));
      return t * t * (3 - 2 * t);
    };
    // Across the brow, down to the sideburn, up over the ear, down to the nape.
    return 41 - 5 * ramp(0, 40) - 46 * ramp(52, 80) + 16 * ramp(84, 96) - (long ? 66 : 57) * ramp(100, 138);
  };
  const deep = crop ? 0.011 : 0.022, rows: number[][] = [];
  for (let i = 0; i <= N + 1; i++) {
    const v = Math.min(1, i / N), row: number[] = [];
    for (let j = 0; j < S; j++) {
      const a = (j / S) * Math.PI * 2, el = ((90 - (90 - line(a)) * v) * Math.PI) / 180, f = Math.cos(a), z = Math.sin(a);
      const lock = Math.sin(a * (crop ? 40 : 17) + v * 3 + Math.sin(a * 5) * 1.5), top = Math.max(0, Math.sin(el));
      // Fullest on top toward the front and on one side; thin where it meets the skin.
      const vol = deep + (crop || bun ? 0 : 0.034 * top ** 1.5 * (0.5 + 0.5 * f) + 0.012 * top * Math.max(0, z)) + (long ? 0.014 : 0);
      const edge = i > N ? -0.012 : vol * Math.min(1, (1 - v) * 3.2 + 0.28) + lock * (crop ? 0.0012 : 0.0036) * Math.min(1, v * 2.5);
      const c = Math.cos(el), p: V3 = [C[0] + c * f * (R[0] + edge), C[1] + Math.sin(el) * (R[1] + edge), C[2] + c * z * (R[2] + edge)];
      row.push(g.vert(p, tint(col, lock * 0.09 + top * 0.05), 'cloth', W, HEAD));
    }
    rows.push(row);
    if (i) g.strip(rows[i - 1], row, true, true);
  }
  if (bun) k.ball(hd, [-0.2, 3.3, 0], [0.062, 0.066, 0.07], tint(col, 0.03), 'cloth', 14).ring(hd, [-0.165, 3.29, 0], 0.04, 0.01, [1, 0.25, 0], '#2a2420', 'rubber');
  if (long) {
    // Down the back and behind the ears, to the collar.
    const t = new Tube([
      { c: [-0.02, 3.3, 0], f: 0.18, b: 0.205, s: 0.18, w: [[hd, 1]] },
      { c: [-0.03, 3.18, 0], f: 0.16, b: 0.2, s: 0.182, w: [[hd, 1]] },
      { c: [-0.04, 3.05, 0], f: 0.13, b: 0.178, s: 0.172, w: [[hd, 1]] },
      { c: [-0.045, 2.96, 0], f: 0.11, b: 0.162, s: 0.15, w: [[hd, 1]] },
    ]);
    g.drape(t, { a0: 1.75, a1: Math.PI * 2 - 1.75, col, seg: 26, rings: 9, thick: 0.02, tag: HEAD, fold: (v, a) => Math.sin(a * 17 + v * 2) * 0.004, dye: (v, a) => tint(col, Math.sin(a * 17 + v * 2) * 0.09) });
  }
}

/** One piece of cloth: hips, then the two legs, sharing a line of points through the crotch. */
function trousers(k: Skin, hips: Tube, legT: Tube[], legs: { hip: number; kn: number }[], pel: number, col: string, crease: number): void {
  const m = Math.max(6, Math.round(18 * k.q)), M = m * 2, R = Math.max(3, Math.round(11 * k.q)), nb = Math.max(2, Math.round(5 * k.q)), kind: Kind = 'cloth';
  // Toward the bottom of the hips the thighs take over, most at the side and least down the middle.
  const share = (p: readonly number[], y: number): Weights => {
    const h = Math.min(1, Math.max(0, (1.93 - y) / 0.2)), a = h * Math.min(0.62, Math.abs(p[2]) * 2.4), w: Weights = new Map([[pel, 1 - a]]);
    w.set(legs[p[2] < 0 ? 0 : 1].hip, a);
    return w;
  };
  const rows: number[][] = [];
  for (let i = 0; i <= R; i++) {
    const v = i / R, u = v * hips.last, r = hips.ring(u), base = hips.weights(u), row: number[] = [];
    for (let j = 0; j < M; j++) {
      const th = (j / M) * Math.PI * 2, c = Math.cos(th), p = ringAt(r, th, 0);
      // The seam dips down the middle, front and back; the seat is full.
      const dip = v * v * v * Math.abs(c) ** 3;
      p[1] -= dip * 0.15;
      p[0] -= Math.sign(c) * dip * (c > 0 ? 0.045 : 0.06);
      const seat = Math.max(0, -c) * Math.exp(-(((p[1] - 1.8) / 0.1) ** 2)) * Math.exp(-(((Math.abs(p[2]) - 0.15) / 0.1) ** 2)) * 0.02;
      p[0] -= seat;
      row.push(k.vert(p, col, kind, p[1] < 1.93 ? share(p, p[1]) : base, LEG | TRUNK));
    }
    rows.push(row);
    if (i) k.strip(rows[i - 1], row, hips.flip, true);
  }
  const split = rows[R], at = (i: number): [number, number, number] => [k.pos[i * 3], k.pos[i * 3 + 1], k.pos[i * 3 + 2]];
  const F = at(split[0]), Bk = at(split[m]);
  const bridge: number[] = [];
  for (let i = 1; i <= nb; i++) {
    const t = i / (nb + 1);
    bridge.push(k.vert([Bk[0] + (F[0] - Bk[0]) * t, Bk[1] + (F[1] - Bk[1]) * t - Math.sin(t * Math.PI) * 0.03, 0], col, kind, new Map([[pel, 0.7], [legs[0].hip, 0.15], [legs[1].hip, 0.15]]), LEG | TRUNK));
  }
  const D2 = Math.PI / 180;
  legT.forEach((t, side) => {
    const right = side === 1, loop: number[] = [], ang: number[] = [], L = m + 1 + nb;
    for (let i = 0; i <= m; i++) {
      loop.push(split[right ? i : (m + i) % M]);
      ang.push((right ? -56 + (292 * i) / m : 124 + (292 * i) / m) * D2);
    }
    for (let i = 0; i < nb; i++) {
      loop.push(bridge[right ? i : nb - 1 - i]);
      ang.push((right ? 236 + (68 * (i + 1)) / (nb + 1) : 416 + (68 * (i + 1)) / (nb + 1)) * D2);
    }
    const n = Math.max(12, Math.round(42 * k.q)), ease = Math.max(3, Math.round(8 * k.q)), from = loop.map(at);
    let prev = loop;
    for (let i = 1; i <= n; i++) {
      const v = i / n, u = v * t.last, r = t.ring(u), w = t.weights(u), e = Math.min(1, i / ease), s = e * e * (3 - 2 * e), next: number[] = [];
      for (let j = 0; j < L; j++) {
        // Spread the points evenly as it leaves the crotch.
        const even = ((right ? -56 : 124) + (360 * j) / L) * D2, th = ang[j] + (even - ang[j]) * Math.min(1, i / (ease * 1.6));
        const knee = Math.exp(-(((u - 4) / 0.75) ** 2)), hem = Math.exp(-(((u - 7.7) / 0.6) ** 2)), groin = Math.exp(-(((u - 0.4) / 0.6) ** 2));
        const fold = crease * (knee * Math.sin(u * 8.5 + Math.cos(th) * 2) * 0.006 * (0.6 - 0.4 * Math.cos(th)) + hem * Math.sin(u * 9 + th * 2) * 0.007 + groin * Math.sin(u * 9 + th) * 0.003 * s);
        const q = ringAt(r, th, fold), a = from[j], y = a[1] + (q[1] - a[1]) * Math.max(s, e * 0.9);
        const p = [a[0] + (q[0] - a[0]) * s, y, a[2] + (q[2] - a[2]) * s], W: Weights = new Map(w);
        if (s < 1) {
          const own = k.w[loop[j]];
          for (const [b, x] of W) W.set(b, x * s);
          for (const [b, x] of own) W.set(b, (W.get(b) ?? 0) + x * (1 - s));
        }
        next.push(k.vert(p, col, kind, W, LEG | TRUNK));
      }
      k.strip(prev, next, hips.flip, true);
      prev = next;
    }
  });
  // Relaxed round the seat and the tops of the thighs, so the one runs into the others.
  const n = k.pos.length / 3, near: Set<number>[] = Array.from({ length: n }, () => new Set());
  for (let i = 0; i < k.idx.length; i += 3) for (let q = 0; q < 3; q++) {
    const a = k.idx[i + q], b = k.idx[i + ((q + 1) % 3)];
    near[a].add(b);
    near[b].add(a);
  }
  for (let pass = 0; pass < Math.round(10 * k.q); pass++) {
    const old = k.pos.slice();
    for (let i = 0; i < n; i++) {
      const y = old[i * 3 + 1], w = 0.6 * Math.exp(-(((y - 1.68) / 0.17) ** 2)), s = near[i];
      if (w < 0.02 || s.size < 3) continue;
      for (let q = 0; q < 3; q++) {
        let a = 0;
        for (const b of s) a += old[b * 3 + q];
        k.pos[i * 3 + q] += (a / s.size - old[i * 3 + q]) * w;
      }
    }
  }
}
