import { blend, BONE, cellFor, claws, finish, GORE, HORN, IRON, LEATHER, qFor, RUBBER, Sculpt, SIDES, STEEL, TAU, teeth, thrust, tint, TOOTH, windup, type Built, type Kind, type Lod, type V3 } from './kit';
import type { Spec } from './rigs';

/**
 * Everything on two legs, sculpted over one anatomy: ribcage, belly and pelvis, shoulders over the collarbones, biceps
 * and forearms, thighs and calves. The build (starved, fit, hulking, knuckle-walking) stretches it; what it wears and
 * what's wrong with it goes on top: rags and wounds, coats and scrap armour, chrome plate, a robe, bare bones, stone.
 */
export function biped(s: Spec, lod: Lod): Built {
  const ours = s.kit, bot = ours === 'robot';
  const hulk = s.build === 'hulk' || s.build === 'knuckle', knuck = s.build === 'knuckle';
  const thin = s.build === 'thin', stone = s.armor === 'stone', chrome = s.armor === 'chrome', fur = s.armor === 'fur';
  const bony = s.bones && !stone;
  // People, ours and theirs, the living and the dead: smooth skin and plain clothes. Hide and rock are for monsters.
  const person = (!hulk || s.zombie) && !stone && !chrome && !fur && !bony;
  const k = new Sculpt({ cell: ours && lod === 2 ? 0.045 : cellFor(lod, hulk ? 0.075 : 0.05), q: qFor(lod), plain: person });
  // Measures.
  const lt = hulk ? 0.8 : 0.88, ls = hulk ? 0.76 : 0.86, hipY = lt + ls + 0.13;
  const T = hulk ? 1.35 : 1.12;
  const W = hulk ? (knuck ? 1.02 : 0.95) : thin ? 0.36 : ours ? (bot ? 0.4 : 0.36) : 0.45;
  const la = hulk ? (knuck ? 1.3 : 1.05) : 0.66, lf = hulk ? (knuck ? 1.25 : 1) : 0.62;
  const M = hulk ? 2.05 : thin ? 0.72 : ours ? 0.84 : 1;
  const hipZ = hulk ? 0.44 : 0.21, shZ = W + (hulk ? 0.16 : ours ? 0.045 : 0.09);
  const top = hipY + T;
  // What the flesh is.
  const fleshK: Kind = stone ? 'rock' : fur ? 'fur' : chrome ? 'metal' : ours ? 'face' : 'skin';
  const skin = stone ? s.body : fur ? blend(s.body, s.dark, 0.2) : chrome ? '#5a636d' : s.skin;
  const clothed = !stone && !fur && !hulk && !bony;
  const coated = ours === 'medic' || ours === 'scientist' ? '#d8d8d0' : s.body;
  const shirt = clothed ? coated : skin, shirtK: Kind = clothed ? (chrome ? 'rubber' : 'cloth') : fleshK;
  const legs2 = stone || fur ? skin : hulk ? s.dark : s.dark, legK: Kind = stone ? 'rock' : fur ? 'fur' : chrome ? 'rubber' : 'cloth';
  const N = stone ? 0.05 : fur ? 0.035 : hulk ? 0.022 : clothed ? 0.012 : 0.006, F = stone ? 3 : fur ? 9 : 5;
  const o = (kk: number, kind: Kind, n = N): { k: number; s: Kind; n: number; f: number } => ({ k: kk * (hulk ? 1.5 : 1), s: kind, n, f: F });

  // Skeleton.
  const pel = k.bone(0, 0, hipY, 0);
  const chest = k.bone(pel, 0, hipY + T * 0.32, 0);
  const arms: { sh: number; el: number; ha: number }[] = [], legs: { hip: number; kn: number; ft: number }[] = [];
  for (const sd of SIDES) {
    const sh = k.bone(chest, 0, top - (hulk ? 0.16 : 0.1), sd * shZ, true);
    const el = k.bone(sh, 0, top - (hulk ? 0.16 : 0.1) - la, sd * shZ);
    const ha = k.bone(el, 0, top - (hulk ? 0.16 : 0.1) - la - lf, sd * shZ, !!ours);
    if (ours) k.detail(ha, 0.5);
    arms.push({ sh, el, ha });
    const hip = k.bone(pel, 0, hipY - 0.05, sd * hipZ, true);
    const kn = k.bone(hip, 0, hipY - 0.05 - lt, sd * hipZ);
    const ft = k.bone(kn, 0, 0.12, sd * hipZ);
    legs.push({ hip, kn, ft });
  }
  const nh = Math.max(1, s.heads);
  const heads: { h: number; j: number; z: number; y: number; x: number }[] = [];
  for (let i = 0; i < nh; i++) {
    const z = nh > 1 ? (i - (nh - 1) / 2) * W * 0.85 : 0, y = top + (hulk ? 0.02 : 0.2) + (nh > 1 && i === 1 ? 0.12 : 0), x = hulk ? 0.38 : 0.03;
    const h = k.bone(chest, x, y, z, !!ours);
    if (ours) k.detail(h, lod === 2 ? 0.25 : 0.36);
    heads.push({ h, j: k.bone(h, x + 0.03, y + 0.03, z), x, y, z });
  }

  if (bony) bones(k, s, { pel, chest, arms, legs, hipY, T, W, la, lf, lt, ls, hipZ, shZ, top });
  else {
    // Pelvis, belly, ribs.
    const D = hulk ? 0.62 : thin ? 0.2 : 0.25;
    k.ell(pel, [-0.02, hipY + 0.02, 0], [D * 0.92, hulk ? 0.34 : 0.2, W * (hulk ? 0.72 : 0.72)], legs2, o(0.12, legK));
    for (const sd of SIDES) k.ell(pel, [-D * 0.55, hipY - 0.04, sd * hipZ * 0.75], [D * 0.62, 0.2 * (hulk ? 1.6 : 1), hipZ * 0.7], legs2, o(0.08, legK));
    const belly = s.zombie && hulk && !s.spikes;
    k.ell(chest, [belly ? 0.2 : 0.02, hipY + T * 0.33, 0], [D * (belly ? 1.45 : 0.86), T * 0.3, W * (belly ? 1.02 : hulk ? 0.72 : 0.68)], shirt, o(0.16, shirtK));
    k.ell(chest, [0, hipY + T * 0.66, 0], [D * 1.08, T * 0.36, W * 0.94], shirt, o(0.14, shirtK));
    // Chest, shoulder blades, the slope of the neck.
    for (const sd of SIDES) {
      k.ell(chest, [D * 0.72, hipY + T * 0.76, sd * W * 0.42], [D * 0.42, T * 0.16, W * 0.44], shirt, o(0.06, shirtK));
      k.ell(chest, [-D * 0.7, hipY + T * 0.74, sd * W * 0.45], [D * 0.42, T * 0.24, W * 0.38], shirt, o(0.07, shirtK));
      k.limb(chest, [-0.05, top + (hulk ? 0.06 : 0.1), sd * 0.08], [-0.02, top - 0.06, sd * W * 0.86], 0.1 * M, 0.085 * M, shirt, o(0.1, shirtK));
      if (hulk && !stone && !fur && !belly) for (let i = 0; i < 3; i++) k.ell(chest, [D * 0.86 - i * 0.03, hipY + T * (0.52 - i * 0.14), sd * 0.15], [0.13, 0.095, 0.15], shirt, o(0.03, shirtK));
      // Our own people's shoulders are cut full, so the sleeve sits in the coat and doesn't hang off it.
      if (ours && !bot) k.ell(chest, [0, top - 0.09, sd * W * 0.88], [0.115, 0.1, 0.13], shirt, o(0.1, shirtK));
      // Flanks.
      if (!stone) k.ell(chest, [0, hipY + T * 0.5, sd * W * 0.78], [D * 0.6, T * 0.26, W * 0.24], shirt, o(0.1, shirtK));
    }
    if (hulk) k.ell(chest, [-D * 0.72, top - 0.04, 0], [D * 0.75, 0.42, W * 0.78], shirt, o(0.24, shirtK));
    k.limb(chest, [-0.04, top - 0.05, 0], [hulk ? 0.26 : 0.02, top + (hulk ? 0.08 : 0.16), 0], 0.13 * (hulk ? 1.9 : 1), 0.1 * (hulk ? 1.9 : 1), skin, o(0.08, fleshK));
    // Arms.
    for (let i = 0; i < 2; i++) {
      const sd = SIDES[i], a = arms[i], sy = k.bones[a.sh].y, ey = sy - la, hy = ey - lf;
      const up = clothed && !s.zombie ? shirt : skin, upK = clothed && !s.zombie ? shirtK : fleshK;
      const slv = s.robe || ours === 'medic' || ours === 'scientist' || ours === 'officer' || ours === 'soldier' || ours === 'engineer';
      const fore = s.robe ? s.body : slv ? shirt : skin, foreK: Kind = slv ? 'cloth' : fleshK;
      k.ell(a.sh, [0, sy - (ours ? 0.05 : 0.02), sd * (shZ + 0.01)], ours ? [0.108, 0.15, 0.094] : [0.15 * M, 0.16 * M, 0.13 * M], up, o(0.1, upK));
      k.limb(a.sh, [0, sy, sd * shZ], [0, ey, sd * shZ], 0.1 * M, 0.075 * M, up, o(0.06, upK));
      k.ell(a.sh, [0.05 * M, sy - la * 0.52, sd * shZ], [0.085 * M, la * 0.26, 0.08 * M], up, o(0.05, upK));
      k.ell(a.sh, [-0.055 * M, sy - la * 0.45, sd * shZ], [0.075 * M, la * 0.28, 0.08 * M], up, o(0.05, upK));
      k.limb(a.el, [0, ey, sd * shZ], [0, hy + 0.06, sd * shZ], 0.075 * M, 0.052 * M, fore, o(0.05, foreK));
      k.ell(a.el, [0.01, ey - lf * 0.28, sd * (shZ + 0.02 * M)], [0.082 * M, lf * 0.28, 0.084 * M], fore, o(0.05, foreK));
      // Hands: a palm, three fingers and a thumb.
      const hs = hulk ? 1.95 : 0.95, hk = fleshK, hc = ours === 'medic' || ours === 'scientist' || ours === 'officer' || ours === 'cook' ? skin : s.zombie ? blend(skin, '#4a4038', 0.3) : clothed && !s.robe ? LEATHER : skin;
      k.slab(a.ha, [0.02 * hs, hy - 0.05 * hs, sd * shZ], [0.07 * hs, 0.08 * hs, 0.05 * hs], 0.04 * hs, hc, o(0.04, hk));
      for (let f = -1; f <= 1; f++) {
        k.limb(a.ha, [0.055 * hs * f + 0.02, hy - 0.11 * hs, sd * shZ], [0.06 * hs * f + 0.05 * hs, hy - 0.2 * hs, sd * (shZ - 0.01)], 0.028 * hs, 0.024 * hs, hc, o(0.016, hk));
        k.limb(a.ha, [0.06 * hs * f + 0.05 * hs, hy - 0.2 * hs, sd * (shZ - 0.01)], [0.06 * hs * f + 0.07 * hs, hy - 0.27 * hs, sd * (shZ - 0.06 * hs)], 0.024 * hs, 0.018 * hs, hc, o(0.012, hk));
      }
      k.limb(a.ha, [0.08 * hs, hy - 0.03 * hs, sd * (shZ - 0.03)], [0.13 * hs, hy - 0.12 * hs, sd * (shZ - 0.05 * hs)], 0.028 * hs, 0.02 * hs, hc, o(0.02, hk));
      if (s.weapon === 'claws' || (s.zombie && hulk)) claws(k, a.ha, [0.09 * hs, hy - 0.25 * hs, sd * (shZ - 0.05)], 4, hulk ? 0.42 : 0.2, hulk ? 0.055 : 0.022, 0.2 * hs, s.zombie ? '#4a4030' : HORN);
    }
    // Legs, booted.
    for (let i = 0; i < 2; i++) {
      const sd = SIDES[i], l = legs[i], hy = k.bones[l.hip].y, ky = k.bones[l.kn].y;
      const M2 = hulk ? 1.95 : thin ? 0.78 : 1, z = sd * hipZ;
      // The shorts' seat, so the hip stays covered however far the leg swings.
      k.ell(l.hip, [-0.03 * M2, hy - 0.02, z], [0.15 * M2, 0.17 * M2, 0.14 * M2], legs2, o(0.08, legK));
      k.limb(l.hip, [0, hy + 0.02, z], [0, ky, z], 0.14 * M2, 0.088 * M2, legs2, o(0.09, legK));
      k.ell(l.hip, [0.045 * M2, hy - lt * 0.42, z], [0.115 * M2, lt * 0.36, 0.12 * M2], legs2, o(0.07, legK));
      k.ell(l.hip, [-0.05 * M2, hy - lt * 0.5, z], [0.09 * M2, lt * 0.32, 0.1 * M2], legs2, o(0.07, legK));
      k.ell(l.kn, [0.045 * M2, ky, z], [0.07 * M2, 0.09 * M2, 0.075 * M2], legs2, o(0.05, legK));
      k.limb(l.kn, [0, ky, z], [-0.01, 0.16, z], 0.085 * M2, 0.056 * M2, legs2, o(0.05, legK));
      k.ell(l.kn, [-0.05 * M2, ky - ls * 0.3, z], [0.085 * M2, ls * 0.26, 0.088 * M2], legs2, o(0.06, legK));
      const bare = s.zombie || fur || stone || hulk, bc = bare ? (stone || fur ? skin : blend(skin, '#2a2018', 0.25)) : '#26211c', bk: Kind = bare ? fleshK : 'leather';
      const f = hulk ? 1.7 : 1;
      if (!bare) k.limb(l.kn, [0, 0.36, z], [0, 0.14, z], 0.088, 0.085, bc, o(0.02, bk));
      k.ell(l.ft, [-0.03 * f, 0.075 * f, z], [0.09 * f, 0.075 * f, 0.072 * f], bc, o(0.05, bk));
      k.ell(l.ft, [0.12 * f, 0.055 * f, z], [0.15 * f, 0.058 * f, 0.082 * f], bc, o(0.06, bk));
      if (!bare) k.block(l.ft, [0.06, 0.018, z], [0.19, 0.02, 0.085], '#0f0e0d', 'rubber');
      else if (hulk || fur) claws(k, l.ft, [0.3, 0.09, z], 3, 0.16, 0.05, 0.2, stone ? tint(s.body, -0.4) : '#3a3024', 1.1);
    }
  }

  // Heads.
  heads.forEach((hd, i) => (bot ? botHead : head)(k, s, hd, hulk, fleshK, skin, i));
  dress(k, s, { pel, chest, arms, legs, hipY, T, W, la, lf, lt, ls, hipZ, shZ, top }, hulk, stone, chrome, clothed);
  const flash = arm(k, s, arms[1], arms[0], hulk, shZ);

  const J = (b: number): ReturnType<Sculpt['joint']> => k.joint(b);
  const ranged = ['rifle', 'plasma', 'rocket', 'flamer', 'bow', 'cannon'].includes(s.weapon);
  const lean = knuck ? 0.62 : hulk ? 0.24 : s.zombie ? 0.3 : 0.07;
  const relY = (b: number, p: number): number => k.bones[b].y - k.bones[p].y;
  const pelY = hipY, ftY = relY(legs[0].ft, legs[0].kn);
  void ftY;
  const built = finish(k, (p, atk) => {
    const w = p * TAU, sw = Math.sin(w), amp = s.robe ? 0.22 : s.zombie ? 0.36 : hulk ? 0.42 : 0.55;
    for (let i = 0; i < 2; i++) {
      const g = i ? -sw : sw, c = i ? -Math.cos(w) : Math.cos(w);
      const drag = s.zombie && !hulk && i === 1 ? 0.45 : 1;
      const lift = Math.max(0, c) * 0.95 * drag;
      J(legs[i].hip).rotation.z = g * amp * drag + lift * 0.32 + (hulk ? 0.18 : 0.04);
      J(legs[i].kn).rotation.z = -lift - (hulk ? 0.38 : 0.1);
      J(legs[i].ft).rotation.z = -(g * amp * drag + lift * 0.32) * 0.55 + lift * 0.4 + (hulk ? 0.2 : 0.06);
      if (hulk) J(legs[i].hip).rotation.x = SIDES[i] * -0.12;
    }
    J(pel).position.y = pelY - (hulk ? 0.12 : 0.03) + Math.abs(Math.cos(w)) * 0.05;
    J(pel).rotation.y = sw * 0.1;
    J(pel).rotation.x = sw * (hulk ? 0.05 : 0.03);
    const u = windup(atk), t = thrust(atk);
    J(pel).rotation.z = -lean * 0.45;
    J(chest).rotation.z = -lean * 0.55 - (atk > 0 && !ranged ? (atk < 0.45 ? -u * 0.3 : t * 0.45) : 0) + (ranged ? t * 0.05 : 0);
    J(chest).rotation.y = -sw * 0.16 + (atk > 0 && !ranged ? (atk < 0.45 ? -u * 0.35 : 0.3 * t) : 0);
    J(chest).rotation.x = s.zombie ? Math.sin(w) * 0.09 + 0.05 : 0;
    heads.forEach((h, i) => {
      J(h.h).rotation.z = lean * (knuck ? 1 : 0.8) + Math.sin(w * 2 + i) * 0.03;
      J(h.h).rotation.x = s.zombie ? 0.28 + Math.sin(w + i * 2) * 0.1 : 0;
      J(h.h).rotation.y = sw * 0.08;
      J(h.j).rotation.z = -(s.zombie ? 0.28 : 0.04) - t * 0.5;
    });
    for (let i = 0; i < 2; i++) {
      const a = arms[i], sd = SIDES[i], sh = J(a.sh), el = J(a.el), ha = J(a.ha);
      sh.rotation.set(0, 0, 0);
      el.rotation.set(0, 0, 0);
      ha.rotation.set(0, 0, 0);
      if (s.zombie && !hulk) {
        sh.rotation.z = 1.15 + (i ? 0.25 : 0) + Math.sin(w + i * 2) * 0.14 + t * 0.35;
        sh.rotation.x = sd * -0.12;
        el.rotation.z = 0.35 + Math.sin(w * 0.5 + i) * 0.1 - t * 0.2;
        ha.rotation.z = -0.35;
      } else if (knuck) {
        sh.rotation.z = 0.75 + Math.sin(w + (i ? Math.PI : 0)) * 0.42;
        sh.rotation.x = sd * -0.16;
        el.rotation.z = 0.32 + Math.max(0, Math.cos(w + (i ? Math.PI : 0))) * 0.4;
      } else if (ranged) {
        // The gun up into the shoulder, the other hand under the barrel.
        if (i === 1) {
          sh.rotation.z = 0.55 - t * 0.12;
          sh.rotation.x = -0.18;
          el.rotation.z = 1.02;
          ha.rotation.z = lean + 0.02;
        } else {
          sh.rotation.order = 'YZX';
          sh.rotation.z = 0.86 - t * 0.08;
          sh.rotation.y = -0.62;
          el.rotation.z = 0.72;
          ha.rotation.z = 0.2;
        }
        if (s.weapon === 'cannon') {
          sh.rotation.set(sd * -0.15, 0, i === 1 ? 0.5 - t * 0.2 : 0.35 - sw * 0.35);
          el.rotation.z = i === 1 ? 1.05 : 0.5;
        }
      } else {
        sh.rotation.z = (hulk ? 0.35 : 0.1) + (i ? 1 : -1) * sw * (hulk ? 0.4 : 0.5);
        sh.rotation.x = sd * -(hulk ? 0.24 : 0.1);
        el.rotation.z = hulk ? 0.55 : 0.4;
      }
      if (atk > 0 && !ranged && !(s.zombie && !hulk) && (i === 1 || (hulk && !s.shield))) {
        // Hauled up overhead, then brought down through the target.
        sh.rotation.z = atk < 0.45 ? 0.5 + u * 2.3 : 2.8 - ((atk - 0.45) / 0.55) * 2.4;
        el.rotation.z = atk < 0.45 ? 0.4 + u * 0.7 : 1.1 - ((atk - 0.45) / 0.55) * 0.9;
      }
      if (s.shield && i === 0) {
        sh.rotation.set(0.25, 0, 0.45 + t * 0.35);
        el.rotation.z = 0.85 - t * 0.35;
      }
    }
    if (flash) J(flash).scale.setScalar(atk > 0.3 && atk < 0.85 ? 1 : 0.001);
  });
  built.man = { flash, pel, chest, head: heads[0].h, jaw: heads[0].j, arms, legs, hipY };
  return built;
}

