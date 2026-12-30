import * as THREE from 'three';
import type { ManJoints } from './kit';
import type { Act } from './people';

/**
 * How our people move. Feet are planted where they stand and the legs reach for them; hands are put on what they work
 * at and the arms reach for that; the spine, shoulders and head share out every lean and turn. A walk is measured by
 * the ground it covers, so a foot that's down stays where it was put.
 *
 * In the model's own space: facing +X, up +Y, right +Z, 1.954 units to the metre.
 */
export const U = 1.954;
const TAU = Math.PI * 2;

/** A stride: where in it (0..1), how fast over the ground (m/s), and how much of a run it is (0..1). */
export interface Gait {
  phase: number;
  speed: number;
  run: number;
}
/** Where a hand goes: what its palm closes on (metres, from the feet), which way the fingers and the thumb point, how closed it is. */
export interface Hold {
  p: readonly [number, number, number];
  f: readonly [number, number, number];
  th: readonly [number, number, number];
  curl: Curl;
  /** Which way the elbow goes. */
  pole?: readonly [number, number, number];
  /** How far taken up (0..1). */
  k?: number;
}
export type Curl = 'loose' | 'fist' | 'flat' | 'type' | 'point' | 'pinch' | 'tool';
export interface Motion {
  look?: number;
  lookUp?: number;
  gait?: Gait;
  /** How high what they work at is (metres). */
  h?: number;
  /** For a crowd's loop: only what comes round again after LOOP seconds. */
  loop?: boolean;
  /** A hand's own business, over whatever else they do. */
  right?: Hold | null;
  left?: Hold | null;
  /** Bends the knees and leans the back (the player's landings, starts and stops). */
  dip?: number;
  /** The shoulders turned from the hips (radians), for going sideways while looking ahead. */
  twist?: number;
  lean?: number;
  roll?: number;
}

/** Metres to a whole stride (two steps) at a speed. */
export const strideOf = (v: number, run: number): number => (0.72 + 0.44 * v) * (1 - run) + (1.35 + 0.33 * v) * run;
/** Seconds each kind of work takes to come round (a walk: at an easy 1.45 m/s). */
export const LOOP: Partial<Record<Act, number>> = { walk: strideOf(1.45, 0) / 1.45, carry: strideOf(1.3, 0) / 1.3, jog: strideOf(2.9, 1) / 2.9, hammer: 1.1, punch: 1.6, wrench: 2.6, pump: 1.8, cook: 2.1, lift: 5.2, curl: 3.2, eat: 4.2, console: 3.6, talk: 3.4, weld: 2, drill: 1, tend: 3.6 };
export const loopOf = (a: Act): number => LOOP[a] ?? 4;
/** How far over the pump's handle is (radians), for whoever works it. */
export const pumpSwing = (t: number, id: number): number => Math.sin((t / LOOP.pump!) * TAU + id * 1.7) * 0.42;
/** Where the pump's handle hangs from, and its bar from there (metres, from who works it). */
export const PUMP = { x: 0.6, y: 0.75, bx: -0.14, by: 0.3 };

