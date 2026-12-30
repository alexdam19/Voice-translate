import * as THREE from 'three';
import type { Built } from '../creature3d/kit';
import { PALMS, pumpSwing, U, type Gait, type Hold, type Motion } from '../creature3d/motion';
import { lookOf, PERSON_H, personModel, posePerson, type Act } from '../creature3d/people';
import { equip, tool, TOOLS_FOR } from './tools';

/** The people close enough to be somebody: each with joints of their own, easing from one job into the next. */
export class Actor {
  readonly root: THREE.Group;
  readonly joints: THREE.Object3D[];
  readonly mesh: THREE.SkinnedMesh;
  /** The frame it was last used in. */
  seen = 0;
  /** Where they're facing and looking, eased. */
  fresh = true;
  rot = 0;
  look = 0;
  up = 0;
  private act = '';
  private from: Float32Array;
  private fade = 0;
  private held: THREE.Mesh[] = [];
  private names: readonly string[] = [];

  constructor(readonly built: Built, readonly key: string) {
    const c = built.sculpt.copy(built.mesh);
    this.root = c.root;
    this.joints = c.joints;
    this.mesh = c.mesh;
    // (Left to itself the renderer would measure every point of it, joints and all.)
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.7, 0), 3);
    this.from = new Float32Array(c.joints.length * 4 + 3);
    this.root.rotation.order = 'YXZ';
  }

  /** Poses them; a change of job is eased into over a third of a second. */
  pose(act: Act, t: number, id: number, look: number, up: number, more: Motion, dt: number): void {
    const j = this.joints, m = this.built.man!, F = this.from, pel = j[m.pel].position;
    if (act !== this.act) {
      if (this.act) {
        j.forEach((o, i) => o.quaternion.toArray(F, i * 4));
        pel.toArray(F, j.length * 4);
        this.fade = 1;
      }
      this.act = act;
    }
    if (m.body) posePerson(j, m, act, t, id, look, up, more);
    // (The robots' stride is a clock of their own.)
    else posePerson(j, m, act, act === 'walk' && more.gait ? (more.gait.phase * Math.PI * 2) / 7.2 : t, act === 'walk' && more.gait ? 0 : id, look, up);
    if (this.fade > 0) {
      this.fade = Math.max(0, this.fade - dt / 0.36);
      const e = this.fade, k = 1 - e * e * (3 - 2 * e);
      for (let i = 1; i < j.length; i++) {
        q0.fromArray(F, i * 4).slerp(j[i].quaternion, k);
        j[i].quaternion.copy(q0);
      }
      pel.lerp(v0.fromArray(F, j.length * 4), 1 - k);
    }
    const names = this.fade < 0.5 ? TOOLS_FOR[act] ?? NONE : this.names;
    if (m.body && names !== this.names) {
      this.held = equip(m, j, this.held, names);
      this.names = names;
    }
    if (names[0] === 'crate' && this.held[0]) carry(this.held[0]);
  }
}
const NONE: readonly string[] = [];
const q0 = new THREE.Quaternion(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
/** A crate sits between the two hands. */
function carry(o: THREE.Mesh): void {
  o.position.addVectors(PALMS[0], PALMS[1]).multiplyScalar(0.5);
  o.position.y += 0.02;
}

/** What you're doing with your hands. */
export type Doing = 'none' | 'spray' | 'pump' | 'mend' | 'press' | 'talk';
/** Your own body, as the walking hands it over: where you are, how you're moving, what you're at. */
export interface Self {
  x: number;
  z: number;
  /** The floor under you, and your eyes above it. */
  y: number;
  eye: number;
  yaw: number;
  pitch: number;
  gait: Gait;
  /** Which way you're going, from the way you're looking (radians, clockwise). */
  way: number;
  dip: number;
  lean: number;
  doing: Doing;
  /** Seconds you've been doing it. */
  t: number;
  /** The pump's bar, when that's what you're at: its pivot, which way it faces, how far over. */
  lever: { x: number; y: number; z: number; rot: number; s: number } | null;
}

/** A hand in front of your eyes: ahead, to the right, up (metres), which way it points and its thumb, how far taken up. */
interface Grip {
  p: THREE.Vector3;
  f: THREE.Vector3;
  th: THREE.Vector3;
  k: number;
}
const HEIGHT = 1.78;

/**
 * You. The same body as everyone else aboard, seen from inside its head: look down and there are your boots walking,
 * your coat, your hands swinging; run and they come up in front of you; and they do whatever you're doing.
 */
export class Me {
  private a: Actor | null = null;
  private yaw = 0;
  private turnT = 0;
  private phase = 0;
  private grips: Grip[] = [0, 1].map(() => ({ p: new THREE.Vector3(0.3, 0, -0.5), f: new THREE.Vector3(1, 0, 0), th: new THREE.Vector3(0, 1, 0), k: 0 }));
  private held: THREE.Mesh[] = [];
  private had: Doing = 'none';
  private lastYaw = 0;
  private lastPitch = 0;
  private lag = new THREE.Vector2();
  /** The end of the nozzle, in the world. */
  readonly nozzle = new THREE.Vector3();

  /** Makes the body, a little at a time; true once it's there. */
  ready(ms: number): boolean {
    if (this.a) return true;
    const b = personModel({ ...lookOf(17, 'officer', '#28303c', '#d0a848'), cut: 'crop', skin: '#c8906a' }, 2);
    if (!b.sculpt.ready && !b.grow(ms)) return false;
    this.a = new Actor(b, 'me');
    // You don't see your own head (but the light does).
    const h = this.a.joints[b.man!.head];
    h.scale.setScalar(0.0001);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 9), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    cap.position.y = 0.3;
    cap.castShadow = true;
    this.a.joints[b.man!.body!.neck].add(cap);
    return true;
  }
  get root(): THREE.Object3D | null {
    return this.a?.root ?? null;
  }

  update(s: Self, time: number, dt: number): void {
    const a = this.a;
    if (!a) return;
    const man = a.built.man!, sc = HEIGHT / PERSON_H, moving = Math.min(1, s.gait.speed / 0.5);
    // Your feet go the way you're going; standing, they stay put until you've turned well round, then step after.
    // (Going backwards, the stride runs backwards.)
    let way = s.way;
    if (Math.abs(way) > 1.75) way -= Math.sign(way) * Math.PI;
    const want = s.yaw + way * 0.72 * moving, off = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
    if (Math.abs(off) > 0.85) this.turnT = 0.45;
    this.turnT = Math.max(0, this.turnT - dt);
    const rate = Math.max(moving * 9, this.turnT > 0 ? 6 : 0);
    this.yaw += off * Math.min(1, dt * rate);
    if (Math.abs(off) > 1.25) this.yaw += off - Math.sign(off) * 1.25;
    const steps = this.turnT > 0 && moving < 0.3 ? 0.55 : 0;
    this.phase = steps ? this.phase + dt * 1.3 : s.gait.phase;
    const gait: Gait = { phase: this.phase, speed: Math.max(s.gait.speed, steps), run: s.gait.run };
    const side = Math.atan2(Math.sin(s.yaw - this.yaw), Math.cos(s.yaw - this.yaw)), c = Math.cos(this.yaw), n = Math.sin(this.yaw);

    /* What the hands want: in front of the eyes, following where you look. */
    const G = this.grips, set = (i: number, p: [number, number, number], f: [number, number, number], th: [number, number, number]): void => {
      const g = G[i], e = g.k < 0.02 ? 1 : 1 - Math.exp(-dt * 16);
      g.p.lerp(v0.set(...p), e);
      g.f.lerp(v0.set(...f).normalize(), e);
      g.th.lerp(v0.set(...th).normalize(), e);
      on[i] = 1;
    };
    const on = [0, 0];
    let cr: Hold['curl'] = 'fist', cll: Hold['curl'] = 'fist', follow = 1, lever = false;
    switch (s.doing) {
      case 'spray': {
        const q = Math.sin(time * 31) * 0.003, w = Math.sin(time * 2.1) * 0.03;
        set(1, [0.27, 0.3, -0.5], [0.9, -0.1, -0.25], [0.35, 0.95, 0]);
        set(0, [0.5, -0.02 + w, -0.21 + q], [1, 0.02, 0.05 + w], [0.05, 1, 0.12]);
        follow = 0.85;
        break;
      }
      case 'mend': {
        // Round a nut: pull down, ease back, now and then a new bite of it.
        const u = (s.t / 1.05) % 1, e = u < 0.5 ? u * 2 : 2 - u * 2, x = e * e * (3 - 2 * e), g = 0.85 - x * 1.25;
        set(1, [0.52, 0.03 + Math.cos(g) * 0.21, -0.2 + Math.sin(g) * 0.21], [0.95, -0.12, -0.2 * Math.cos(g)], [0.05, -Math.sin(g), -Math.cos(g)]);
        set(0, [0.54, -0.2, -0.25], [0.35, 0.85, 0.35], [-0.1, -0.3, 0.9]);
        cll = 'flat';
        break;
      }
      case 'press': {
        const e = Math.sin(Math.min(1, s.t / 0.6) * Math.PI) ** 0.8;
        set(1, [0.3 + 0.3 * e, 0.17 - 0.06 * e, -0.36 + 0.26 * e], [1, 0.12, -0.08], [0.1, 0.35, -1]);
        cr = 'point';
        break;
      }
      case 'talk': {
        const e = Math.sin(Math.min(1, s.t / 1.7) * Math.PI) ** 0.6, w = Math.sin(s.t * 5);
        set(1, [0.36 + 0.07 * e, 0.24, -0.5 + 0.24 * e + w * 0.012], [0.85, 0.2 + w * 0.08, -0.35], [0.05, 0.5, 0.75]);
        cr = 'flat';
        break;
      }
      case 'pump': {
        if (!s.lever) break;
        const l = s.lever, q = Math.cos(l.s), w = Math.sin(l.s), lx = -0.14 * q - 0.3 * w, ly = -0.14 * w + 0.3 * q, lc = Math.cos(l.rot), ln = Math.sin(l.rot);
        // Straight onto the bar, wherever it is.
        for (const i of [0, 1]) {
          const sd = i ? 0.12 : -0.12, wx = l.x + lx * lc - sd * ln, wz = l.z + lx * ln + sd * lc, dx = wx - s.x, dz = wz - s.z;
          G[i].p.set(dx * Math.cos(s.yaw) + dz * Math.sin(s.yaw), -dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw), l.y + ly - s.y - s.eye);
          G[i].f.set(0.88, 0, -0.42);
          G[i].th.set(0, i ? -1 : 1, 0.05);
          on[i] = 1;
        }
        follow = 0;
        lever = true;
        break;
      }
      default: {
        const run = Math.min(1, s.gait.run * moving);
        if (run > 0.05) {
          // Running, the fists come up into view in turn.
          const sw = Math.cos(s.gait.phase * Math.PI * 2 - 0.22);
          for (const i of [0, 1]) {
            const w = i ? -sw : sw, sd = i ? 1 : -1, fw = Math.max(0, w);
            set(i, [0.3 + w * 0.17, sd * (0.27 - fw * 0.13), -0.42 + w * 0.12 + fw * 0.05], [0.75, sd * -(0.2 + fw * 0.25), 0.35 + fw * 0.35], [-0.35, sd * -0.12, 1]);
            on[i] = run;
          }
          follow = 0.45;
        }
      }
    }
    // Hands lag a touch behind a quick turn of the head.
    const ty = Math.atan2(Math.sin(s.yaw - this.lastYaw), Math.cos(s.yaw - this.lastYaw)) / Math.max(dt, 1e-3), tp = (s.pitch - this.lastPitch) / Math.max(dt, 1e-3);
    this.lastYaw = s.yaw;
    this.lastPitch = s.pitch;
    this.lag.x += (Math.max(-0.07, Math.min(0.07, -ty * 0.014)) - this.lag.x) * Math.min(1, dt * 9);
    this.lag.y += (Math.max(-0.05, Math.min(0.05, tp * 0.012)) - this.lag.y) * Math.min(1, dt * 9);
    // From before the eyes to the body's own space.
    const pit = s.pitch * follow, cp = Math.cos(pit), sp = Math.sin(pit), r = Math.cos(side), q = Math.sin(side), K = 1 / (sc * U);
    const bx = s.x - (0.1 + Math.max(0, s.pitch) * 0.04) * Math.cos(s.yaw), bz = s.z - (0.1 + Math.max(0, s.pitch) * 0.04) * Math.sin(s.yaw);
    const turn = (v: THREE.Vector3, o: THREE.Vector3): THREE.Vector3 => {
      const f = v.x * cp + v.z * sp, u = -v.x * sp + v.z * cp;
      return o.set(f * r - v.y * q, u, f * q + v.y * r);
    };
    const holds = G.map((g, i): Hold | null => {
      g.k += (on[i] - g.k) * Math.min(1, dt * (on[i] > g.k ? 10 : 6));
      if (g.k < 0.02) return null;
      const lx = lever ? 0 : 1;
      turn(v1.set(g.p.x, g.p.y + this.lag.x * lx, g.p.z + this.lag.y * lx), v0);
      // (The eyes stand a little ahead of the body.)
      const ox = s.x - bx, oz = s.z - bz;
      v0.x += ox * c + oz * n;
      v0.z += -ox * n + oz * c;
      v0.y += s.eye;
      const f = turn(g.f, v1), p: [number, number, number] = [v0.x * K, v0.y * K, v0.z * K], fd: [number, number, number] = [f.x, f.y, f.z], t = turn(g.th, v2);
      return { p, f: fd, th: [t.x, t.y, t.z], curl: i ? cr : cll, k: g.k, pole: [-0.35, -1, i ? 0.6 : -0.6] };
    });
    a.root.scale.setScalar(sc);
    a.root.position.set(bx, s.y, bz);
    a.root.rotation.set(0, -this.yaw, 0, 'YXZ');
    a.pose('walk', time, 0, Math.max(-1.2, Math.min(1.2, -side)), -s.pitch * 0.6, { gait, twist: -side * 0.75, dip: s.dip / sc / 1, lean: s.lean + Math.max(0, s.pitch - 0.5) * 0.12, left: holds[0], right: holds[1] }, dt);
    if (s.doing !== this.had) {
      this.had = s.doing;
      this.held = equip(man, a.joints, this.held, s.doing === 'spray' ? ['bottle', 'nozzle'] : s.doing === 'mend' ? ['spanner'] : NONE);
    }
    if (s.doing === 'spray') {
      a.root.updateMatrixWorld(true);
      this.held[1].localToWorld(this.nozzle.set(0, -0.46, 0));
    }
  }
}

/** The pump's handle on its own pivot, for whoever works it. */
export class Lever {
  readonly mesh = tool('lever');
  constructor(readonly x: number, readonly y: number, readonly z: number, readonly rot: number) {
    this.mesh.position.set(x, y, z);
    this.set(0.1);
  }
  s = 0;
  set(s: number): void {
    this.s = s;
    this.mesh.rotation.set(0, -this.rot, s, 'YXZ');
  }
  worked(t: number, id: number): void {
    this.set(pumpSwing(t, id));
  }
}