interface Frame {
  pel: number;
  chest: number;
  arms: { sh: number; el: number; ha: number }[];
  legs: { hip: number; kn: number; ft: number }[];
  hipY: number;
  T: number;
  W: number;
  la: number;
  lf: number;
  lt: number;
  ls: number;
  hipZ: number;
  shZ: number;
  top: number;
}

/** Bare bones: long bones with knuckled ends, a ribcage you can see through, a pelvis like a bowl. */
function bones(k: Sculpt, s: Spec, f: Frame): void {
  const c = blend(BONE, s.body, 0.12), d2 = tint(c, -0.18);
  const long = (b: number, a: V3, e: V3, r: number): void => {
    const mid = (t: number): V3 => [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t, a[2] + (e[2] - a[2]) * t];
    k.rod(b, mid(0.04), mid(0.5), r * 1.25, r * 0.85, c, 'bone', 9).rod(b, mid(0.5), mid(0.96), r * 0.85, r * 1.2, c, 'bone', 9);
    for (const q of SIDES) k.ball(b, [a[0], a[1], a[2] + q * r * 0.8], r * 1.35, c, 'bone', 9).ball(b, [e[0], e[1], e[2] + q * r * 0.75], r * 1.25, d2, 'bone', 9);
  };
  // Pelvis: two flared wings round a hollow.
  for (const sd of SIDES) k.tube(f.pel, [[-0.1, f.hipY + 0.05, sd * 0.05], [-0.09, f.hipY + 0.18, sd * 0.2], [0.05, f.hipY + 0.17, sd * 0.27], [0.1, f.hipY + 0.02, sd * 0.2], [0.13, f.hipY - 0.06, sd * 0.04]], 0.05, 0.035, c, 'bone').ball(f.pel, [0, f.hipY - 0.03, sd * f.hipZ], 0.065, d2, 'bone', 9);
  k.ball(f.pel, [-0.09, f.hipY + 0.06, 0], [0.06, 0.1, 0.08], d2, 'bone', 9);
  for (let i = 0; i < 9; i++) k.block(i < 3 ? f.pel : f.chest, [-0.09 + Math.sin(i * 0.38) * 0.03, f.hipY + 0.17 + i * 0.112, 0], [0.045, 0.04, 0.055], i % 2 ? c : d2, 'bone', undefined, 0.35).horn(i < 3 ? f.pel : f.chest, [-0.12, f.hipY + 0.17 + i * 0.112, 0], [-0.21, f.hipY + 0.13 + i * 0.112, 0], 0.022, d2, [0, 0, 0], 'bone', 2);
  for (let i = 0; i < 8; i++) {
    const y = f.hipY + f.T * (0.4 + i * 0.075), w = 0.32 - Math.abs(i - 3.5) * 0.024, d = 0.21 - Math.abs(i - 3) * 0.015;
    for (const sd of SIDES) {
      const pts: V3[] = [[-0.09, y + 0.04, sd * 0.04], [-0.14, y + 0.03, sd * w * 0.7], [0.01, y - 0.015, sd * w], [d * 0.85, y - 0.07, sd * w * 0.62]];
      if (i > 1) pts.push([d, y - 0.06, sd * 0.03]);
      k.tube(f.chest, pts, 0.021, i > 1 ? 0.017 : 0.009, i % 3 ? c : d2, 'bone', 6);
    }
  }
  k.block(f.chest, [0.21, f.hipY + f.T * 0.66, 0], [0.016, 0.2, 0.032], c, 'bone');
  for (const sd of SIDES) {
    k.tube(f.chest, [[0.17, f.top - 0.06, sd * 0.03], [0.1, f.top + 0.01, sd * f.shZ * 0.5], [-0.01, f.top - 0.05, sd * f.shZ]], 0.024, 0.03, c, 'bone');
    k.block(f.chest, [-0.17, f.top - 0.22, sd * 0.21], [0.014, 0.16, 0.085], c, 'bone', [sd * 0.2, sd * 0.3, 0], 0.5);
  }
  f.arms.forEach((a, i) => {
    const z = SIDES[i] * f.shZ, y = k.bones[a.sh].y;
    long(a.sh, [0, y, z], [0, y - f.la, z], 0.034);
    long(a.el, [0.02, y - f.la - 0.02, z], [0.02, y - f.la - f.lf, z], 0.024);
    k.tube(a.el, [[-0.04, y - f.la + 0.04, z], [-0.05, y - f.la - f.lf * 0.5, z], [-0.02, y - f.la - f.lf, z]], 0.022, 0.014, d2, 'bone', 6);
    const hy = y - f.la - f.lf;
    k.ball(a.ha, [0, hy - 0.04, z], [0.05, 0.045, 0.03], d2, 'bone', 8);
    for (let j = -1.5; j <= 1.5; j++) k.tube(a.ha, [[j * 0.026, hy - 0.06, z], [j * 0.036 + 0.01, hy - 0.17, z], [j * 0.04 + 0.06, hy - 0.26, z - SIDES[i] * 0.03]], 0.014, 0.009, c, 'bone', 5);
  });
  f.legs.forEach((l, i) => {
    const z = SIDES[i] * f.hipZ, y = k.bones[l.hip].y, ky = y - f.lt;
    long(l.hip, [0, y, z], [0, ky, z], 0.044);
    long(l.kn, [0.02, ky - 0.02, z], [0, 0.13, z], 0.034);
    k.ball(l.kn, [0.075, ky, z], [0.03, 0.045, 0.04], d2, 'bone', 8).tube(l.kn, [[-0.03, ky - 0.08, z + 0.03], [-0.04, 0.5, z + 0.05], [-0.01, 0.14, z + 0.04]], 0.014, 0.014, d2, 'bone', 5);
    k.ball(l.ft, [-0.05, 0.06, z], [0.07, 0.05, 0.04], d2, 'bone', 8);
    for (let j = -2; j <= 2; j++) k.tube(l.ft, [[-0.02, 0.09, z + j * 0.012], [0.1, 0.07, z + j * 0.026], [0.24, 0.018, z + j * 0.036]], 0.018, 0.012, c, 'bone', 5);
  });
  // Rags and a rusted belt still hanging off it.
  const rag = tint(s.dark, 0.05);
  k.ring(f.pel, [0, f.hipY + 0.17, 0], 0.27, 0.03, [0.1, 1, 0], LEATHER, 'leather').block(f.pel, [0.28, f.hipY + 0.15, 0], [0.02, 0.05, 0.06], '#7a5a3a');
  k.plate(f.pel, [[0.2, f.hipY + 0.15, -0.2], [0.22, f.hipY + 0.15, 0.2], [0.24, f.hipY - 0.32, 0.17], [0.27, f.hipY - 0.52, 0.03], [0.23, f.hipY - 0.27, -0.14]], 0.02, rag, 'cloth');
  k.plate(f.pel, [[-0.2, f.hipY + 0.15, -0.2], [-0.23, f.hipY - 0.45, -0.12], [-0.26, f.hipY - 0.36, 0.14], [-0.2, f.hipY + 0.15, 0.2]], 0.02, rag, 'cloth');
  k.ell(f.arms[0].sh, [0, k.bones[f.arms[0].sh].y + 0.03, -f.shZ - 0.02], [0.15, 0.1, 0.13], IRON, { k: 0.02, s: 'metal', n: 0.01 });
}