const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qh = new THREE.Quaternion(), qr = new THREE.Quaternion();
const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), vS = new THREE.Vector3(), vE = new THREE.Vector3(), vW = new THREE.Vector3(), vh = new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0), Y = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), E = new THREE.Euler();
const cl = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const ss = (a: number, b: number, x: number): number => {
  const t = cl((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Curls: first, middle and last joints of the fingers, how much more the little finger closes, the thumb across and bent. */
const CURL: Record<Curl, [number, number, number, number, number, number]> = {
  loose: [0.28, 0.42, 0.25, 0.22, 0.12, 0.2], fist: [1.42, 1.62, 0.9, 0.05, 0.95, 1.15], flat: [0.02, 0.06, 0.04, 0.02, -0.1, 0.05],
  type: [0.35, 0.72, 0.4, 0.1, 0.1, 0.25], point: [1.3, 1.5, 0.8, 0.05, 0.7, 0.6], pinch: [0.85, 0.8, 0.45, 0.3, 0.75, 0.35], tool: [1.12, 1.4, 0.75, 0.12, 0.8, 0.55],
};

interface Foot {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  toe: number;
}
/** Working room, used over and over: where the trunk is, and what each hand and foot was asked for. */
const T = { P: new THREE.Vector3(), Q: new THREE.Quaternion(), CP: new THREE.Vector3(), CQ: new THREE.Quaternion(), foot: [{ x: 0, y: 0, z: 0, pitch: 0, yaw: 0, toe: 0 }, { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, toe: 0 }] as [Foot, Foot], pole: [0, 0] };

/** Where a foot is through its stride, from under the hip: planted and carried back, then swung through. */
function step(o: Foot, ph: number, stride: number, duty: number, run: number, amp: number): void {
  ph -= Math.floor(ph);
  const TR = stride * duty, a0 = mix(0.36, 0.1, run) * amp, a1 = mix(0.95, 1.05, run) * amp;
  let x: number, pitch: number, lift = 0;
  if (ph < duty) {
    const s = ph / duty;
    x = TR * (0.5 - s);
    pitch = a0 * (1 - ss(0, 0.2, s)) - a1 * 0.82 * ss(mix(0.5, 0.42, run), 1.06, s) ** 1.25;
    o.toe = Math.max(0, -pitch) * 0.95;
  } else {
    const q = (ph - duty) / (1 - duty), m = -(1 - duty) / duty, qq = q * q, q3 = qq * q;
    x = TR * (-0.5 + (q3 - 2 * qq + q) * m + (3 * qq - 2 * q3) + (q3 - qq) * m);
    pitch = -a1 * 0.82 * (1 - ss(mix(0.08, 0.2, run), mix(0.55, 0.85, run), q)) + a0 * ss(0.5, 0.95, q) - 0.18 * run * Math.sin(q * Math.PI);
    lift = Math.sin(Math.min(1, q * mix(1.25, 1.12, run)) * Math.PI) ** 1.4 * mix(0.09, 0.5, run) * amp;
    o.toe = Math.max(0, -pitch) * 0.95 * (1 - ss(0, 0.35, q));
  }
  o.pitch = pitch;
  // It rolls over the heel, then over the ball.
  const px = pitch > 0 ? -0.12 : 0.22, py = pitch > 0 ? -0.17 : -0.12, c = Math.cos(pitch), s = Math.sin(pitch);
  o.x = x - TR * mix(0.1, 0.04, run) + 0.02 + px - (px * c - py * s);
  o.y = 0.17 + lift + py - (px * s + py * c);
}

/** Puts one bone so its rest direction lies along `d` with its hinge on `h` (both in the model's space). */
function aim(out: THREE.Quaternion, d: THREE.Vector3, h: THREE.Vector3, rest: THREE.Vector3): THREE.Quaternion {
  v3.copy(d).negate();
  v4.crossVectors(v3, h).normalize();
  M.makeBasis(v4, v3, h);
  out.setFromRotationMatrix(M);
  if (Math.abs(rest.x) + Math.abs(rest.z) > 1e-4) out.multiply(qr.setFromUnitVectors(v3.copy(rest).normalize(), DOWN));
  return out;
}

/** Bends a two-bone limb from S to W: E is the joint between, hinge in vh, both segments' directions in v1, v2. */
function bend(l1: number, l2: number, pole: THREE.Vector3, back: boolean): void {
  v0.subVectors(vW, vS);
  const L0 = v0.length() || 1e-3, L = cl(L0, Math.abs(l1 - l2) + 0.05, (l1 + l2) * 0.9985), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(1e-6, l1 * l1 - a * a));
  v0.multiplyScalar(1 / L0);
  v1.copy(pole).addScaledVector(v0, -pole.dot(v0));
  if (v1.lengthSq() < 1e-6) v1.set(v0.y, -v0.x, 0);
  v1.normalize();
  vE.copy(vS).addScaledVector(v0, a).addScaledVector(v1, h);
  vW.copy(vS).addScaledVector(v0, L);
  // The hinge: across the plane of the limb.
  vh.crossVectors(v1, v0);
  if (!back) vh.negate();
  vh.normalize();
  v1.subVectors(vE, vS).normalize();
  v2.subVectors(vW, vE).normalize();
}

/** Where each palm last was (the model's own space): what they carry between them goes there. */
export const PALMS = [new THREE.Vector3(), new THREE.Vector3()];

const POLE = new THREE.Vector3(), GR = new THREE.Vector3(), F = new THREE.Vector3(), TH = new THREE.Vector3(), N = new THREE.Vector3();

export function poseHuman(j: THREE.Object3D[], m: ManJoints, act: Act, t: number, id: number, o: Motion = {}): void {
  const B = m.body!, C = loopOf(act), ph = t / C + id * 0.271, wander = o.loop ? 0 : 1, off = id * 1.7;
  /** Comes round `n` times a loop. */
  const w = (n: number, p = 0): number => Math.sin((ph * n + p) * TAU);
  /** Never quite repeats (nothing, in a loop). */
  const idle = (s: number, p = 0): number => wander * Math.sin(t * s + off * (1 + p) + p * 3);
  const breath = o.loop ? w(1) : Math.sin(t * 1.5 + off);
  if (m.flash) j[m.flash].scale.setScalar(0.001);
  const P = T.P.set(0, m.hipY - 0.015, 0), [fl, fr] = T.foot;
  let pYaw = 0, pPitch = 0, pRoll = 0, bend1 = 0.03, bend2 = 0.02 + breath * 0.012, twist = 0, side = 0, look = o.look ?? 0, up = o.lookUp ?? 0, jaw = 0;
  // Standing: feet a little apart and turned out, weight drifting from one to the other.
  const shift = idle(0.23) * 0.045 + (wander ? 0 : 0.02);
  const plant = (f: Foot, x: number, z: number, yaw: number, pitch = 0): void => {
    f.x = x;
    f.y = 0.17;
    f.z = z;
    f.yaw = yaw;
    f.pitch = pitch;
    f.toe = Math.max(0, -pitch) * 0.95;
    if (pitch < 0) {
      const c = Math.cos(pitch), s = Math.sin(pitch);
      f.x += 0.22 - (0.22 * c + 0.12 * s);
      f.y += -0.12 - (0.22 * s - 0.12 * c);
    }
  };
  plant(fl, 0.05, -0.18, 0.16);
  plant(fr, -0.05, 0.19, -0.2);
  P.z = shift;
  P.x = 0.0;
  pRoll = -shift * 0.6;
  side = shift * 0.7;
  T.pole[0] = T.pole[1] = 0.12;
  /** Arms by angles: raised forward, out, turned in, elbow, wrist, turn of the forearm. */
  const A: [number, number, number, number, number, number, Curl][] = [
    [0.03 + breath * 0.012, 0.1, 0.1, 0.24, 0.0, 0.25, 'loose'], [0.05 + breath * 0.012, 0.1, 0.1, 0.27, 0.0, 0.25, 'loose'],
  ];
  /** Hands on something: these win over the angles. */
  let hl: Hold | null = null, hr: Hold | null = null;
  const seat = (y = 1.17): void => {
    P.set(-0.03, y, 0);
    plant(fl, 0.83, -0.24, 0.12);
    plant(fr, 0.74, 0.25, -0.14);
    pPitch = 0.1;
    pRoll = side = 0;
    T.pole[0] = T.pole[1] = 0.05;
    bend1 = -0.06;
    bend2 = -0.02 + breath * 0.01;
  };
  const kneel = (): void => {
    // The left foot forward, the right knee on the deck.
    P.set(-0.05, 1.02, 0.02);
    plant(fl, 0.72, -0.24, 0.1);
    fr.x = -0.72;
    fr.y = 0.3;
    fr.z = 0.2;
    fr.pitch = -1.15;
    fr.yaw = -0.05;
    fr.toe = 0.95;
    pRoll = side = 0;
  };
  const lean = (b: number): void => {
    // Leaning, the hips go back to keep the balance.
    bend1 = -b * 0.45;
    bend2 = -b * 0.55 + breath * 0.01;
    P.x -= b * 0.28;
  };
  const grip = (p: [number, number, number], f: [number, number, number], th: [number, number, number], curl: Curl, pole?: [number, number, number]): Hold => ({ p, f, th, curl, pole });

  let g = o.gait;
  if (!g && (act === 'walk' || act === 'carry')) g = { phase: t / C + id * 0.271, speed: act === 'carry' ? 1.3 : 1.45, run: 0 };
  else if (!g && act === 'jog') g = { phase: t / C + id * 0.271, speed: 2.9, run: 1 };
  if (g && (act === 'walk' || act === 'carry' || act === 'jog')) {
    const run = g.run, amp = ss(0, 0.9, g.speed), S = strideOf(g.speed, run) * U * mix(0.55, 1, amp), D = mix(0.61, 0.36, run), p = g.phase, a = p * TAU;
    // (The right foot lands at 0, the left half a stride later.)
    step(fr, p, S, D, run, amp);
    step(fl, p + 0.5, S, D, run, amp);
    fr.z = mix(0.19, mix(0.1, 0.05, run), amp);
    fl.z = -fr.z;
    fr.yaw = -mix(0.2, 0.07, amp);
    fl.yaw = -fr.yaw;
    const reach = Math.min(1.3, S * D * 0.41 - 0.03), low = 0.2 + Math.sqrt(Math.max(1.2, 1.615 * 1.615 - reach * reach)) + 0.06, high = m.hipY - 0.03;
    if (run < 0.999) P.y = mix(Math.min(low, high - 0.04 * amp), high, 0.5 - 0.5 * Math.cos((p - 0.055) * 2 * TAU));
    if (run > 0.001) P.y = mix(P.y, high - 0.13 - 0.085 * Math.cos((p - 0.17) * 2 * TAU), run);
    P.y = mix(high, P.y, amp);
    // Over the foot that's down; the hips swing with the leading leg and dip on the free side.
    P.z = Math.sin(a - 0.3) * mix(0.055, 0.03, run) * amp;
    P.x = 0;
    pYaw = Math.cos(a) * mix(0.13, 0.16, run) * amp;
    pRoll = -Math.sin(a - 0.15) * mix(0.055, 0.07, run) * amp;
    pPitch = mix(-0.02, -0.1, run) * amp;
    bend1 = mix(-0.015, -0.05, run) * amp + 0.02;
    bend2 = mix(-0.02, -0.06, run) * amp + 0.02 + Math.cos(a * 2) * 0.012 * amp;
    twist = -Math.cos(a - 0.12) * mix(0.24, 0.34, run) * amp;
    side = Math.sin(a - 0.15) * 0.05 * amp;
    T.pole[0] = T.pole[1] = 0.05;
    // The arms go against the legs, a touch late, the elbow opening behind and closing in front.
    for (const [q, s] of [[1, -Math.cos(a - 0.22)], [0, Math.cos(a - 0.22)]] as const) {
      const f = Math.max(0, s), b = Math.max(0, -s);
      A[q] = [mix(0.04, mix(0.02 + s * 0.36, -0.12 + f * 0.62 - b * 0.72, run), amp), mix(0.1, mix(0.09, 0.2, run), amp), mix(0.1, mix(0.12, 0.34 * f + 0.05, run), amp), mix(0.25, mix(0.26 + f * 0.26, 1.55 + f * 0.3 - b * 0.12, run), amp), 0.04, mix(0.25, 0.1, run), run > 0.5 ? 'fist' : 'loose'];
    }
    if (act === 'carry') {
      twist *= 0.3;
      bend1 = 0.05;
      bend2 = 0.05;
      const y = 1.0 + Math.cos(a * 2) * 0.008;
      hr = grip([0.36, y, 0.2], [0.85, -0.3, -0.45], [0.2, 0.9, 0.1], 'type');
      hl = grip([0.36, y, -0.2], [0.85, -0.3, 0.45], [0.2, 0.9, -0.1], 'type');
    }
    if (g.speed < 0.05) P.z = shift * (1 - amp);
  } else switch (act) {
    case 'console': {
      // Two hands over the keys, and now and then a switch further up.
      lean(0.2);
      const H = (o.h ?? 0.93) + 0.025, a = w(6), b = w(7, 0.3), e = ss(0.62, 0.7, ph - Math.floor(ph)) * (1 - ss(0.84, 0.92, ph - Math.floor(ph)));
      hr = grip([mix(0.55, 0.64, e) + b * 0.008, mix(H + Math.max(0, a) * 0.012, H + 0.2, e), mix(0.14 + w(2) * 0.05, 0.24, e)], [0.9, mix(-0.32, 0.15, e), -0.12], [0.1, 0.12, -1], e > 0.5 ? 'point' : 'type');
      hl = grip([0.55 + a * 0.008, H + Math.max(0, b) * 0.012, -0.14 + w(3, 0.4) * 0.04], [0.9, -0.32, 0.12], [0.1, 0.12, 1], 'type');
      look += idle(0.6) * 0.22;
      up -= 0.22;
      break;
    }
    case 'steer': {
      // On the wheel's rim, easing it over and back.
      lean(0.1);
      const a = w(1) * 0.22 + idle(0.4) * 0.12, cx = 0.53, cy = 1.09, R = 0.29, at = (q: number): [number, number, number] => [cx + Math.sin(q) * R * 0.66, cy + Math.sin(q) * R * 0.75, Math.cos(q) * R];
      const r = at(0.45 - a), l = at(Math.PI - 0.45 - a);
      hr = grip(r, [0.75, -0.45, -0.4], [0.35, 0.8, -0.35 - a], 'fist', [-0.2, -1, 0.5]);
      hl = grip(l, [0.75, -0.45, 0.4], [0.35, 0.8, 0.35 - a], 'fist', [-0.2, -1, -0.5]);
      look += idle(0.35) * 0.3;
      break;
    }
    case 'plot': {
      // Over the chart: one hand on its edge, the other following the course.
      lean(0.42);
      const H = o.h ?? 0.95, a = w(1), b = w(2, 0.2);
      hl = grip([0.47, H + 0.02, -0.3], [0.9, -0.1, 0.35], [0.1, 0.05, 1], 'flat', [-0.3, -0.4, -1]);
      hr = grip([0.6 + b * 0.05, H + 0.09, 0.05 + a * 0.15], [0.85, -0.5, -0.1], [0.1, 0.4, -0.9], 'point');
      look -= a * 0.12;
      up -= 0.45;
      break;
    }
    case 'sit':
      seat();
      hr = grip([0.3, 0.7, 0.13], [0.9, -0.35, -0.15], [0.1, 0.1, -1], 'loose', [-0.3, -0.7, 0.8]);
      hl = grip([0.33, 0.7, -0.13], [0.9, -0.35, 0.15], [0.1, 0.1, 1], 'loose', [-0.3, -0.7, -0.8]);
      look += idle(0.4) * 0.35;
      break;
    case 'write': {
      seat();
      lean(0.28);
      P.x += 0.05;
      hl = grip([0.42, 0.8, -0.16], [0.7, -0.06, 0.7], [0.5, 0.05, -0.4], 'flat', [-0.1, -0.5, -1]);
      hr = grip([0.42 + w(4) * 0.006, 0.82 + w(8) * 0.003, 0.08 + (ph - Math.floor(ph)) * 0.07], [0.8, -0.35, -0.5], [0.3, 0.75, -0.4], 'pinch', [-0.1, -0.5, 1]);
      up -= 0.5;
      break;
    }
    case 'eat': {
      // A spoonful from the tray to the mouth and back.
      seat(1.14);
      lean(0.24);
      P.x += 0.05;
      const c = ph - Math.floor(ph), e = ss(0.1, 0.34, c) * (1 - ss(0.46, 0.68, c));
      hr = grip([mix(0.4, 0.27, e), mix(0.85, 1.12, e) + Math.sin(e * Math.PI) * 0.02, mix(0.1, 0.1, e)], [mix(0.75, 0.1, e), mix(-0.5, 0.25, e), mix(-0.5, -0.9, e)], [mix(0.6, 0.5, e), mix(0.4, 0.55, e), -0.4], 'pinch', [0.1, -0.7, 0.9]);
      hl = grip([0.36, 0.8, -0.2], [0.8, -0.1, 0.55], [0.2, 0.9, 0.1], 'loose', [-0.1, -0.6, -1]);
      jaw = -0.1 * e - 0.05 * Math.max(0, w(8)) * (c > 0.5 ? 1 : 0);
      up -= 0.35 - e * 0.15;
      break;
    }
    case 'sleep':
      P.z = 0;
      pRoll = side = 0;
      plant(fl, 0.02, -0.17, 0.2, 0);
      plant(fr, 0.02, 0.17, -0.3, 0);
      fl.pitch = fr.pitch = -0.55;
      bend2 = breath * 0.02;
      // One hand rests on the belly, going up and down with the breath.
      hl = grip([0.155 + breath * 0.008, 1.13, 0.0], [0.05, -0.3, 1], [0.1, 1, 0.3], 'loose', [-0.5, -0.8, -0.8]);
      A[1] = [0.08, 0.16, 0.15, 0.35, 0, 0.3, 'loose'];
      look = 0.3 * (id % 2 ? 1 : -1);
      up = 0.02;
      break;
    case 'hammer': {
      // Up over the shoulder, down on the work, a beat's rest on it.
      const c = ph - Math.floor(ph), e = ss(0.12, 0.52, c) * (1 - ss(0.58, 0.72, c)), hit = Math.exp(-(((c - 0.74) / 0.05) ** 2)), H = o.h ?? 0.92, ang = mix(-0.08, 2.0, e);
      lean(0.3 - e * 0.16 + hit * 0.03);
      twist = e * -0.22;
      side = e * 0.06;
      plant(fl, 0.2, -0.2, 0.1);
      plant(fr, -0.22, 0.22, -0.35);
      hr = grip([mix(0.36, 0.2, e), mix(H + 0.06, 1.42, e), mix(0.1, 0.24, e)], [Math.cos(ang - 0.96), Math.sin(ang - 0.96), -0.1], [Math.cos(ang + 0.61), Math.sin(ang + 0.61), -0.05], 'tool', [-0.4, -0.7, 0.7]);
      hl = grip([0.46, H + 0.03, -0.16], [0.75, -0.45, 0.45], [0.25, 0.4, 0.85], 'pinch', [-0.2, -0.7, -0.8]);
      up -= 0.42;
      break;
    }
    case 'punch': {
      const c = ph - Math.floor(ph), j1 = Math.exp(-(((c - 0.16) / 0.055) ** 2)), j2 = Math.exp(-(((c - 0.36) / 0.055) ** 2)), j3 = Math.exp(-(((c - 0.72) / 0.055) ** 2)), l = Math.max(j1, j3), r = j2;
      plant(fl, 0.22, -0.17, -0.25);
      plant(fr, -0.24, 0.2, -0.6, -0.35);
      P.y -= 0.12;
      P.x = l * 0.05 + r * 0.08;
      pYaw = r * 0.3 - 0.25;
      twist = -0.15 + r * 0.5 - l * 0.25;
      bend1 = bend2 = -0.08;
      hl = grip([mix(0.24, 0.5, l), mix(1.46, 1.4, l), mix(-0.13, -0.03, l)], [mix(0.55, 1, l), mix(0.75, 0, l), 0.15], [mix(-0.9, 0, l), mix(0.5, 0.25, l), mix(0.45, 1, l)], 'fist', [0, -1, mix(-0.12, -0.8, l)]);
      hr = grip([mix(0.2, 0.5, r), mix(1.44, 1.38, r), mix(0.13, 0.03, r)], [mix(0.5, 1, r), mix(0.75, 0, r), -0.15], [mix(-0.9, 0, r), mix(0.5, 0.25, r), mix(-0.45, -1, r)], 'fist', [0, -1, mix(0.12, 0.8, r)]);
      look += 0.05;
      break;
    }
    case 'wrench': {
      // Round a nut on the machine in front: pull down, ease back.
      const c = ph - Math.floor(ph), e = ss(0.05, 0.5, c) * (1 - ss(0.62, 0.95, c)), a = mix(0.95, -0.25, e), H = o.h ?? 1.18, s = Math.sin(a), k = Math.cos(a);
      lean(0.16 + e * 0.07);
      twist = -0.1 + e * 0.1;
      plant(fl, 0.14, -0.2, 0.12);
      plant(fr, -0.12, 0.22, -0.3);
      hr = grip([0.52, H + s * 0.24, 0.02 + k * 0.24], [0.95, -0.1, -0.15 * k], [0.05, -s, -k], 'fist', [-0.3, -0.6, 0.9]);
      hl = grip([0.55, H - 0.02, -0.22], [0.3, 0.85, 0.3], [-0.15, -0.25, 0.9], 'flat', [-0.2, -0.8, -0.7]);
      up -= 0.12;
      look -= 0.06;
      break;
    }
    case 'weld': {
      kneel();
      lean(0.46);
      const H = o.h ?? 0.5;
      hr = grip([0.5 + w(1) * 0.02, H + 0.12, 0.1 + w(1, 0.25) * 0.06], [0.7, -0.6, -0.3], [0.5, 0.55, -0.55], 'tool', [-0.4, -0.5, 0.9]);
      hl = grip([0.48, H + 0.02, -0.16], [0.75, -0.5, 0.35], [0.25, 0.3, 0.9], 'type', [-0.3, -0.5, -0.9]);
      up -= 0.3;
      break;
    }
    case 'tend': {
      // Both hands busy at something.
      const H = o.h ?? 1.0;
      lean(0.26);
      hr = grip([0.5 + w(2) * 0.05, H + 0.06 + w(3, 0.2) * 0.03, 0.12 + w(1) * 0.07], [0.85, -0.42, -0.25], [0.2, 0.55, -0.75], 'pinch');
      hl = grip([0.5 + w(2, 0.4) * 0.05, H + 0.05 + w(3, 0.6) * 0.03, -0.12 + w(1, 0.2) * 0.07], [0.85, -0.42, 0.25], [0.2, 0.55, 0.75], 'type');
      up -= 0.38;
      look -= w(1) * 0.1;
      break;
    }
    case 'gun':
      seat();
      bend1 = bend2 = -0.05;
      twist = idle(0.8) * 0.1;
      hr = grip([0.5, 1.02 + breath * 0.004, 0.13], [0.9, -0.3, -0.15], [0.1, 0.95, -0.15], 'fist');
      hl = grip([0.5, 1.02 + breath * 0.004, -0.13], [0.9, -0.3, 0.15], [0.1, 0.95, 0.15], 'fist');
      break;
    case 'cook': {
      // A ladle round the pot, the other hand on the counter's edge.
      const a = ph * 2 * TAU, H = o.h ?? 1.24;
      lean(0.14);
      hr = grip([0.5 + Math.cos(a) * 0.04, H + 0.1, 0.04 + Math.sin(a) * 0.05], [0.85, 0.05, -0.5], [-0.25 + Math.cos(a) * 0.08, 0.95, Math.sin(a) * 0.1], 'fist', [-0.2, -0.5, 1]);
      hl = grip([0.4, 0.94, -0.26], [0.92, -0.35, 0.1], [0.05, 0.05, 1], 'type', [-0.4, -0.5, -0.7]);
      up -= 0.38;
      break;
    }
    case 'drill': {
      const v = Math.sin(t * 71) * 0.0025 * wander, H = o.h ?? 1.12;
      plant(fl, 0.34, -0.2, 0.08);
      plant(fr, -0.4, 0.22, -0.35, -0.12);
      P.y -= 0.12;
      lean(0.3);
      P.x += 0.1;
      hr = grip([0.4, H + v, 0.09], [0.95, -0.15, -0.15], [0.12, 0.95, -0.1], 'fist', [-0.6, -0.6, 0.6]);
      hl = grip([0.6, H + 0.02 - v, -0.06], [0.75, -0.1, 0.55], [0.3, 0.6, 0.5], 'fist', [-0.1, -0.9, -0.5]);
      up -= 0.15;
      break;
    }
    case 'hose': {
      // The nozzle ahead of them, swept across the flames; the extinguisher at the hip.
      const s = o.loop ? w(1) : Math.sin(t * 1.5 + off);
      plant(fl, 0.32, -0.2, 0.05);
      plant(fr, -0.32, 0.22, -0.4, -0.1);
      P.y -= 0.11;
      lean(0.16);
      twist = s * 0.24;
      hr = grip([0.14, 1.06, 0.27], [0.85, -0.45, -0.1], [0.4, 0.85, 0], 'fist', [-0.8, -0.3, 0.6]);
      hl = grip([0.5, 1.12, -0.02 + s * 0.1 * -1], [0.8, -0.2, 0.4], [0.35, 0.75, 0.4], 'fist', [0, -0.9, -0.5]);
      up -= 0.1;
      look += s * 0.15;
      break;
    }
    case 'pump': {
      // Both hands on the bar, the back and knees behind it.
      const s = pumpSwing(t, id), c = Math.cos(s), n = Math.sin(s), bx = PUMP.x + PUMP.bx * c - PUMP.by * n, by = PUMP.y + PUMP.bx * n + PUMP.by * c, d = s / 0.42;
      plant(fl, 0.2, -0.2, 0.08);
      plant(fr, -0.24, 0.22, -0.3);
      P.y -= 0.05 + 0.05 * Math.max(0, -d);
      P.x = -d * 0.07;
      lean(0.24 - d * 0.12);
      hr = grip([bx, by, 0.11], [0.88, -0.42, 0], [0, 0.05, -1], 'fist', [-0.4, -0.8, 0.6]);
      hl = grip([bx, by, -0.11], [0.88, -0.42, 0], [0, 0.05, 1], 'fist', [-0.4, -0.8, -0.6]);
      up -= 0.18;
      break;
    }
    case 'talk': {
      // Making the point: a hand opens, turns over, comes to rest.
      const a = w(1), b = w(2, 0.15), e = 0.5 + 0.5 * w(1, 0.2);
      hr = grip([0.27 + e * 0.07, 1.06 + e * 0.07 + b * 0.015, 0.2 + a * 0.03], [0.8, 0.12 + b * 0.12, -0.28 + a * 0.2], [0.05, 0.55 + b * 0.25, 0.65], e > 0.4 ? 'flat' : 'loose', [-0.5, -0.8, 0.45]);
      if (id % 3) A[0] = [0.03, 0.1, 0.1, 0.26, 0, 0.25, 'loose'];
      else hl = grip([0.24, 1.0 + b * 0.012, -0.2], [0.8, 0.05, 0.4], [0.05, 0.6, -0.6], 'loose', [-0.5, -0.8, -0.45]);
      twist = a * 0.05;
      up += b * 0.03;
      jaw = -Math.max(0, w(9)) * (0.5 + 0.5 * w(2, 0.6)) * 0.13;
      break;
    }
    case 'salute':
      pRoll = side = P.z = 0;
      plant(fl, 0, -0.12, 0.25);
      plant(fr, 0, 0.12, -0.25);
      bend1 = 0.05;
      bend2 = 0.05;
      hr = grip([0.12, 1.6, 0.19], [-0.05, 0.62, -0.78], [-0.75, 0.35, 0.2], 'flat', [0.25, -0.35, 1]);
      A[0] = [0, 0.05, 0.05, 0.12, 0, 0.1, 'loose'];
      break;
    case 'guard':
      plant(fl, 0.03, -0.24, 0.3);
      plant(fr, 0.0, 0.25, -0.3);
      look += idle(0.35) * 0.5;
      if (m.flash) {
        // The rifle across the body, muzzle low and to the left.
        hr = grip([0.17, 1.13, 0.17], [0.55, -0.42, -0.72], [0.45, 0.88, -0.17], 'tool', [-0.7, -0.5, 0.7]);
        hl = grip([0.3, 1.03, 0.0], [0.45, -0.3, 0.75], [0.5, 0.3, -0.72], 'type', [-0.1, -0.9, -0.7]);
      } else {
        // At ease: hands behind the back.
        hr = grip([-0.19, 0.99, 0.03], [-0.25, -0.62, -0.7], [-0.25, 0.75, -0.6], 'loose', [-0.5, -0.1, 1]);
        hl = grip([-0.16, 0.96, -0.03], [-0.25, -0.62, 0.7], [-0.25, 0.75, 0.6], 'loose', [-0.5, -0.1, -1]);
        bend2 += 0.04;
      }
      break;
    case 'clip': {
      // The board on the forearm, the pen going, a look up at the dials between lines.
      const c = ph - Math.floor(ph), rd = ss(0.62, 0.7, c) * (1 - ss(0.92, 1, c)), wr = 1 - rd;
      hl = grip([0.26, 1.1, -0.06], [0.72, 0.2, 0.66], [0.55, 0.35, -0.75], 'type', [-0.2, -1, -0.5]);
      hr = grip([0.27 + w(9) * 0.004 * wr - rd * 0.03, 1.19 + w(5) * 0.006 * wr - rd * 0.05, 0.02 + ((c * 2.4) % 1) * 0.07 * wr + rd * 0.08], [0.55, -0.35, -0.75], [0.5, 0.75, -0.2], 'pinch', [-0.1, -0.7, 1]);
      up -= 0.5 * wr - 0.06;
      look += rd * 0.25 * (id % 2 ? 1 : -1);
      break;
    }
    case 'lift': {
      // Down for it with a straight back, up with the legs, held, and down again.
      const c = ph - Math.floor(ph), q = ss(0.1, 0.36, c) * (1 - ss(0.62, 0.9, c)), d = 1 - q;
      plant(fl, 0.06, -0.27, 0.25);
      plant(fr, 0.02, 0.28, -0.25);
      P.y -= d * 0.8;
      P.x = -d * 0.34;
      P.z = 0;
      pRoll = side = 0;
      pPitch = -d * 0.45;
      bend1 = -d * 0.16 + q * 0.04;
      bend2 = -d * 0.12 + q * 0.04;
      T.pole[0] = T.pole[1] = 0.3;
      const y = mix(0.24, 0.98, q), x = mix(0.42, 0.35, q);
      hr = grip([x, y, 0.2], [0.75, -0.55, -0.4], [0.35, 0.8, 0.1], 'type');
      hl = grip([x, y, -0.2], [0.75, -0.55, 0.4], [0.35, 0.8, -0.1], 'type');
      up -= d * 0.1 + 0.1;
      break;
    }
    case 'curl': {
      const l = 0.5 + 0.5 * w(1), r = 0.5 - 0.5 * w(1), c = (e: number, s: number): Hold => grip([mix(0.08, 0.3, Math.sin(e * 2.4)), mix(0.78, 1.3, e), s * mix(0.24, 0.2, e)], [mix(0.15, 0.1, e) + Math.sin(e * 2.6) * 0.9, mix(-1, 0.95, e), 0], [mix(0.6, 0.1, e), 0, s * mix(0.2, 1, e)], 'fist', [-0.6, -1, s * 0.1]);
      hr = c(r, 1);
      hl = c(l, -1);
      bend1 = 0.04;
      break;
    }
    default:
      look += idle(0.31) * 0.25;
  }
  if (o.right) hr = o.right;
  if (o.left) hl = o.left;
  twist += o.twist ?? 0;
  P.y -= o.dip ?? 0;
  bend1 -= (o.lean ?? 0) * 0.5;
  bend2 -= (o.lean ?? 0) * 0.5;
  side += o.roll ?? 0;

  /* ---- the trunk ---- */
  const pel = j[m.pel], sp = j[B.spine], ch = j[m.chest], nk = j[B.neck], hd = j[m.head];
  pel.position.copy(P);
  pel.quaternion.setFromEuler(E.set(pRoll, pYaw, pPitch, 'YZX'));
  sp.quaternion.setFromEuler(E.set(-pRoll * 0.6 + side * 0.4, twist * 0.4 - pYaw * 0.4, bend1, 'YZX'));
  ch.quaternion.setFromEuler(E.set(-pRoll * 0.4 + side * 0.6, twist * 0.6 - pYaw * 0.6 + cl(look, -0.8, 0.8) * 0.12, bend2, 'YZX'));
  q0.copy(pel.quaternion);
  v0.copy(P).add(v1.copy(sp.position).applyQuaternion(q0));
  q0.multiply(sp.quaternion);
  v0.add(v1.copy(ch.position).applyQuaternion(q0));
  q0.multiply(ch.quaternion);
  const CP = T.CP.copy(v0), CQ = T.CQ.copy(q0);
  // The head keeps level and looks where it looks; the neck goes half way.
  look = cl(look, -1.25, 1.25);
  qh.setFromEuler(E.set(0, look, cl(up, -0.85, 0.7), 'YZX'));
  qa.copy(CQ).slerp(qh, 0.45);
  nk.quaternion.copy(q1.copy(CQ).invert()).multiply(qa);
  hd.quaternion.copy(q1.copy(qa).invert()).multiply(qh);
  j[m.jaw].rotation.z = jaw;

  /* ---- the legs ---- */
  for (let i = 0; i < 2; i++) {
    const l = m.legs[i], f = T.foot[i], s = i ? 1 : -1, hip = j[l.hip], kn = j[l.kn], ft = j[l.ft];
    vS.copy(hip.position).applyQuaternion(pel.quaternion).add(P);
    vW.set(f.x, f.y, f.z);
    const l1 = kn.position.length(), l2 = ft.position.length();
    bend(l1, l2, POLE.set(1, 0.05, s * T.pole[i] - f.yaw * 0.5), false);
    aim(q1, v1, vh, kn.position);
    aim(q2, v2, vh, ft.position);
    hip.quaternion.copy(q0.copy(pel.quaternion).invert()).multiply(q1);
    kn.quaternion.copy(q0.copy(q1).invert()).multiply(q2);
    qb.setFromEuler(E.set(0, f.yaw, f.pitch, 'YZX'));
    ft.quaternion.copy(q0.copy(q2).invert()).multiply(qb);
    if (l.toe) j[l.toe].quaternion.setFromEuler(E.set(0, 0, f.toe, 'YZX'));
  }

  /* ---- the arms ---- */
  for (let i = 0; i < 2; i++) {
    const a = m.arms[i], s = i ? 1 : -1, hold = i ? hr : hl, cv = j[a.cl!], sh = j[a.sh], el = j[a.el], tw = j[a.tw!], ha = j[a.ha];
    if (hold) {
      const p = hold.p, y = p[1] * U - 2.755, x = p[0] * U - CP.x;
      // The collarbone goes some of the way.
      cv.quaternion.setFromEuler(E.set(-s * cl(y * 0.22 + 0.06, -0.04, 0.34), s * cl((x - 0.45) * 0.28, -0.22, 0.3), 0, 'YZX'));
    } else cv.quaternion.setFromEuler(E.set(-s * Math.max(0, A[i][0] - 0.6) * 0.2, s * cl(A[i][0] * 0.16, -0.12, 0.2), 0, 'YZX'));
    vS.copy(cv.position).applyQuaternion(CQ).add(CP);
    qa.copy(CQ).multiply(cv.quaternion);
    vS.add(v0.copy(sh.position).applyQuaternion(qa));
    const c = CURL[hold ? hold.curl : A[i][6]];
    if (hold) {
      // The hand's own frame: fingers along f, thumb toward th, the palm between.
      F.set(...(hold.f as [number, number, number])).normalize();
      TH.set(...(hold.th as [number, number, number]));
      TH.addScaledVector(F, -TH.dot(F)).normalize();
      v3.copy(F).negate();
      N.crossVectors(TH, v3).normalize();
      M.makeBasis(TH, v3, N);
      qh.setFromRotationMatrix(M);
      GR.set(0.012, -0.165, -s * 0.05).applyQuaternion(qh);
      vW.set(hold.p[0] * U, hold.p[1] * U, hold.p[2] * U);
      PALMS[i].copy(vW);
      vW.sub(GR);
      const l1 = -el.position.y, l2 = -(tw.position.y + ha.position.y);
      POLE.set(...((hold.pole ?? [-0.45, -1, s * 0.55]) as [number, number, number]));
      bend(l1, l2, POLE, true);
      aim(q1, v1, vh, DOWN);
      aim(q2, v2, vh, DOWN);
      // What the wrist must do, the turning part of it given to the forearm.
      qb.copy(q0.copy(q2).invert()).multiply(qh);
      let tn = 2 * Math.atan2(qb.y, qb.w);
      if (tn > Math.PI) tn -= TAU;
      else if (tn < -Math.PI) tn += TAU;
      // (Too far for a forearm: the elbow comes round to help.)
      const over = tn - cl(tn, -1.35, 1.35);
      if (Math.abs(over) > 0.01) {
        v0.subVectors(vW, vS).normalize();
        q0.setFromAxisAngle(v0, cl(over, -0.9, 0.9) * -0.8);
        POLE.applyQuaternion(q0);
        bend(l1, l2, POLE, true);
        aim(q1, v1, vh, DOWN);
        aim(q2, v2, vh, DOWN);
        qb.copy(q0.copy(q2).invert()).multiply(qh);
        tn = 2 * Math.atan2(qb.y, qb.w);
        if (tn > Math.PI) tn -= TAU;
        else if (tn < -Math.PI) tn += TAU;
      }
      tn = cl(tn, -1.9, 1.9);
      const k = hold.k ?? 1;
      q0.copy(qa).invert().multiply(q1);
      if (k < 1) {
        fk(A[i], s, sh, el, tw, ha);
        sh.quaternion.slerp(q0, k);
        el.quaternion.slerp(q0.copy(q1).invert().multiply(q2), k);
        q2.setFromAxisAngle(Y, tn * 0.8);
        tw.quaternion.slerp(q2, k);
        ha.quaternion.slerp(q0.copy(q2).invert().multiply(qb), k);
      } else {
        sh.quaternion.copy(q0);
        el.quaternion.copy(q0.copy(q1).invert().multiply(q2));
        tw.quaternion.setFromAxisAngle(Y, tn * 0.8);
        ha.quaternion.copy(q0.copy(tw.quaternion).invert()).multiply(qb);
      }
    } else fk(A[i], s, sh, el, tw, ha);
    /* ---- the fingers ---- */
    if (a.fing) for (let q = 0; q < a.fing.length; q++) {
      const [f0, f1, f2] = a.fing[q];
      if (q === 0) {
        j[f0].quaternion.setFromEuler(E.set(s * c[4] * 0.85, s * c[4] * 1.0, c[4] * 0.2, 'YZX'));
        j[f1].quaternion.setFromEuler(E.set(s * c[5] * 0.6, 0, -c[5] * 0.7, 'YZX'));
        j[f2].quaternion.setFromEuler(E.set(s * c[5] * 0.5, 0, -c[5] * 0.7, 'YZX'));
        continue;
      }
      const curl = hold ? hold.curl : A[i][6], straight = curl === 'point' && q === 1, u = (q - 1) / 3, more = 1 + (u - 0.4) * c[3];
      const tap = curl === 'type' && act === 'console' ? Math.max(0, Math.sin((ph * 9 + q * 0.31 + i * 0.5) * TAU)) * 0.16 : 0;
      j[f0].quaternion.setFromEuler(E.set(s * (straight ? 0.08 : c[0] * more + tap), 0, (0.4 - u) * (c[0] < 0.6 ? 0.12 : 0.02), 'YZX'));
      j[f1].quaternion.setFromEuler(E.set(s * (straight ? 0.1 : c[1] * more), 0, 0, 'YZX'));
      j[f2].quaternion.setFromEuler(E.set(s * (straight ? 0.05 : c[2]), 0, 0, 'YZX'));
    }
  }
}

/** An arm hung by its angles. */
function fk(a: readonly [number, number, number, number, number, number, Curl], s: number, sh: THREE.Object3D, el: THREE.Object3D, tw: THREE.Object3D, ha: THREE.Object3D): void {
  sh.quaternion.setFromEuler(E.set(s * -a[1], s * -a[2], a[0], 'YZX'));
  el.quaternion.setFromEuler(E.set(0, 0, a[3], 'YZX'));
  tw.quaternion.setFromEuler(E.set(0, s * a[5], 0, 'YZX'));
  ha.quaternion.setFromEuler(E.set(s * 0.06, 0, a[4], 'YZX'));
}
