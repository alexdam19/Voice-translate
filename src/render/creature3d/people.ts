import * as THREE from 'three';
import { human } from './human';
import type { Built, Lod, ManJoints } from './kit';
import { poseHuman, type Motion } from './motion';
import { buildRig, type Spec } from './rigs';

/** Our own people as models: who's under the uniform, and how each job is done. */

export type Kit = NonNullable<Spec['kit']>;
export interface Look {
  kit: Kit;
  body: string;
  accent: string;
  skin: string;
  hair: string;
  cut: NonNullable<Spec['cut']>;
}

const SKINS = ['#e0b090', '#c8906a', '#a87048', '#7a5038', '#5c4030', '#d8a078'];
const HAIR = ['#1a120c', '#3a2416', '#6a4424', '#a87838', '#8a8680', '#5a2014'];
const CUTS: Look['cut'][] = ['short', 'crop', 'bun', 'beard', 'long', 'short', 'bald', 'beard'];
/** Tan and orange cloth is dyed down to a deep brown: plain fabric near the colour of skin reads as no clothes at all. */
function cloth(c: string): string {
  const h = { h: 0, s: 0, l: 0 }, q = new THREE.Color(c);
  q.getHSL(h, THREE.SRGBColorSpace);
  return h.h > 0.015 && h.h < 0.125 && h.s > 0.18 && h.l > 0.26 ? `#${q.setHSL(h.h, h.s * 0.55, 0.23, THREE.SRGBColorSpace).getHexString()}` : c;
}
/** Someone's looks, always the same for the same number. */
export function lookOf(id: number, kit: Kit, body: string, accent: string): Look {
  const h = Math.imul(id + 7, 2654435761) >>> 0;
  return { kit, body: kit === 'robot' ? body : cloth(body), accent, skin: SKINS[h % 6], hair: HAIR[h % 6 > 1 && h % 6 < 5 ? [0, 1, 4][(h >>> 5) % 3] : (h >>> 5) % 6], cut: CUTS[(h >>> 9) % 8] };
}
export function personSpec(l: Look, weapon: Spec['weapon'] = 'none'): Spec {
  const bot = l.kit === 'robot';
  return {
    rig: 'biped', body: l.body, dark: l.kit === 'cook' ? '#4a4a50' : l.kit === 'soldier' ? l.body : l.kit === 'medic' || l.kit === 'scientist' ? '#4a5260' : l.body, accent: l.accent, glow: bot ? '#ffa030' : '#40e0ff', skin: bot ? '#8a8478' : l.skin, build: 'normal', head: l.kit === 'crew' || l.kit === 'medic' || l.kit === 'scientist' ? 'human' : 'helmet',
    weapon, zombie: false, bones: false, robe: false, armor: bot ? 'chrome' : 'none', spikes: false, heads: 1, shield: false, quad: 'dog', bug: 'beetle', serpent: 'worm', veh: 'buggy', rotor: 'drone', elem: '', float: false, kit: l.kit, hair: l.hair, cut: l.cut,
  };
}
/** How tall the model stands, in its own units (divide a height in metres by this for its scale). */
export const PERSON_H = 3.42;

const cache = new Map<string, Built>();
export function personModel(l: Look, lod: Lod, weapon: Spec['weapon'] = 'none'): Built {
  const key = `${l.kit}|${l.body}|${l.accent}|${l.skin}|${l.hair}|${l.cut}|${weapon}|${lod}`;
  let b = cache.get(key);
  if (!b) cache.set(key, (b = l.kit === 'robot' ? buildRig(personSpec(l, weapon), lod) : human(personSpec(l, weapon), lod)));
  return b;
}

export type Act = 'walk' | 'stand' | 'guard' | 'console' | 'sit' | 'eat' | 'sleep' | 'hammer' | 'weld' | 'carry' | 'gun' | 'cook' | 'drill' | 'hose' | 'pump' | 'wrench' | 'talk' | 'salute' | 'clip' | 'lift' | 'steer' | 'plot' | 'write' | 'tend' | 'punch' | 'curl' | 'jog';