function head(k: Sculpt, s: Spec, hd: { h: number; j: number; x: number; y: number; z: number }, hulk: boolean, fk: Kind, skin: string, i: number): void {
  const R = hulk ? 1.25 : 1, { h, j, x, z } = hd, y = hd.y + 0.12 * R;
  const P = (a: number, b: number, c: number): V3 => [x + a * R, y + b * R, z + c * R];
  const o = (kk: number, kind = fk, n = 0.005): { k: number; s: Kind; n: number; f: number } => ({ k: kk * R, s: kind, n, f: 9 });
  const bone = s.bones && s.armor !== 'stone', skull = s.head === 'skull' || bone;
  if (s.head === 'hood') {
    // A deep cowl, its peak falling forward; nothing inside but the eyes.
    const c = s.dark;
    k.ell(h, P(-0.03, 0.06, 0), [0.24 * R, 0.29 * R, 0.23 * R], c, o(0.06, 'cloth', 0.02));
    k.ell(h, P(-0.12, 0.24, 0), [0.14 * R, 0.14 * R, 0.1 * R], c, o(0.1, 'cloth', 0.02));
    k.ell(h, P(-0.04, -0.2, 0), [0.24 * R, 0.14 * R, 0.3 * R], c, o(0.1, 'cloth', 0.02));
    k.ell(h, P(0.17, 0, 0), [0.17 * R, 0.21 * R, 0.14 * R], '#050407', { ...o(0.03, 'cloth'), cut: true });
    for (const sd of SIDES) k.eye(h, P(0.09, 0.04, sd * 0.062), 0.026 * R, s.glow);
    return;
  }
  if (s.head === 'stone') {
    k.slab(h, P(0, 0.05, 0), [0.24 * R, 0.24 * R, 0.21 * R], 0.05, s.body, o(0.05, 'rock', 0.04));
    k.slab(h, P(0.18, 0.13, 0), [0.1 * R, 0.05 * R, 0.21 * R], 0.03, s.body, o(0.02, 'rock', 0.02));
    k.slab(h, P(0.17, -0.12, 0), [0.1 * R, 0.09 * R, 0.13 * R], 0.03, s.body, o(0.02, 'rock', 0.02));
    k.slab(h, P(0.24, 0.05, 0), [0.06 * R, 0.035 * R, 0.17 * R], 0.01, '#1a1614', { ...o(0.02, 'rock'), cut: true });
    for (const sd of SIDES) k.eye(h, P(0.2, 0.05, sd * 0.09), 0.035 * R, s.glow);
    for (const sd of SIDES) k.horn(h, P(0, 0.22, sd * 0.16), P(-0.12, 0.42, sd * 0.2), 0.06 * R, tint(s.body, -0.2), [0, 0, 0], 'rock', 3);
    return;
  }
  const c = skull ? blend(BONE, '#ffffff', 0.12) : skin, kd: Kind = skull ? 'bone' : fk;
  // Cranium, brow, cheekbones, nose.
  k.ell(h, P(-0.025, 0.07, 0), [0.185 * R, 0.17 * R, 0.15 * R], c, o(0.05, kd));
  k.ell(h, P(0.06, -0.02, 0), [0.115 * R, 0.13 * R, 0.112 * R], c, o(0.06, kd));
  for (const sd of SIDES) {
    k.ell(h, P(0.135, 0.075, sd * 0.055), [0.035 * R, 0.025 * R, 0.055 * R], c, o(0.03, kd));
    k.ell(h, P(0.105, -0.015, sd * 0.088), [0.045 * R, 0.03 * R, 0.035 * R], c, o(0.03, kd));
    if (skull) k.ell(h, P(0.155, 0.03, sd * 0.062), [0.06 * R, 0.043 * R, 0.043 * R], '#120c08', { ...o(0.012, 'bone'), cut: true });
    else k.ell(h, P(0.155, 0.035, sd * 0.055), [0.03 * R, 0.022 * R, 0.032 * R], blend(skin, '#1a100c', 0.6), { ...o(0.02), cut: true });
    if (!skull) k.ell(h, P(-0.02, 0.01, sd * 0.15), [0.035 * R, 0.05 * R, 0.018 * R], c, o(0.015, kd));
    const lit = s.zombie || skull || s.armor === 'chrome' || hulk || s.head === 'horned';
    k.eye(h, P(skull ? 0.115 : 0.137, 0.033, sd * 0.057), (skull ? 0.026 : 0.02) * R, lit ? s.glow : '#0c0a08');
  }
  if (skull) k.ell(h, P(0.17, -0.05, 0), [0.04 * R, 0.035 * R, 0.022 * R], '#120c08', { ...o(0.01, 'bone'), cut: true });
  else k.limb(h, P(0.155, 0.045, 0), P(0.19, -0.03, 0), 0.016 * R, 0.026 * R, c, o(0.02, kd));
  // The jaw hangs on its own joint; teeth top and bottom.
  if (s.zombie || skull || hulk) k.slab(h, P(0.13, -0.115, 0), [0.05 * R, 0.022 * R, 0.055 * R], 0.01, '#2a0808', { ...o(0.012), cut: true });
  k.slab(j, P(0.07, -0.155, 0), [0.1 * R, 0.035 * R, 0.082 * R], 0.03 * R, c, o(0.03, kd));
  k.ell(j, P(0.145, -0.16, 0), [0.04 * R, 0.035 * R, 0.05 * R], c, o(0.02, kd));
  if (s.zombie || skull || hulk) {
    teeth(k, h, hulk ? 6 : 7, (u) => P(0.165 - Math.abs(u) * 0.05, -0.085, u * 0.06), [0.005 * R, -0.034 * R, 0], 0.011 * R);
    teeth(k, j, hulk ? 5 : 6, (u) => P(0.165 - Math.abs(u) * 0.05, -0.13, u * 0.055), [0.005 * R, (hulk ? 0.055 : 0.03) * R, 0], 0.011 * R);
  }
  if (hulk && !skull) for (const sd of SIDES) k.horn(j, P(0.14, -0.13, sd * 0.07), P(0.2, 0.02, sd * 0.1), 0.024 * R, TOOTH, [0.05 * R, 0, 0], 'bone', 4);
  switch (s.head) {
    case 'helmet':
      k.ell(h, P(-0.02, 0.1, 0), [0.215 * R, 0.17 * R, 0.185 * R], s.accent, o(0.01, 'paint'));
      k.slab(h, P(0.02, 0.055, 0), [0.21 * R, 0.022 * R, 0.19 * R], 0.02, s.accent, o(0.02, 'paint'));
      k.block(h, P(0.17, 0.1, 0), [0.035, 0.035, 0.1], '#1c1f22', 'rubber').ball(h, P(0.2, 0.1, 0.05), [0.02, 0.028, 0.034], '#ffb648', 'glass').ball(h, P(0.2, 0.1, -0.05), [0.02, 0.028, 0.034], '#ffb648', 'glass');
      for (const sd of SIDES) k.block(h, P(0, -0.02, sd * 0.175), [0.05, 0.09, 0.015], LEATHER, 'leather');
      break;
    case 'visor':
      k.ell(h, P(-0.01, 0.05, 0), [0.21 * R, 0.21 * R, 0.175 * R], s.accent, o(0.015, 'metal'));
      k.slab(h, P(0.09, -0.09, 0), [0.11 * R, 0.08 * R, 0.12 * R], 0.04, tint(s.accent, -0.35), o(0.02, 'metal'));
      k.slab(h, P(0.2, 0.05, 0), [0.05 * R, 0.035 * R, 0.17 * R], 0.01, '#0a0c10', { ...o(0.01, 'metal'), cut: true });
      k.block(h, P(0.158, 0.05, 0), [0.012 * R, 0.022 * R, 0.13 * R], s.glow, 'glow');
      for (const sd of SIDES) k.rod(h, P(-0.03, 0.03, sd * 0.17), P(-0.03, 0.03, sd * 0.2), 0.06 * R, 0.05 * R, IRON).rod(h, P(-0.05, 0.05, sd * 0.19), P(-0.09, 0.42, sd * 0.2), 0.008, 0.004, STEEL);
      break;
    case 'gasmask':
      k.ell(h, P(0.1, -0.035, 0), [0.105 * R, 0.12 * R, 0.12 * R], '#24241f', o(0.02, 'rubber'));
      k.rod(h, P(0.16, -0.09, 0), P(0.29, -0.13, 0), 0.055, 0.062, '#4a4f3a', 'paint').rod(h, P(0.29, -0.13, 0), P(0.3, -0.132, 0), 0.045, 0.045, '#111', 'rubber');
      for (const sd of SIDES) k.rod(h, P(0.13, 0.035, sd * 0.06), P(0.185, 0.035, sd * 0.066), 0.048, 0.046, IRON).ball(h, P(0.187, 0.035, sd * 0.066), [0.012, 0.038, 0.038], '#ffb040', 'glow');
      k.ell(h, P(-0.06, 0.12, 0), [0.19 * R, 0.14 * R, 0.17 * R], s.dark, o(0.02, 'cloth', 0.015));
      break;
    case 'mohawk':
      for (let q = 0; q < 7; q++) k.horn(h, P(0.09 - q * 0.05, 0.2 + Math.sin(q * 0.5) * 0.03, 0), P(0.06 - q * 0.075, 0.43 - Math.abs(q - 2) * 0.025, 0), 0.03, i % 2 ? '#c8281c' : '#d63a1e', [0, 0, 0], 'fur', 2);
      for (const sd of SIDES) k.rod(h, P(0.11, 0.05, sd * 0.055), P(0.165, 0.05, sd * 0.06), 0.042, 0.042, IRON, 'metal', 10).ball(h, P(0.166, 0.05, sd * 0.06), [0.01, 0.034, 0.034], '#7a2a10', 'glass');
      k.slab(h, P(0.02, 0.05, 0), [0.15, 0.018, 0.16], 0.01, LEATHER, o(0.005, 'leather'));
      break;
    case 'horned':
      for (const sd of SIDES) k.horn(h, P(-0.01, 0.17, sd * 0.11), P(0.17, 0.5, sd * 0.36), 0.075 * R, HORN, [-0.12 * R, 0.02 * R, sd * 0.13 * R], 'bone', 9);
      k.slab(h, P(0.12, 0.13, 0), [0.07 * R, 0.035 * R, 0.13 * R], 0.03, c, o(0.03, kd));
      break;
    case 'crown':
      k.ring(h, P(-0.02, 0.17, 0), 0.165 * R, 0.022 * R, [0.1, 1, 0], '#d9a520', 'gold');
      for (let q = 0; q < 8; q++) {
        const a = (q / 8) * TAU;
        k.horn(h, P(-0.02 + Math.cos(a) * 0.165, 0.17, Math.sin(a) * 0.165), P(-0.02 + Math.cos(a) * 0.19, 0.17 + (q % 2 ? 0.14 : 0.24), Math.sin(a) * 0.19), 0.028, '#d9a520', [0, 0, 0], 'gold', 2);
      }
      k.ball(h, P(0.16, 0.18, 0), 0.03, s.glow, 'glow', 8);
      break;
    default:
      // Thin hair left on the dead; stubble on the living.
      if (s.zombie && !hulk) k.ell(h, P(-0.08, 0.14, 0.02), [0.15 * R, 0.11 * R, 0.14 * R], '#2a2018', { ...o(0.05, 'fur', 0.02) });
  }
  if (fk === 'fur') for (const sd of SIDES) k.ell(h, P(0.03, -0.14, sd * 0.1), [0.12 * R, 0.12 * R, 0.07 * R], blend(skin, '#ffffff', 0.25), o(0.08, 'fur', 0.03));
}

/** A living face: brow, cheeks, nose, lips, ears and eyes that look at you, under hair. */
export function face(k: Sculpt, s: Spec, hd: { h: number; j: number; x: number; y: number; z: number }, skin: string, own = false): void {
  const { h, j, x, z } = hd, y = hd.y + 0.13;
  const P = (a: number, b: number, c: number): V3 => [x + a, y + b, z + c];
  const o = (kk: number, kind: Kind = 'face'): { k: number; s: Kind } => ({ k: kk, s: kind });
  const lip = blend(skin, '#8a3a34', 0.45), dark = blend(skin, '#2a1510', 0.35), hair = s.hair ?? '#2a1c14';
  // (Neck and hair, for a body that hasn't its own.)
  if (!own) k.limb(h, P(-0.06, -0.32, 0), P(-0.03, -0.05, 0), 0.1, 0.092, skin, o(0.05));
  k.ell(h, P(-0.03, 0.08, 0), [0.178, 0.165, 0.142], skin, o(0.05)).ell(h, P(0.05, -0.02, 0), [0.108, 0.135, 0.106], skin, o(0.05)).ell(h, P(0.07, 0.1, 0), [0.075, 0.07, 0.108], skin, o(0.05));
  for (const sd of SIDES) {
    k.ell(h, P(0.112, 0.052, sd * 0.052), [0.03, 0.014, 0.045], skin, o(0.022)).ell(h, P(0.092, -0.022, sd * 0.072), [0.04, 0.026, 0.032], skin, o(0.03)).ell(h, P(0.137, 0.018, sd * 0.05), [0.022, 0.019, 0.03], blend(skin, dark, 0.3), { ...o(0.018), cut: true });
    k.ell(h, P(-0.02, 0.012, sd * 0.142), [0.028, 0.046, 0.014], skin, o(0.012)).ball(h, P(-0.008, 0.008, sd * 0.153), [0.012, 0.022, 0.006], dark, 'smooth', 7);
    k.tube(h, [P(0.158, 0.062, sd * 0.02), P(0.156, 0.073, sd * 0.052), P(0.126, 0.064, sd * 0.094)], 0.0095, 0.0045, hair, 'fur', 6);
    k.ball(h, P(0.113, 0.02, sd * 0.05), 0.0225, '#e8e2da', 'glass', 12).ball(h, P(0.1318, 0.02, sd * 0.05), [0.005, 0.0122, 0.0122], ['#3a2a1c', '#4a6a7a', '#4a5a36'][(hair.charCodeAt(2) + hair.charCodeAt(4)) % 3], 'glass', 9).ball(h, P(0.1352, 0.02, sd * 0.05), [0.003, 0.005, 0.005], '#050404', 'glass', 7);
    k.ell(h, P(0.121, 0.0352, sd * 0.05), [0.02, 0.0088, 0.028], skin, o(0.006));
    k.ell(h, P(0.158, -0.036, sd * 0.017), [0.017, 0.012, 0.012], skin, o(0.012));
  }
  k.limb(h, P(0.12, 0.045, 0), P(0.17, -0.028, 0), 0.0125, 0.0175, skin, o(0.02));
  k.ell(h, P(0.136, -0.073, 0), [0.025, 0.013, 0.038], lip, o(0.012)).ell(j, P(0.133, -0.097, 0), [0.025, 0.013, 0.032], lip, o(0.012)).tube(j, [P(0.138, -0.081, 0.04), P(0.159, -0.085, 0.017), P(0.159, -0.085, -0.017), P(0.138, -0.081, -0.04)], 0.0055, 0.0055, blend(lip, '#1a0806', 0.7), 'smooth', 5).ell(j, P(0.068, -0.108, 0), [0.08, 0.05, 0.078], skin, o(0.04)).ell(j, P(0.108, -0.132, 0), [0.034, 0.026, 0.038], skin, o(0.02));
  const H = (kk = 0.02): { k: number; s: Kind; n: number; f: number } => (own ? { k: 0.004, s: 'cloth', n: 0.0015, f: 30 } : { k: kk, s: 'fur', n: 0.004, f: 14 });
  const cut = s.cut ?? 'short';
  if (cut === 'beard' && own) k.ell(j, P(0.064, -0.122, 0), [0.091, 0.054, 0.09], hair, H()).ell(j, P(0.108, -0.142, 0), [0.044, 0.036, 0.047], hair, { ...H(), k: 0.02 }).ell(h, P(0.147, -0.057, 0), [0.017, 0.008, 0.042], hair, H());
  else if (cut === 'beard') k.ell(j, P(0.075, -0.13, 0), [0.092, 0.06, 0.092], hair, H(0.03)).ell(h, P(0.14, -0.06, 0), [0.02, 0.01, 0.045], hair, H(0.008));
  if (!own && cut !== 'bald' && s.head === 'human') {
    k.ell(h, P(-0.075, 0.125, 0), [0.18, 0.155, 0.156], hair, H(0.015));
    if (cut !== 'crop') k.ell(h, P(0.055, 0.2, 0.035), [0.085, 0.045, 0.1], hair, H(0.03));
    k.ell(h, P(-0.115, 0.02, 0), [0.1, 0.13, 0.12], hair, H(0.02));
    if (cut === 'bun') k.ell(h, P(-0.22, 0.12, 0), [0.07, 0.075, 0.075], hair, H(0.02));
    if (cut === 'long') k.ell(h, P(-0.13, -0.13, 0), [0.075, 0.2, 0.135], hair, H(0.05)).ell(h, P(-0.03, -0.1, 0.125), [0.05, 0.17, 0.028], hair, H(0.03)).ell(h, P(-0.03, -0.1, -0.125), [0.05, 0.17, 0.028], hair, H(0.03));
  }
  const up = (d: number): V3 => P(-0.03, 0.1 + d, 0);
  if (s.kit === 'soldier') k.ell(h, up(0.02), [0.215, 0.165, 0.182], blend(s.body, '#3a4030', 0.4), o(0.008, 'paint')).slab(h, P(0.13, 0.115, 0), [0.07, 0.01, 0.13], 0.008, blend(s.body, '#2a3024', 0.5), o(0.01, 'paint')).tube(h, [P(-0.02, 0.05, 0.17), P(0.05, -0.11, 0.1), P(0.08, -0.17, 0), P(0.05, -0.11, -0.1), P(-0.02, 0.05, -0.17)], 0.008, 0.008, LEATHER, 'leather').block(h, P(0.17, 0.17, 0), [0.02, 0.03, 0.055], IRON).ball(h, P(0.192, 0.17, 0.026), [0.01, 0.018, 0.018], '#40ffa0', 'glow', 8);
  if (s.kit === 'engineer') k.ell(h, up(0.05), [0.2, 0.13, 0.175], '#e0a020', o(0.008, 'paint')).rod(h, P(0.012, 0.1, 0), P(0.012, 0.114, 0), 0.232, 0.222, '#e0a020', 'paint', 30).limb(h, P(-0.2, 0.2, 0), P(0.12, 0.25, 0), 0.016, 0.016, '#c88a18', o(0.01, 'paint')).block(h, P(0.165, 0.16, 0), [0.018, 0.024, 0.03], IRON).ball(h, P(0.186, 0.16, 0), [0.008, 0.019, 0.019], '#fff0c0', 'glow', 8);
  if (s.kit === 'officer') k.rod(h, P(-0.03, 0.13, 0), P(-0.035, 0.2, 0), 0.166, 0.172, s.body, 'cloth', 26).rod(h, P(-0.035, 0.2, 0), P(-0.02, 0.255, 0), 0.215, 0.19, s.body, 'cloth', 26).slab(h, P(0.14, 0.125, 0), [0.08, 0.008, 0.115], 0.007, '#0e0f11', { ...o(0.006, 'chrome'), r: [0, 0, -0.25] }).ring(h, P(-0.032, 0.142, 0), 0.168, 0.008, [0, 1, 0], '#d9a520', 'gold').horn(h, P(0.14, 0.18, 0), P(0.155, 0.24, 0), 0.026, '#d9a520', [0, 0, 0], 'gold', 2);
  if (s.kit === 'cook') k.rod(h, P(-0.03, 0.12, 0), P(-0.035, 0.24, 0), 0.165, 0.17, '#e8e4dc', 'cloth', 22).ell(h, P(-0.04, 0.28, 0), [0.21, 0.09, 0.2], '#f0ece4', { k: 0.03, s: 'cloth', n: 0.02, f: 9 });
  if (s.kit === 'scientist') for (const sd of SIDES) k.ring(h, P(0.15, 0.02, sd * 0.05), 0.034, 0.004, [1, 0, sd * 0.15], '#1a1c20').tube(h, [P(0.145, 0.025, sd * 0.084), P(-0.02, 0.03, sd * 0.152)], 0.004, 0.004, '#1a1c20', 'metal', 4);
  if (s.kit === 'crew') k.tube(h, [P(-0.02, 0.05, 0.16), P(-0.04, 0.26, 0.09), P(-0.04, 0.26, -0.09), P(-0.02, 0.05, -0.16)], 0.012, 0.012, '#1c1e22', 'rubber', 6).rod(h, P(-0.015, 0.012, 0.135), P(-0.015, 0.012, 0.175), 0.045, 0.045, '#24272b', 'rubber', 12).rod(h, P(-0.015, 0.012, -0.135), P(-0.015, 0.012, -0.175), 0.045, 0.045, '#24272b', 'rubber', 12).tube(h, [P(-0.01, -0.01, 0.17), P(0.09, -0.08, 0.13), P(0.155, -0.09, 0.05)], 0.005, 0.005, '#24272b', 'rubber', 5).ball(h, P(0.157, -0.09, 0.045), 0.011, '#101214', 'rubber', 7);
}