/** Puts a person's joints into what they're doing at time `t` (seconds), offset `id` so no two move alike. `look`: turn of the head to face you. */
export function posePerson(j: THREE.Object3D[], m: ManJoints, act: Act, t: number, id: number, look = 0, lookUp = 0, more?: Motion): void {
  if (m.body) return poseHuman(j, m, act, t, id, { look, lookUp, ...more });
  const o = id * 1.7, br = Math.sin(t * 1.6 + o), P = j[m.pel], C = j[m.chest], H = j[m.head], [L, R] = m.arms, [ll, rl] = m.legs;
  const set = (b: number, x: number, y: number, z: number): void => void j[b].rotation.set(x, y, z, 'YZX');
  /** An arm: raise forward, out to the side, turn inward, elbow, wrist. */
  const arm = (a: typeof L, fwd: number, out: number, inn: number, el: number, wr = 0): void => {
    const s = a === L ? -1 : 1;
    set(a.sh, s * -out, s * -inn, fwd);
    set(a.el, 0, 0, el);
    set(a.ha, 0, 0, wr);
  };
  const leg = (l: typeof ll, hip: number, kn: number, ft = 0, out = 0): void => {
    const s = l === ll ? -1 : 1;
    set(l.hip, s * -out, 0, hip);
    set(l.kn, 0, 0, -kn);
    set(l.ft, 0, 0, ft);
  };
  if (m.flash) j[m.flash].scale.setScalar(0.001);
  P.position.set(0, m.hipY - 0.02, 0);
  P.rotation.set(0, 0, 0);
  C.rotation.set(0, Math.sin(t * 0.5 + o) * 0.05, br * 0.012);
  let turn = look, nod = lookUp;
  leg(ll, 0.03, 0.05, 0.02, 0.04);
  leg(rl, 0.0, 0.05, 0.05, 0.04);
  arm(L, 0.05 + br * 0.02, 0.1, 0, 0.22);
  arm(R, 0.05 + br * 0.02, 0.1, 0, 0.22);
  const seat = (): void => {
    P.position.y = 0.98;
    leg(ll, 1.5, 1.45, 0, 0.1);
    leg(rl, 1.5, 1.5, 0, 0.1);
  };
  const kneel = (): void => {
    P.position.y = m.hipY - 0.78;
    leg(ll, 1.45, 1.5, 0.05);
    leg(rl, 0.1, 1.55, -0.5);
  };
  switch (act) {
    case 'walk':
    case 'jog':
    case 'carry': {
      const w = t * 7.2 + o, s = Math.sin(w), c = Math.cos(w);
      for (const [l, g, h] of [[ll, s, c], [rl, -s, -c]] as const) {
        const lift = Math.max(0, h) * 0.95;
        leg(l, g * 0.5 + lift * 0.32, lift + 0.08, -(g * 0.5 + lift * 0.32) * 0.5 + lift * 0.35);
      }
      P.position.y += Math.abs(c) * 0.05 - 0.03;
      P.rotation.set(s * 0.03, s * 0.1, -0.03);
      C.rotation.set(0, -s * 0.18, -0.03);
      if (act !== 'carry') {
        arm(L, -s * 0.5, 0.08, 0, 0.35 + Math.max(0, -s) * 0.25);
        arm(R, s * 0.5, 0.08, 0, 0.35 + Math.max(0, s) * 0.25);
      } else {
        arm(L, 0.62, 0.05, -0.12, 1.05);
        arm(R, 0.62, 0.05, -0.12, 1.05);
      }
      break;
    }
    case 'plot':
    case 'steer':
    case 'console': {
      const k = Math.sin(t * 9 + o) * 0.05, q = Math.sin(t * 7.3 + o * 2) * 0.05, reach = Math.max(0, Math.sin(t * 0.7 + o)) ** 6;
      arm(L, 0.72 + k, 0.06, -0.1, 0.92 - k, 0.12 + k);
      arm(R, 0.72 + q + reach * 0.5, 0.06, -0.1, 0.92 - q - reach * 0.6, 0.12 - q);
      C.rotation.z = -0.12;
      turn += Math.sin(t * 0.6 + o) * 0.25;
      nod -= 0.15;
      break;
    }
    case 'write':
    case 'sit':
      seat();
      arm(L, 0.55, 0.12, -0.1, 0.85);
      arm(R, 0.55, 0.12, -0.1, 0.85);
      turn += Math.sin(t * 0.4 + o) * 0.35;
      break;
    case 'eat': {
      seat();
      const b = Math.max(0, Math.sin(t * 1.5 + o)) ** 2;
      arm(L, 0.7, 0.1, -0.35, 0.9);
      arm(R, 0.72 + b * 0.35, 0.1, -0.35, 0.95 + b * 1.0, b * 0.3);
      C.rotation.z = -0.12;
      nod -= 0.12;
      j[m.jaw].rotation.z = -Math.abs(Math.sin(t * 6 + o)) * 0.06;
      break;
    }
    case 'sleep':
      leg(ll, 0.05, 0.1, -0.5);
      leg(rl, 0.12, 0.25, -0.5);
      arm(L, 0.25, 0.12, -0.5, 1.1);
      arm(R, 0.25, 0.12, -0.5, 1.2);
      C.rotation.set(0, 0, br * 0.02);
      turn = 0.3 * (id % 2 ? 1 : -1);
      nod = 0;
      break;
    case 'punch':
    case 'hammer': {
      const q = (t * 1.25 + o) % 1, up = q < 0.55 ? Math.sin((q / 0.55) * Math.PI * 0.5) : Math.max(0, 1 - ((q - 0.55) / 0.14)) ** 2;
      arm(R, 0.55 + up * 1.35, 0.1, -0.15, 0.75 + up * 0.7, 0.2 - up * 0.5);
      arm(L, 0.7, 0.1, -0.3, 0.8);
      C.rotation.set(0, up * -0.12, -0.18 + up * 0.12);
      nod -= 0.25;
      break;
    }
    case 'wrench': {
      const q = Math.sin(t * 2.4 + o);
      arm(R, 0.95 + q * 0.25, 0.1, -0.25, 0.75 - q * 0.25, q * 0.2);
      arm(L, 0.95, 0.1, -0.3, 0.7);
      C.rotation.set(0, q * 0.1, -0.2);
      nod -= 0.1;
      break;
    }
    case 'weld':
      kneel();
      arm(R, 0.95 + Math.sin(t * 13) * 0.015, 0.05, -0.2, 0.55, 0.15);
      arm(L, 0.9, 0.05, -0.35, 0.6);
      C.rotation.z = -0.3;
      nod -= 0.15;
      break;
    case 'gun':
      seat();
      arm(L, 1.1, 0.12, -0.15, 0.45, 0.1);
      arm(R, 1.1, 0.12, -0.15, 0.45, 0.1);
      C.rotation.set(0, Math.sin(t * 0.8 + o) * 0.12, -0.08);
      break;
    case 'tend':
    case 'cook': {
      const a = t * 3 + o;
      arm(R, 0.8 + Math.sin(a) * 0.08, 0.1, -0.25 + Math.cos(a) * 0.12, 0.75, 0);
      arm(L, 0.65, 0.15, -0.1, 0.9);
      nod -= 0.3;
      C.rotation.z = -0.1;
      break;
    }
    case 'drill':
      arm(R, 0.95 + Math.sin(t * 38) * 0.012, 0.08, -0.22, 0.6, 0.1);
      arm(L, 0.95 + Math.sin(t * 38 + 1) * 0.012, 0.08, -0.32, 0.6, 0.1);
      C.rotation.z = -0.24;
      leg(ll, 0.35, 0.35, -0.05);
      leg(rl, -0.28, 0.12, 0.15);
      P.position.y -= 0.09;
      break;
    case 'hose':
      arm(R, 0.45, 0.12, -0.1, 0.95);
      arm(L, 0.95, 0.08, -0.35, 0.45);
      C.rotation.set(0, Math.sin(t * 1.2 + o) * 0.35, -0.14);
      leg(ll, 0.32, 0.3);
      leg(rl, -0.25, 0.1, 0.12);
      P.position.y -= 0.07;
      break;
    case 'pump': {
      const q = Math.sin(t * 3.4 + o);
      arm(L, 0.95 + q * 0.42, 0.08, -0.15, 0.5 - q * 0.2);
      arm(R, 0.95 + q * 0.42, 0.08, -0.15, 0.5 - q * 0.2);
      C.rotation.z = -0.24 + q * 0.14;
      break;
    }
    case 'talk': {
      const q = Math.sin(t * 2.1 + o), k = Math.sin(t * 3.3 + o * 2);
      arm(R, 0.55 + q * 0.2, 0.15, -0.05, 1.1 + k * 0.25, q * 0.2);
      arm(L, 0.15 + k * 0.1, 0.12, -0.2, 0.5 + Math.max(0, k) * 0.4);
      C.rotation.y += q * 0.05;
      j[m.jaw].rotation.z = -Math.abs(Math.sin(t * 9)) * Math.max(0, Math.sin(t * 1.3)) * 0.12;
      break;
    }
    case 'salute':
      arm(R, 1.2, 0.75, -0.35, 2.15, 0.1);
      break;
    case 'guard':
      arm(R, 0.42, 0.06, -0.12, 0.95, 0.0);
      arm(L, 0.72, 0.04, -0.5, 0.72, 0.1);
      turn += Math.sin(t * 0.35 + o) * 0.5;
      leg(ll, 0.12, 0.08, -0.02, 0.09);
      leg(rl, -0.08, 0.05, 0.08, 0.09);
      break;
    case 'clip': {
      arm(L, 0.62, 0.05, -0.35, 1.1);
      arm(R, 0.72 + Math.sin(t * 6 + o) * 0.03, 0.08, -0.4, 1.15 + Math.sin(t * 5) * 0.05);
      nod -= 0.32;
      break;
    }
    case 'curl':
    case 'lift': {
      const q = (Math.sin(t * 1.1 + o) + 1) / 2;
      P.position.y -= (1 - q) * 0.45;
      leg(ll, 0.95 * (1 - q), 1.25 * (1 - q), 0.3 * (1 - q));
      leg(rl, 0.9 * (1 - q), 1.25 * (1 - q), 0.35 * (1 - q));
      C.rotation.z = -0.55 * (1 - q) - 0.05;
      arm(L, 0.75, 0.04, -0.1, 0.55 + q * 0.5);
      arm(R, 0.75, 0.04, -0.1, 0.55 + q * 0.5);
      break;
    }
  }
  H.rotation.set(0, Math.max(-1.1, Math.min(1.1, turn)), -C.rotation.z * 0.7 + Math.max(-0.5, Math.min(0.5, nod)), 'YZX');
}