/** A builder robot's head: a boiler plate drum, two lamps for eyes, a grille. */
function botHead(k: Sculpt, s: Spec, hd: { h: number; j: number; x: number; y: number; z: number }): void {
  const { h, x, z } = hd, y = hd.y + 0.12, P = (a: number, b: number, c: number): V3 => [x + a, y + b, z + c], B = '#b08a48';
  k.rod(h, P(-0.02, -0.26, 0), P(-0.02, -0.12, 0), 0.075, 0.075, IRON).slab(h, P(0, 0.03, 0), [0.17, 0.15, 0.15], 0.06, s.body, { k: 0.03, s: 'metal' }).ell(h, P(-0.01, 0.17, 0), [0.15, 0.07, 0.135], B, { k: 0.02, s: 'metal' });
  for (const sd of SIDES) k.rod(h, P(0.15, 0.06, sd * 0.065), P(0.2, 0.06, sd * 0.065), 0.05, 0.046, B).ball(h, P(0.2, 0.06, sd * 0.065), [0.012, 0.036, 0.036], s.glow, 'glow', 10).rod(h, P(0, 0.03, sd * 0.14), P(0, 0.03, sd * 0.19), 0.055, 0.045, B);
  for (let i = 0; i < 5; i++) k.block(h, P(0.172, -0.06, (i - 2) * 0.035), [0.006, 0.035, 0.008], '#101214');
  k.rod(h, P(-0.06, 0.22, 0.05), P(-0.07, 0.42, 0.06), 0.008, 0.004, STEEL, 'metal', 5).ball(h, P(-0.07, 0.43, 0.06), 0.016, s.glow, 'glow', 6);
}

/** What our own people wear to work. */
function uniform(k: Sculpt, s: Spec, f: Frame): void {
  const { chest, pel, top, T, W, hipY } = f, kit = s.kit!, acc = s.accent, c = s.body, cl = { k: 0.03, s: 'cloth' as const, n: 0.01, f: 7 };
  const el = f.arms.map((a) => k.bones[a.el]), sh = f.arms.map((a) => k.bones[a.sh]);
  if (kit === 'robot') {
    for (const sd of SIDES) k.slab(chest, [0.2, hipY + T * 0.72, sd * 0.19], [0.11, 0.2, 0.17], 0.05, s.body, { k: 0.03, s: 'metal' });
    k.rod(chest, [0.28, hipY + T * 0.5, 0], [0.34, hipY + T * 0.5, 0], 0.11, 0.1, '#b08a48').ball(chest, [0.345, hipY + T * 0.5, 0], [0.012, 0.075, 0.075], s.glow, 'glow', 12).rod(chest, [-0.34, hipY + 0.35, 0], [-0.34, top - 0.05, 0], 0.17, 0.17, '#b08a48', 'metal', 18);
    for (const sd of SIDES) k.rod(chest, [-0.42, top - 0.1, sd * 0.1], [-0.46, top + 0.3, sd * 0.12], 0.035, 0.045, IRON).ball(f.arms[sd < 0 ? 0 : 1].el, [0, el[0].y, sd * f.shZ], 0.105, '#b08a48', 'metal', 10).ball(f.legs[sd < 0 ? 0 : 1].kn, [0.03, k.bones[f.legs[0].kn].y, sd * f.hipZ], 0.12, '#b08a48', 'metal', 10);
    return;
  }
  // Collar, zip, belt and boots' worth of detail everyone has.
  k.ring(chest, [0, top + 0.09, 0], 0.125, 0.035, [0.3, 1, 0], tint(c, -0.15), 'cloth');
  k.ring(pel, [0, hipY + 0.14, 0], 0.27, 0.032, [0, 1, 0], '#2a2018', 'leather').block(pel, [0.27, hipY + 0.14, 0], [0.012, 0.035, 0.045], '#b8a060', 'chrome');
  f.arms.forEach((a, i) => k.ring(a.sh, [0, sh[i].y - 0.24, SIDES[i] * f.shZ], 0.103, 0.013, [0, 1, 0], acc, 'cloth'));
  // A long coat: open at the neck and down the front, its skirts to the knee.
  const coat = (col: string, len: number, under: string): void => {
    k.limb(pel, [-0.04, hipY + 0.34, 0], [-0.07, hipY - len, 0], 0.27, 0.36, col, { ...cl, k: 0.08, n: 0.02 }).ell(pel, [0.4, hipY - len * 0.7, 0], [0.32, len + 0.2, 0.1], col, { ...cl, cut: true }).ell(pel, [0, hipY - len - 0.28, 0], [0.6, 0.36, 0.6], '#14110e', { k: 0.02, s: 'cloth', cut: true });
    k.ell(chest, [0.27, top - 0.06, 0], [0.16, 0.26, 0.085], under, { k: 0.02, s: 'cloth', paint: true });
    for (const sd of SIDES) k.plate(chest, [[0.17, top + 0.1, sd * 0.1], [0.12, top + 0.06, sd * 0.2], [0.29, top - 0.13, sd * 0.17], [0.305, top - 0.32, sd * 0.045]], 0.03, tint(col, -0.12), 'cloth');
    k.tube(chest, [[0.3, top - 0.32, 0.02], [0.29, hipY + T * 0.45, 0.02], [0.25, hipY + 0.12, 0.03]], 0.008, 0.008, tint(col, -0.4), 'cloth', 4);
  };
  if (kit === 'medic' || kit === 'scientist') {
    coat('#d8d8d0', 0.5, c);
    if (kit === 'medic') k.block(chest, [0.285, hipY + T * 0.74, -0.18], [0.012, 0.05, 0.016], '#d02828', 'paint').block(chest, [0.285, hipY + T * 0.74, -0.18], [0.012, 0.016, 0.05], '#d02828', 'paint').tube(chest, [[0.1, top + 0.1, -0.13], [0.33, hipY + T * 0.82, -0.06], [0.35, hipY + T * 0.62, 0.02], [0.33, hipY + T * 0.8, 0.07], [0.1, top + 0.1, 0.13]], 0.012, 0.012, '#1c1e22', 'rubber', 6).block(pel, [0.02, hipY, 0.36], [0.12, 0.11, 0.05], '#d8d4c8', 'cloth').block(pel, [0.02, hipY, 0.415], [0.045, 0.014, 0.006], '#d02828').block(pel, [0.02, hipY, 0.415], [0.014, 0.045, 0.006], '#d02828');
    else for (let i = 0; i < 3; i++) k.rod(chest, [0.29, hipY + T * 0.66, -0.2 + i * 0.03], [0.29, hipY + T * 0.78, -0.2 + i * 0.03], 0.007, 0.007, ['#3060c0', '#c03030', '#202020'][i], 'paint', 6);
  } else if (kit === 'officer') {
    coat(c, 0.5, '#c8c4b8');
    for (const sd of SIDES) {
      k.block(chest, [-0.01, top + 0.03, sd * (f.shZ - 0.06)], [0.075, 0.02, 0.1], '#d9a520', 'gold', [sd * 0.3, 0, 0]);
      for (let i = 0; i < 4; i++) k.ball(chest, [0.3 - (i === 0 ? 0.03 : 0), hipY + T * (0.36 + i * 0.11), sd * 0.085], 0.018, '#d9a520', 'gold', 8);
    }
    for (let i = 0; i < 6; i++) k.block(chest, [0.3, hipY + T * (0.74 + (i > 2 ? 0.06 : 0)), -0.24 + (i % 3) * 0.045], [0.008, 0.024, 0.02], ['#c03030', '#3060c0', '#d9a520', '#30a050', '#c0c0c0', '#8030a0'][i], 'cloth');
  } else if (kit === 'soldier') {
    k.slab(chest, [0.13, hipY + T * 0.66, 0], [0.17, 0.27, W * 0.72], 0.07, blend(c, '#2e3426', 0.55), cl).slab(chest, [-0.15, hipY + T * 0.66, 0], [0.14, 0.28, W * 0.72], 0.07, blend(c, '#2e3426', 0.55), cl);
    for (let i = 0; i < 4; i++) k.block(chest, [0.32, hipY + T * 0.44, -0.225 + i * 0.15], [0.04, 0.085, 0.06], blend(c, '#4a4a34', 0.5), 'cloth');
    k.slab(chest, [-0.36, hipY + T * 0.64, 0], [0.11, 0.26, 0.23], 0.06, blend(c, '#4a4a34', 0.5), cl).rod(chest, [-0.35, top - 0.02, -0.24], [-0.35, top - 0.02, 0.24], 0.07, 0.07, '#7a7a5a', 'cloth').block(chest, [0.31, top - 0.14, -0.22], [0.03, 0.06, 0.035], '#17191c').rod(chest, [0.3, top - 0.09, -0.22], [0.29, top + 0.16, -0.24], 0.006, 0.004, '#17191c', 'metal', 5);
    f.arms.forEach((a, i) => k.slab(a.sh, [0, sh[i].y + 0.02, SIDES[i] * (f.shZ + 0.05)], [0.14, 0.12, 0.08], 0.06, blend(c, '#2e3426', 0.55), cl).ell(a.el, [-0.05, el[i].y, SIDES[i] * f.shZ], [0.06, 0.08, 0.085], '#1c1e20', { k: 0.02, s: 'rubber' }));
    for (const l of f.legs) k.slab(l.kn, [0.085, k.bones[l.kn].y, k.bones[l.kn].z], [0.04, 0.09, 0.08], 0.03, '#1c1e20', { k: 0.02, s: 'rubber' }).block(l.hip, [0.0, k.bones[l.hip].y - 0.3, k.bones[l.hip].z * 1.72], [0.08, 0.1, 0.04], blend(c, '#4a4a34', 0.5), 'cloth');
  } else if (kit === 'cook') {
    k.plate(chest, [[0.31, top - 0.12, -0.16], [0.31, top - 0.12, 0.16], [0.36, hipY + 0.2, 0.32], [0.36, hipY + 0.2, -0.32]], 0.03, '#e8e4dc', 'cloth').plate(pel, [[0.31, hipY + 0.16, -0.32], [0.31, hipY + 0.16, 0.32], [0.3, hipY - 0.62, 0.3], [0.3, hipY - 0.62, -0.3]], 0.03, '#e0dcd2', 'cloth');
  } else {
    // Coveralls: straps, chest pockets, tools on the belt; the engineers in orange vests with bright bands.
    const vest = kit === 'engineer' ? '#d8641c' : tint(c, -0.18);
    if (kit === 'engineer') {
      const pt = { k: 0.012, s: 'cloth' as const, paint: true };
      k.slab(chest, [0, hipY + T * 0.66, 0], [0.6, T * 0.37, 0.6], 0.02, vest, pt).ell(chest, [0.3, top - 0.02, 0], [0.2, 0.3, 0.1], c, pt);
      for (const y of [0.42, 0.62]) k.slab(chest, [0, hipY + T * y, 0], [0.6, 0.024, 0.6], 0.01, '#e8f0a0', { ...pt, s: 'smooth' });
      for (const sd of SIDES) k.slab(chest, [0, hipY + T * 0.8, sd * 0.2], [0.6, T * 0.17, 0.022], 0.01, '#e8f0a0', { ...pt, s: 'smooth' });
    } else for (const sd of SIDES) k.tube(chest, [[0.27, hipY + 0.32, sd * 0.2], [0.33, hipY + T * 0.72, sd * 0.19], [0.12, top + 0.075, sd * 0.2], [-0.2, top - 0.05, sd * 0.19], [-0.26, hipY + 0.3, sd * 0.12]], 0.022, 0.022, vest, 'cloth', 6).block(chest, [0.33, hipY + T * 0.68, sd * 0.2], [0.02, 0.065, 0.07], vest, 'cloth');
    k.block(pel, [0.1, hipY + 0.02, -0.33], [0.1, 0.1, 0.04], LEATHER, 'leather').rod(pel, [0.14, hipY + 0.2, -0.345], [0.14, hipY - 0.16, -0.345], 0.016, 0.022, '#c03020', 'paint', 8).rod(pel, [0.06, hipY + 0.22, -0.345], [0.06, hipY - 0.1, -0.345], 0.014, 0.014, STEEL, 'chrome', 6).block(pel, [0.05, hipY + 0.02, 0.33], [0.09, 0.08, 0.045], blend(LEATHER, '#6a5a3a', 0.4), 'leather');
  }
}

/** What it wears and what's been done to it. */
function dress(k: Sculpt, s: Spec, f: Frame, hulk: boolean, stone: boolean, chrome: boolean, clothed: boolean): void {
  const { chest, pel, top, T, W, hipY } = f, D = hulk ? 0.62 : 0.25;
  const acc = s.accent;
  if (s.robe) {
    // A heavy robe to the ground, folded, split at the front, its hem in rags.
    const c = s.body;
    k.limb(pel, [-0.03, hipY + 0.3, 0], [-0.08, 0.24, 0], 0.3, 0.6, c, { k: 0.12, s: 'cloth', n: 0.03, f: 4 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      k.limb(pel, [Math.cos(a) * 0.32, hipY - 0.05, Math.sin(a) * 0.32], [-0.06 + Math.cos(a) * 0.66, 0.14, Math.sin(a) * 0.66], 0.03, 0.09, i % 2 ? c : tint(c, -0.15), { k: 0.05, s: 'cloth' });
    }
    k.ell(pel, [0, -0.28, 0], [0.9, 0.42, 0.9], '#0a080c', { k: 0.03, cut: true, s: 'cloth' });
    k.ell(chest, [0, hipY + T * 0.6, 0], [0.27, T * 0.42, 0.4], c, { k: 0.1, s: 'cloth', n: 0.02, f: 5 });
    k.ring(pel, [0, hipY + 0.18, 0], 0.33, 0.035, [0.05, 1, 0], '#8a6a2a', 'gold').ball(pel, [0.34, hipY + 0.17, 0], 0.06, s.glow, 'glow', 8);
    k.ring(chest, [0.02, top - 0.02, 0], 0.27, 0.05, [0.25, 1, 0], '#8a6a2a', 'gold');
    for (let i = 0; i < 2; i++) {
      const a = f.arms[i], z = SIDES[i] * f.shZ, y = k.bones[a.el].y;
      k.limb(a.el, [0, y + 0.1, z], [0, y - f.lf * 0.72, z], 0.11, 0.21, c, { k: 0.05, s: 'cloth', n: 0.015, f: 6 }).ell(a.el, [0, y - f.lf * 0.86, z], [0.17, 0.15, 0.17], '#0a080c', { k: 0.02, cut: true, s: 'cloth' });
      k.block(chest, [-0.02, top + 0.03, SIDES[i] * f.shZ], [0.17, 0.035, 0.14], '#2a2430', 'metal', [SIDES[i] * 0.3, 0, 0]).horn(chest, [-0.02, top + 0.05, SIDES[i] * (f.shZ + 0.06)], [-0.06, top + 0.42, SIDES[i] * (f.shZ + 0.2)], 0.05, BONE);
    }
  }
  if (s.zombie) {
    // Wounds: torn cloth over raw flesh, a rib or two showing, blood down the front.
    const at: V3[] = [[D * 0.9, hipY + T * 0.5, W * 0.35], [D * 0.5, hipY + T * 0.8, -W * 0.7], [-D * 0.85, hipY + T * 0.6, W * 0.2]];
    at.forEach((p, i) => k.ell(chest, p, [0.13 * (hulk ? 2.2 : 1), 0.15 * (hulk ? 2 : 1), 0.12 * (hulk ? 2.2 : 1)], i ? GORE : '#8a1c14', { k: 0.05, s: 'flesh', paint: true }));
    k.ell(chest, [D * 1.15, hipY + T * 0.46, W * 0.36], [D * 0.42, 0.13 * (hulk ? 2 : 1), 0.12 * (hulk ? 2 : 1)], GORE, { k: 0.03, s: 'flesh', cut: true });
    for (let i = 0; i < 3; i++) k.horn(chest, [D * 0.62, hipY + T * (0.4 + i * 0.07), W * 0.1], [D * 0.8, hipY + T * (0.38 + i * 0.07), W * 0.62], hulk ? 0.045 : 0.022, BONE, [D * 0.45, 0, 0], 'bone', 5);
    for (const a of f.arms) k.ell(a.el, [0.02, k.bones[a.el].y - f.lf * 0.7, k.bones[a.el].z], [0.1, 0.16, 0.1].map((v) => v * (hulk ? 2 : 1)) as unknown as V3, GORE, { k: 0.05, s: 'flesh', paint: true });
    if (hulk) for (let i = 0; i < 14; i++) {
      // Boils and growths.
      const a = i * 2.4, y = hipY + T * (0.25 + ((i * 0.37) % 0.75));
      k.ell(chest, [Math.cos(a) * D * 1.12, y, Math.sin(a) * W * 0.92], 0.07 + ((i * 3) % 4) * 0.025, i % 3 ? blend(s.skin, '#b8b060', 0.5) : '#9ab040', { k: 0.06, s: 'flesh' });
    }
    if (clothed) for (const l of f.legs) k.ell(l.kn, [0.05, k.bones[l.kn].y - 0.05, k.bones[l.kn].z], [0.09, 0.14, 0.1], s.skin, { k: 0.04, s: 'skin', paint: true });
  }
  if (s.kit) uniform(k, s, f);
  else if (clothed && !s.zombie && !chrome && !s.robe) {
    // A raider's kit: straps, pouches, a rag at the neck, scrap on the shoulder, knee plates.
    k.limb(chest, [0.24, top - 0.05, -W * 0.7], [0.27, hipY + 0.2, W * 0.75], 0.045, 0.045, LEATHER, { k: 0.02, s: 'leather' }).limb(chest, [-0.24, top - 0.05, -W * 0.7], [-0.24, hipY + 0.2, W * 0.75], 0.045, 0.045, LEATHER, { k: 0.02, s: 'leather' });
    k.ring(pel, [0, hipY + 0.14, 0], 0.27, 0.04, [0, 1, 0], LEATHER, 'leather').block(pel, [0.27, hipY + 0.14, 0], [0.02, 0.045, 0.06], STEEL);
    for (const z of [-0.26, -0.1, 0.24]) k.block(pel, [z < 0 ? 0.24 : 0.12, hipY + 0.06, z], [0.05, 0.08, 0.055], blend(LEATHER, '#6a5a3a', 0.4), 'leather');
    k.ell(chest, [0.03, top + 0.08, 0], [0.18, 0.09, 0.19], acc, { k: 0.04, s: 'cloth', n: 0.02, f: 8 });
    k.slab(chest, [-0.32, hipY + T * 0.62, 0], [0.11, 0.25, 0.2], 0.05, blend(acc, s.dark, 0.4), { k: 0.02, s: 'cloth', n: 0.015, f: 7 }).rod(chest, [-0.3, hipY + T * 0.95, -0.26], [-0.3, hipY + T * 0.95, 0.26], 0.075, 0.075, '#7a6a4a', 'cloth');
    const sy = k.bones[f.arms[0].sh].y, z = SIDES[0] * f.shZ;
    k.ring(f.arms[0].sh, [0, sy, z - 0.05], 0.14, 0.055, [0, 0.35, -1], RUBBER, 'rubber');
    for (let i = 0; i < 5; i++) k.horn(f.arms[0].sh, [Math.cos(i * 1.25) * 0.13, sy + 0.05 + Math.sin(i * 1.25) * 0.12, z - 0.1], [Math.cos(i * 1.25) * 0.2, sy + 0.08 + Math.sin(i * 1.25) * 0.2, z - 0.24], 0.025, STEEL, [0, 0, 0], 'metal', 2);
    k.block(f.arms[1].sh, [0, sy + 0.03, -z], [0.14, 0.03, 0.1], '#7a4a2c', 'paint', [-0.5, 0, 0]);
    for (const l of f.legs) k.block(l.kn, [0.1, k.bones[l.kn].y, k.bones[l.kn].z], [0.022, 0.09, 0.07], RUST_, 'paint', [0, 0, 0.1]);
  }
  if (chrome) {
    // Plate over an undersuit, lit seams.
    const m = hulk ? 1.7 : 1;
    for (const sd of SIDES) {
      k.slab(chest, [D * 0.75, hipY + T * 0.74, sd * W * 0.44], [D * 0.42, T * 0.17, W * 0.42], 0.05 * m, s.body, { k: 0.03, s: 'metal', r: [0, sd * -0.28, 0.12] });
      k.slab(chest, [-D * 0.8, hipY + T * 0.72, sd * W * 0.42], [D * 0.35, T * 0.22, W * 0.36], 0.05 * m, s.body, { k: 0.03, s: 'metal', r: [0, sd * 0.25, 0] });
      k.slab(chest, [D * 0.65, hipY + T * 0.4, sd * 0.1 * m], [D * 0.35, 0.09 * m, 0.085 * m], 0.03, acc, { k: 0.03, s: 'metal' });
    }
    k.rod(chest, [D * 0.95, hipY + T * 0.72, 0], [D * 1.16, hipY + T * 0.72, 0], 0.075 * m, 0.06 * m, IRON).ball(chest, [D * 1.16, hipY + T * 0.72, 0], [0.02, 0.05 * m, 0.05 * m], s.glow, 'glow');
    k.block(chest, [-D * 1.2, hipY + T * 0.7, 0], [0.09 * m, 0.24 * m, 0.17 * m], IRON).block(chest, [-D * 1.2 - 0.09 * m, hipY + T * 0.7, 0], [0.012, 0.16 * m, 0.03 * m], s.glow, 'glow');
    f.arms.forEach((a, i) => {
      const z = SIDES[i] * f.shZ, y = k.bones[a.sh].y, ey = k.bones[a.el].y;
      k.slab(a.sh, [0, y + 0.03 * m, z + SIDES[i] * 0.05 * m], [0.17 * m, 0.13 * m, 0.1 * m], 0.06 * m, s.body, { k: 0.03, s: 'metal' });
      k.block(a.sh, [0, y + 0.1 * m, z + SIDES[i] * 0.14 * m], [0.1 * m, 0.012, 0.012], s.glow, 'glow');
      k.limb(a.el, [0.01, ey - 0.08, z], [0.01, ey - f.lf + 0.12, z], 0.1 * m, 0.075 * m, acc, { k: 0.03, s: 'metal' });
    });
    for (const l of f.legs) {
      const z = k.bones[l.hip].z, y = k.bones[l.hip].y, ky = k.bones[l.kn].y;
      k.slab(l.hip, [0.07 * m, y - f.lt * 0.45, z], [0.09 * m, f.lt * 0.32, 0.105 * m], 0.05 * m, s.body, { k: 0.03, s: 'metal' });
      k.slab(l.kn, [0.07 * m, ky - f.ls * 0.45, z], [0.075 * m, f.ls * 0.36, 0.085 * m], 0.04 * m, s.body, { k: 0.03, s: 'metal' }).ball(l.kn, [0.12 * m, ky, z], 0.06 * m, acc, 'metal');
    }
  }
  if (s.armor === 'heavy') {
    // Welded scrap: a breastplate with rivets, slab pauldrons, a skirt of plates and chain.
    for (const sd of SIDES) {
      k.block(chest, [D * 1.1, hipY + T * 0.7, sd * W * 0.36], [0.05, T * 0.24, W * 0.36], sd < 0 ? acc : '#7a4a2c', 'paint', [0, sd * -0.42, 0.14]);
      for (let i = 0; i < 4; i++) k.ball(chest, [D * 1.2 - (i % 2) * 0.04, hipY + T * (0.55 + (i >> 1) * 0.28), sd * W * (0.14 + (i % 2) * 0.42)], 0.035, STEEL, 'metal', 6);
      for (let i = 0; i < 3; i++) k.block(pel, [D * 0.85 - i * D * 0.75, hipY - 0.22, sd * W * 0.72], [0.17, 0.26, 0.04], i % 2 ? acc : IRON, 'paint', [sd * 0.2, sd * (i - 1) * 0.5, 0]);
    }
    f.arms.forEach((a, i) => {
      const sd = SIDES[i], y = k.bones[a.sh].y, z = sd * f.shZ;
      for (let q = 0; q < 3; q++) k.block(a.sh, [0, y + 0.3 - q * 0.17, z + sd * (0.12 + q * 0.13)], [0.36 - q * 0.04, 0.045, 0.2], q % 2 ? '#7a4a2c' : acc, 'paint', [sd * (0.45 + q * 0.28), 0, 0]);
      k.limb(a.el, [0, k.bones[a.el].y - f.lf * 0.35, z], [0, k.bones[a.el].y - f.lf * 0.85, z], 0.21, 0.17, IRON, { k: 0.02, s: 'metal' });
    });
  }
  if (stone) {
    // Slabs grown together, moss in the joints, runes lit from inside.
    for (const sd of SIDES) {
      k.slab(chest, [-0.05, top - 0.04, sd * W * 0.95], [0.4, 0.22, 0.32], 0.07, s.body, { k: 0.05, s: 'rock', n: 0.05, f: 3, r: [sd * 0.35, 0, 0] });
      k.slab(chest, [D * 0.6, hipY + T * 0.7, sd * W * 0.4], [0.24, 0.3, 0.32], 0.05, tint(s.body, 0.08), { k: 0.03, s: 'rock', n: 0.04, f: 3, r: [0, sd * -0.3, 0.1] });
      for (let i = 0; i < 3; i++) k.block(chest, [D * 0.98 + 0.05, hipY + T * (0.55 + i * 0.13), sd * W * (0.3 + (i % 2) * 0.12)], [0.02, 0.045, 0.02], s.glow, 'glow', [0, 0, i]);
      const a = f.arms[sd < 0 ? 0 : 1];
      k.slab(a.el, [0, k.bones[a.el].y - f.lf * 0.55, sd * f.shZ], [0.26, f.lf * 0.38, 0.25], 0.06, tint(s.body, -0.08), { k: 0.04, s: 'rock', n: 0.05, f: 3 });
    }
    k.ell(chest, [D * 0.95, hipY + T * 0.48, 0], [0.1, 0.12, 0.12], s.glow, { k: 0.05, s: 'glow' });
    k.ell(chest, [-0.2, top + 0.12, 0.1], [0.5, 0.2, 0.7], '#5a6a34', { k: 0.1, s: 'fur', paint: true });
  }
  if (s.spikes) for (const sd of SIDES) for (let i = 0; i < 4; i++) {
    const a = f.arms[sd < 0 ? 0 : 1], y = k.bones[a.sh].y, m = hulk ? 1 : 0.5;
    k.horn(i < 3 ? a.sh : chest, i < 3 ? [(i - 1) * 0.2 * m, y + 0.2 * m, sd * (f.shZ + 0.08)] : [-D * 1.1, top - 0.1, sd * 0.3 * m], i < 3 ? [(i - 1) * 0.36 * m, y + 0.68 * m, sd * (f.shZ + 0.32 * m)] : [-D * 1.7, top + 0.35, sd * 0.42 * m], 0.085 * m, HORN, [0, 0, sd * 0.1 * m], 'bone', 5);
  }
  if (hulk && !stone && s.armor !== 'fur') {
    // A loincloth and a chain belt.
    k.ring(pel, [0, hipY + 0.16, 0], W * 0.72, 0.07, [0.1, 1, 0], IRON).block(pel, [W * 0.72, hipY + 0.16, 0], [0.05, 0.13, 0.15], acc, 'paint');
    k.plate(pel, [[W * 0.7, hipY + 0.1, -0.24], [W * 0.7, hipY + 0.1, 0.24], [W * 0.72, hipY - 0.5, 0.2], [W * 0.74, hipY - 0.75, 0], [W * 0.72, hipY - 0.46, -0.18]], 0.05, LEATHER, 'leather');
  }
}
const RUST_ = '#7a4a2c';

/** The weapon in its hand (and the shield on the other arm). Gives back the muzzle flash's joint. */
export function arm(k: Sculpt, s: Spec, R: { el: number; ha: number }, L: { el: number; ha: number }, hulk: boolean, shZ: number): number {
  const b = R.ha, B = k.bones[b], x = B.x + 0.05, y = B.y - (hulk ? 0.2 : 0.1), z = shZ, m = hulk ? 1.7 : 1;
  // Weapons hang down from the hand at rest: their "forward" is -Y.
  const P = (f: number, up: number, side = 0): V3 => [x + up * m, y - f * m, z + side * m];
  let flash = 0;
  const muzzle = (at: V3, r: number, col: string): void => {
    flash = k.bone(b, at[0], at[1], at[2]);
    k.ball(flash, at, [r * 0.8, r * 1.5, r * 0.8], col, 'glow', 8);
    for (let i = 0; i < 4; i++) k.horn(flash, at, [at[0] + Math.cos(i * 1.57) * r * 1.7, at[1] - r * 1.2, at[2] + Math.sin(i * 1.57) * r * 1.7], r * 0.4, col, [0, 0, 0], 'glow', 2);
  };
  switch (s.weapon) {
    case 'rifle':
      k.block(b, P(0.16, 0), [0.05 * m, 0.24 * m, 0.03 * m], '#2b2e33').rod(b, P(0.38, 0.02), P(0.82, 0.02), 0.02 * m, 0.018 * m, '#17191c').rod(b, P(0.76, 0.02), P(0.86, 0.02), 0.03 * m, 0.03 * m, '#24272b');
      k.block(b, P(0.42, -0.005), [0.035 * m, 0.13 * m, 0.032 * m], '#6a4a2a', 'wood').block(b, P(-0.2, -0.04), [0.05 * m, 0.13 * m, 0.028 * m], '#6a4a2a', 'wood', [0, 0, 0.12]);
      k.block(b, P(0.18, -0.13), [0.09 * m, 0.035 * m, 0.024 * m], '#1c1e21', 'metal', [0, 0, -0.25]).rod(b, P(0.06, 0.1), P(0.3, 0.1), 0.024 * m, 0.03 * m, '#101113').ball(b, P(0.31, 0.1), 0.022 * m, '#ff5030', 'glow', 6);
      muzzle(P(0.95, 0.02), 0.07 * m, '#ffd98a');
      break;
    case 'plasma':
      k.block(b, P(0.14, 0), [0.075, 0.26, 0.05], '#d7dde4', 'metal').block(b, P(0.42, 0.02), [0.05, 0.12, 0.045], '#3a424b').rod(b, P(0.5, 0.02), P(0.8, 0.02), 0.035, 0.028, '#20252b');
      for (let i = 0; i < 4; i++) k.ring(b, P(0.52 + i * 0.07, 0.02), 0.045, 0.01, [0, 1, 0], s.glow, 'glow');
      k.block(b, P(0.12, 0.08), [0.012, 0.16, 0.02], s.glow, 'glow').block(b, P(-0.18, -0.03), [0.05, 0.1, 0.035], '#3a424b');
      muzzle(P(0.88, 0.02), 0.08, s.glow);
      break;
    case 'rocket':
      k.rod(b, P(-0.45, 0.1), P(0.75, 0.1), 0.085, 0.085, '#4a5238', 'paint').rod(b, P(0.75, 0.1), P(0.86, 0.1), 0.085, 0.12, '#33382a', 'paint').rod(b, P(-0.45, 0.1), P(-0.58, 0.1), 0.085, 0.13, '#33382a', 'paint');
      k.horn(b, P(0.8, 0.1), P(1.08, 0.1), 0.085, '#b8341e', [0, 0, 0], 'paint', 3).block(b, P(0.1, 0), [0.05, 0.08, 0.03], '#1c1e21').block(b, P(0.3, 0.2, 0.05), [0.03, 0.07, 0.03], '#17191c');
      muzzle(P(-0.66, 0.1), 0.13, '#ffb050');
      break;
    case 'flamer':
      k.rod(b, P(-0.1, 0), P(0.75, 0), 0.035, 0.03, '#8a4a22', 'paint').rod(b, P(0.7, 0), P(0.86, 0), 0.055, 0.075, '#1c1e21').rod(b, P(0.1, -0.09), P(0.55, -0.09), 0.055, 0.055, '#a8301c', 'paint').ball(b, P(0.9, -0.04), 0.025, '#ff9030', 'glow', 6);
      muzzle(P(1.02, 0), 0.16, '#ff8a20');
      break;
    case 'cannon': {
      k.rod(b, P(-0.25, 0), P(0.5, 0), 0.2, 0.2, '#33373c').rod(b, P(0.5, 0), P(0.95, 0), 0.14, 0.13, '#24272b').rod(b, P(0.9, 0), P(1.02, 0), 0.18, 0.18, '#3c4147');
      for (let i = 0; i < 3; i++) k.ring(b, P(0.52 + i * 0.13, 0), 0.155 * m, 0.022 * m, [0, 1, 0], i === 1 ? s.glow : STEEL, i === 1 ? 'glow' : 'metal');
      k.block(b, P(0.1, 0.2), [0.08 * m, 0.24 * m, 0.1 * m], '#5a4a2a', 'paint').block(b, P(0, -0.24), [0.1 * m, 0.16 * m, 0.1 * m], '#1f2226');
      muzzle(P(1.16, 0), 0.2 * m, '#ffc060');
      break;
    }
    case 'blade':
      k.rod(b, P(-0.12, 0), P(0.16, 0), 0.026 * m, 0.026 * m, LEATHER, 'leather').block(b, P(0.17, 0), [0.11 * m, 0.02 * m, 0.03 * m], STEEL);
      k.plate(b, [P(0.18, -0.045), P(0.18, 0.05), P(0.75, 0.075), P(0.98, 0.02), P(1.08, -0.05), P(0.7, -0.05)], 0.028 * m, '#a8b0b8', 'metal');
      break;
    case 'axe':
      k.rod(b, P(-0.35, 0), P(0.95, 0), 0.032 * m, 0.032 * m, '#5a4028', 'wood');
      k.plate(b, [P(0.62, 0.03), P(0.52, 0.34), P(0.74, 0.42), P(0.98, 0.34), P(0.88, 0.03)], 0.05 * m, '#8e969e', 'metal').plate(b, [P(0.66, -0.03), P(0.6, -0.24), P(0.76, -0.3), P(0.92, -0.22), P(0.86, -0.03)], 0.05 * m, '#7a828a', 'metal');
      k.rod(b, P(0.62, 0), P(0.92, 0), 0.055 * m, 0.055 * m, IRON);
      break;
    case 'hammer':
      k.rod(b, P(-0.35, 0), P(0.85, 0), 0.036 * m, 0.036 * m, '#4a3a2a', 'wood').block(b, P(0.9, 0), [0.32 * m, 0.16 * m, 0.16 * m], '#565c63', 'metal', undefined, 0.25);
      for (const q of [-1, 1]) k.block(b, P(0.9, q * 0.3), [0.05 * m, 0.19 * m, 0.19 * m], '#7a4a2c', 'paint').block(b, P(0.9, q * 0.36), [0.012 * m, 0.1 * m, 0.1 * m], s.glow, 'glow');
      break;
    case 'staff':
      k.rod(b, P(-0.9, 0), P(1.05, 0), 0.026, 0.032, '#3a2a1c', 'wood');
      for (let i = 0; i < 3; i++) k.horn(b, P(-0.86, 0), [x + Math.cos(i * 2.1) * 0.1, y + 1.24, z + Math.sin(i * 2.1) * 0.1], 0.035, BONE, [Math.cos(i * 2.1) * 0.26, 0, Math.sin(i * 2.1) * 0.26], 'bone', 6);
      k.ball(b, P(-1.06, 0), 0.105, s.glow, 'glow', 12);
      break;
    case 'bow':
      k.horn(b, P(0, 0.02), P(0.62, -0.26), 0.032, '#5a4028', [0.16, -0.05, 0], 'wood', 6).horn(b, P(0, 0.02), P(-0.62, -0.26), 0.032, '#5a4028', [0.16, 0.05, 0], 'wood', 6).rod(b, P(0.6, -0.25), P(-0.6, -0.25), 0.005, 0.005, '#d8d0b0', 'cloth', 4);
      k.rod(b, P(0, -0.3), P(0, 0.35), 0.01, 0.01, '#8a7a5a', 'wood', 5).horn(b, P(0, 0.33), P(0, 0.45), 0.03, STEEL, [0, 0, 0], 'metal', 2);
      break;
    default:
  }
  if (s.shield) {
    // Laid so that it stands upright with the arm held across.
    const e = L.el, E = k.bones[e], q = -1.3, cs = Math.cos(q), sn = Math.sin(q);
    const at = (f: number, up: number, side = 0): V3 => [E.x + f * cs - up * sn, E.y - 0.5 + f * sn + up * cs, -shZ - 0.05 + side];
    const kd: Kind = s.armor === 'stone' ? 'rock' : 'metal', r: V3 = [0, 0, q];
    k.slab(e, at(0.4, 0), [0.1, 0.98, 0.62], 0.08, s.accent, { k: 0.02, s: kd, n: 0.03, f: 3, r });
    k.slab(e, at(0.5, 0), [0.04, 0.78, 0.44], 0.03, tint(s.accent, -0.35), { k: 0.02, s: kd, n: 0.02, r });
    k.block(e, at(0.56, 0), [0.02, 0.5, 0.04], s.glow, 'glow', r).block(e, at(0.56, 0.14), [0.02, 0.04, 0.26], s.glow, 'glow', r).block(e, at(0.2, 0), [0.12, 0.1, 0.1], IRON, 'metal', r);
  }
  return flash;
}
