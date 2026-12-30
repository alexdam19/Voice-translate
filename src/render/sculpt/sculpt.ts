import * as THREE from 'three';
import type { Skin } from './loft';

/**
 * Sculpting in code. A model is laid out as a skeleton and a set of simple masses (ellipsoids, tapered limbs, rounded
 * boxes, and cuts); the masses melt into one another as a distance field, which is skinned with a fine mesh, so a
 * shoulder flows into an arm the way flesh does instead of one ball stuck on another. Hard parts (plate, horns, teeth,
 * guns) go on as bevelled solids. Every vertex then gets its colour, how rough and metallic it is and which surface
 * pattern it wears (hide, scale, cloth, plate...), the occlusion of everything round it, and which bones move it. The
 * whole thing is one mesh and one draw call (see material.ts for the shader that reads it).
 *
 * Models face +X, Y up, and are sculpted standing straight, every bone unrotated.
 */

export type Kind = 'skin' | 'scale' | 'cloth' | 'metal' | 'rock' | 'fur' | 'chitin' | 'bone' | 'smooth' | 'paint' | 'rubber' | 'gold' | 'chrome' | 'flesh' | 'glow' | 'glass' | 'wood' | 'leather' | 'face';

/** rough, metal, glow, pattern (see material.ts). */
export const SURF: Record<Kind, [number, number, number, number]> = {
  smooth: [0.55, 0, 0, 0], face: [0.5, 0, 0, 0], skin: [0.62, 0, 0, 1], flesh: [0.32, 0, 0, 1], scale: [0.42, 0.06, 0, 2], cloth: [0.95, 0, 0, 3], metal: [0.42, 0.78, 0, 4], rock: [0.95, 0, 0, 5],
  fur: [1, 0, 0, 6], chitin: [0.24, 0.14, 0, 7], bone: [0.6, 0, 0, 5], paint: [0.48, 0.32, 0, 4], rubber: [0.85, 0, 0, 0], gold: [0.28, 0.95, 0, 4], chrome: [0.16, 1, 0, 0], glow: [1, 0, 1, 0],
  glass: [0.06, 0.4, 0, 0], wood: [0.62, 0, 0, 6], leather: [0.6, 0, 0, 0],
};

export type V3 = readonly [number, number, number];

interface MassOpts {
  /** How softly it melts into what's already there. */
  k?: number;
  /** Euler turn (XYZ). */
  r?: V3;
  /** What it's made of. */
  s?: Kind;
  /** Surface noise: height and grain. */
  n?: number;
  f?: number;
  /** Cut it out instead. */
  cut?: boolean;
  /** Only paints what it touches: no shape of its own. */
  paint?: boolean;
}

interface Mass {
  t: 0 | 1 | 2;
  /** Which piece of flesh it belongs to (pieces don't melt into each other). */
  g: number;
  bone: number;
  /** Centre (or one end), the other end less this one. */
  x: number;
  y: number;
  z: number;
  ax: number;
  ay: number;
  az: number;
  ra: number;
  rb: number;
  rc: number;
  round: number;
  /** World to local turn (rows). */
  m: number[] | null;
  k: number;
  cut: boolean;
  paint: boolean;
  n: number;
  f: number;
  col: THREE.Color;
  surf: [number, number, number, number];
  /** Bounding ball. */
  bx: number;
  by: number;
  bz: number;
  br: number;
}

const cols = new Map<string, THREE.Color>();
export function lin(hex: string): THREE.Color {
  let c = cols.get(hex);
  if (!c) cols.set(hex, (c = new THREE.Color(hex)));
  return c;
}

export function tint(hex: string, k: number): string {
  const c = new THREE.Color(hex);
  if (k >= 0) c.lerp(new THREE.Color('#ffffff'), k);
  else c.multiplyScalar(1 + k);
  return `#${c.getHexString()}`;
}
export const blend = (a: string, b: string, k: number): string => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;

/** Value noise in space, -1..1. */
function h3(x: number, y: number, z: number): number {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
}
export function noise3(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const a = h3(i, j, k), b = h3(i + 1, j, k), c = h3(i, j + 1, k), d = h3(i + 1, j + 1, k);
  const e = h3(i, j, k + 1), f = h3(i + 1, j, k + 1), g = h3(i, j + 1, k + 1), h = h3(i + 1, j + 1, k + 1);
  const p = a + (b - a) * u, q = c + (d - c) * u, r = e + (f - e) * u, s = g + (h - g) * u;
  const m = p + (q - p) * v, n = r + (s - r) * v;
  return m + (n - m) * w;
}
export const fbm3 = (x: number, y: number, z: number): number => noise3(x, y, z) * 0.6 + noise3(x * 2.1 + 5, y * 2.1, z * 2.1) * 0.3 + noise3(x * 4.3, y * 4.3 + 9, z * 4.3) * 0.15;

function distTo(m: Mass, px: number, py: number, pz: number): number {
  let x = px - m.x, y = py - m.y, z = pz - m.z;
  if (m.t === 1) {
    // A tapered limb with round ends.
    const l2 = m.ax * m.ax + m.ay * m.ay + m.az * m.az;
    let t = l2 > 0 ? (x * m.ax + y * m.ay + z * m.az) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    x -= m.ax * t;
    y -= m.ay * t;
    z -= m.az * t;
    return Math.sqrt(x * x + y * y + z * z) - (m.ra + (m.rb - m.ra) * t);
  }
  if (m.m) {
    const r = m.m, a = x, b = y, c = z;
    x = r[0] * a + r[1] * b + r[2] * c;
    y = r[3] * a + r[4] * b + r[5] * c;
    z = r[6] * a + r[7] * b + r[8] * c;
  }
  if (m.t === 0) {
    const a = x / m.ra, b = y / m.rb, c = z / m.rc;
    const k0 = Math.sqrt(a * a + b * b + c * c);
    if (k0 < 1e-6) return -Math.min(m.ra, m.rb, m.rc);
    const a2 = a / m.ra, b2 = b / m.rb, c2 = c / m.rc;
    return (k0 * (k0 - 1)) / Math.sqrt(a2 * a2 + b2 * b2 + c2 * c2);
  }
  const qx = Math.abs(x) - m.ra + m.round, qy = Math.abs(y) - m.rb + m.round, qz = Math.abs(z) - m.rc + m.round;
  const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0, oz = qz > 0 ? qz : 0;
  return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(0, Math.max(qx, qy, qz)) - m.round;
}

export interface Bone {
  o: THREE.Object3D;
  /** Where it is at rest (model space). */
  x: number;
  y: number;
  z: number;
  /** Which piece of flesh it moves. */
  g: number;
  /** The joint it hangs from (-1 the root). */
  up: number;
}

interface Solid {
  g: THREE.BufferGeometry;
  bone: number;
  col: THREE.Color;
  surf: [number, number, number, number];
  /** Its own shade is baked from the rest of the model only (its stand-in mass is skipped). */
  own: number;
}

const tmpE = new THREE.Euler(), tmpM = new THREE.Matrix4();
const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** Detail of the hard parts' round shapes: 1 full, less for things far off. */
export interface SculptOpts {
  /** Mesh fineness (model units per cell). */
  cell: number;
  /** Round shapes' smoothness (1 full). */
  q?: number;
  /** People: smooth skin and plain cloth, with none of the hide, weave or wear patterns monsters and machines have. */
  plain?: boolean;
}

export class Sculpt {
  readonly root = new THREE.Group();
  readonly bones: Bone[] = [];
  private masses: Mass[] = [];
  /** Stand-ins for the hard parts, for occlusion only. */
  private shade: Mass[] = [];
  private solids: Solid[] = [];
  /** Ringed skins (see loft.ts), and which part of the body each stand-in for shade is. */
  private skins: Skin[] = [];
  private parts = new Map<Mass, number>();
  readonly q: number;

  constructor(readonly opt: SculptOpts) {
    this.q = opt.q ?? 1;
    this.bones.push({ o: this.root, x: 0, y: 0, z: 0, g: 0, up: -1 });
  }

  /**
   * A joint at a place in the model (its parent another joint; 0 is the root). `apart` starts another piece of flesh: a
   * limb that has to swing clear of the body without webbing to it (its own joints go with it).
   */
  bone(parent: number, x: number, y: number, z: number, apart = false): number {
    const p = this.bones[parent];
    const o = new THREE.Group();
    o.position.set(x - p.x, y - p.y, z - p.z);
    p.o.add(o);
    this.bones.push({ o, x, y, z, g: apart ? this.bones.length : p.g, up: parent });
    return this.bones.length - 1;
  }

  private fine = new Map<number, number>();
  /** Meshes a joint's piece finer (or coarser) than the rest: a face, a hand. */
  detail(b: number, k: number): this {
    this.fine.set(this.bones[b].g, k);
    return this;
  }

  private surf(s: Kind): (typeof SURF)[Kind] {
    const v = SURF[s];
    return this.opt.plain && s !== 'fur' ? [v[0], v[1], v[2], 0] : v;
  }

  /** Every joint, in order. */
  joints(): THREE.Object3D[] {
    return this.bones.map((_, i) => this.joint(i));
  }

  joint(b: number): THREE.Object3D {
    return this.bones[b].o;
  }

  private mass(t: 0 | 1 | 2, bone: number, c: V3, a: V3, ra: number, rb: number, rc: number, round: number, col: string, o: MassOpts): Mass {
    let m: number[] | null = null;
    if (o.r) {
      tmpM.makeRotationFromEuler(tmpE.set(o.r[0], o.r[1], o.r[2]));
      const e = tmpM.elements;
      m = [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]];
    }
    const noisy = this.opt.plain ? Math.min(0.003, o.n ?? 0) : o.n ?? 0;
    const cap = t === 1;
    const br = (cap ? Math.hypot(a[0], a[1], a[2]) / 2 + Math.max(ra, rb) : t === 0 ? Math.max(ra, rb, rc) : Math.hypot(ra, rb, rc)) + noisy;
    return {
      t, g: this.bones[bone].g, bone, x: c[0], y: c[1], z: c[2], ax: a[0], ay: a[1], az: a[2], ra, rb, rc, round, m, k: o.k ?? 0.08, cut: !!o.cut, paint: !!o.paint, n: noisy, f: o.f ?? 6,
      col: lin(col), surf: this.surf(o.s ?? 'skin'), bx: c[0] + (cap ? a[0] / 2 : 0), by: c[1] + (cap ? a[1] / 2 : 0), bz: c[2] + (cap ? a[2] / 2 : 0), br,
    };
  }

  /** An egg of flesh. */
  ell(bone: number, c: V3, r: V3 | number, col: string, o: MassOpts = {}): this {
    const q: V3 = typeof r === 'number' ? [r, r, r] : r;
    this.masses.push(this.mass(0, bone, c, [0, 0, 0], q[0], q[1], q[2], 0, col, o));
    return this;
  }

  /** A tapered limb from one point to another. */
  limb(bone: number, a: V3, b: V3, ra: number, rb: number, col: string, o: MassOpts = {}): this {
    this.masses.push(this.mass(1, bone, a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ra, rb, 0, 0, col, o));
    return this;
  }

  /** A slab with rounded edges (half sizes). */
  slab(bone: number, c: V3, h: V3, round: number, col: string, o: MassOpts = {}): this {
    this.masses.push(this.mass(2, bone, c, [0, 0, 0], h[0], h[1], h[2], Math.min(round, h[0], h[1], h[2]), col, o));
    return this;
  }

  /** A ringed skin over the skeleton: a body, or what it wears. */
  skin(k: Skin): this {
    this.skins.push(k);
    return this;
  }

  /** Something that only casts its shade on the skins round it (part `tag` of the body): an egg, or a limb to `b`. */
  stand(tag: number, a: V3, r: V3 | number, b?: V3, rb?: number): this {
    const q: V3 = typeof r === 'number' ? [r, r, r] : r;
    const m = b ? this.mass(1, 0, a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q[0], rb ?? q[0], 0, 0, '#000000', {}) : this.mass(0, 0, a, [0, 0, 0], q[0], q[1], q[2], 0, '#000000', {});
    this.shade.push(m);
    this.parts.set(m, tag);
    return this;
  }

  /* ---- hard parts ---- */

  /** Any geometry already in model space. */
  solid(bone: number, g: THREE.BufferGeometry, col: string, s: Kind = 'metal', shade?: Mass): this {
    const own = shade ? this.shade.push(shade) - 1 : -1;
    this.solids.push({ g, bone, col: lin(col), surf: this.surf(s), own });
    return this;
  }

  /** A bevelled block (half sizes), turned `r`. */
  block(bone: number, c: V3, h: V3, col: string, s: Kind = 'metal', r?: V3, bevel = 0.18): this {
    const g = bevelBox(h[0], h[1], h[2], Math.min(h[0], h[1], h[2]) * bevel);
    place(g, c, r);
    return this.solid(bone, g, col, s, this.mass(2, bone, c, [0, 0, 0], h[0], h[1], h[2], 0.01, col, { r }));
  }

  /** A round bar or barrel from one point to another. */
  rod(bone: number, a: V3, b: V3, ra: number, rb: number, col: string, s: Kind = 'metal', seg = 14): this {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.max(5, Math.round(seg * this.q));
    const bv = Math.min(ra, rb, l / 2) * 0.16;
    const pts = [new THREE.Vector2(0.0001, 0), new THREE.Vector2(Math.max(0.0001, ra - bv), 0), new THREE.Vector2(ra, bv), new THREE.Vector2(rb, l - bv), new THREE.Vector2(Math.max(0.0001, rb - bv), l), new THREE.Vector2(0.0001, l)];
    const g = hardLathe(pts, n);
    along(g, a, b);
    return this.solid(bone, g, col, s, this.mass(1, bone, a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ra, rb, 0, 0, col, {}));
  }

  /** Something turned on a lathe: [radius, distance along] pairs, from `a` towards `b`. */
  turned(bone: number, a: V3, b: V3, prof: readonly (readonly [number, number])[], col: string, s: Kind = 'metal', seg = 18): this {
    const g = hardLathe(prof.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), Math.max(6, Math.round(seg * this.q)));
    along(g, a, b);
    const R = Math.max(...prof.map((p) => p[0])), l = prof[prof.length - 1][1], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
    return this.solid(bone, g, col, s, this.mass(1, bone, a, [((b[0] - a[0]) / d) * l, ((b[1] - a[1]) / d) * l, ((b[2] - a[2]) / d) * l], R * 0.8, R * 0.8, 0, 0, col, {}));
  }

  /** A curved horn, claw, tooth or tusk: from `a`, tipped at `b`, bowed by `bend`. */
  horn(bone: number, a: V3, b: V3, r: number, col: string, bend: V3 = [0, 0, 0], s: Kind = 'bone', rings = 6): this {
    const n = Math.max(3, Math.round(7 * this.q)), m = Math.max(2, Math.round(rings * this.q));
    const pos: number[] = [], idx: number[] = [];
    const mid: V3 = [(a[0] + b[0]) / 2 + bend[0], (a[1] + b[1]) / 2 + bend[1], (a[2] + b[2]) / 2 + bend[2]];
    const P = (t: number, i: number): number => (1 - t) * (1 - t) * a[i] + 2 * t * (1 - t) * mid[i] + t * t * b[i];
    for (let i = 0; i <= m; i++) {
      const t = i / m;
      _a.set(P(Math.min(1, t + 0.02), 0) - P(Math.max(0, t - 0.02), 0), P(Math.min(1, t + 0.02), 1) - P(Math.max(0, t - 0.02), 1), P(Math.min(1, t + 0.02), 2) - P(Math.max(0, t - 0.02), 2)).normalize();
      _q.setFromUnitVectors(UP, _a);
      const rr = r * (1 - t) * (1 + (i % 2) * 0.05) + r * 0.02;
      for (let j = 0; j < n; j++) {
        const an = (j / n) * Math.PI * 2;
        _b.set(Math.cos(an) * rr, 0, Math.sin(an) * rr).applyQuaternion(_q);
        pos.push(P(t, 0) + _b.x, P(t, 1) + _b.y, P(t, 2) + _b.z);
        if (i < m) {
          const p = i * n + j, q2 = i * n + ((j + 1) % n);
          idx.push(p, p + n, q2, q2, p + n, q2 + n);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.solids.push({ g, bone, col: lin(col), surf: this.surf(s), own: -1 });
    return this;
  }

  /** A round bar bent through points (ribs, hoses, cables). */
  tube(bone: number, pts: readonly V3[], ra: number, rb: number, col: string, s: Kind = 'metal', seg = 7): this {
    const n = Math.max(4, Math.round(seg * this.q)), pos: number[] = [], idx: number[] = [];
    const c = pts.length > 2 ? new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))) : null;
    const m = c ? Math.max(3, Math.round(pts.length * 2.2 * this.q)) : 1;
    const A = new THREE.Vector3(...pts[0]), B = new THREE.Vector3(...pts[pts.length - 1]), P = new THREE.Vector3(), T = new THREE.Vector3();
    for (let i = 0; i <= m; i++) {
      const t = i / m;
      if (c) {
        c.getPoint(t, P);
        c.getTangent(t, T);
      } else {
        P.lerpVectors(A, B, t);
        T.subVectors(B, A).normalize();
      }
      _q.setFromUnitVectors(UP, T);
      const r = ra + (rb - ra) * t;
      for (let j = 0; j < n; j++) {
        const an = (j / n) * Math.PI * 2;
        _b.set(Math.cos(an) * r, 0, Math.sin(an) * r).applyQuaternion(_q);
        pos.push(P.x + _b.x, P.y + _b.y, P.z + _b.z);
        if (i < m) {
          const p = i * n + j, q2 = i * n + ((j + 1) % n);
          idx.push(p, p + n, q2, q2, p + n, q2 + n);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.solids.push({ g, bone, col: lin(col), surf: this.surf(s), own: -1 });
    return this;
  }

  ball(bone: number, c: V3, r: number | V3, col: string, s: Kind = 'smooth', seg = 14): this {
    const q: V3 = typeof r === 'number' ? [r, r, r] : r;
    const n = Math.max(6, Math.round(seg * this.q));
    const g = new THREE.SphereGeometry(1, n, Math.max(4, Math.round(n * 0.7))).scale(q[0], q[1], q[2]).translate(c[0], c[1], c[2]);
    return this.solid(bone, g, col, s, this.mass(0, bone, c, [0, 0, 0], q[0], q[1], q[2], 0, col, {}));
  }

  eye(bone: number, c: V3, r: number, col: string): this {
    const g = new THREE.SphereGeometry(r, Math.max(6, Math.round(10 * this.q)), Math.max(4, Math.round(7 * this.q))).translate(c[0], c[1], c[2]);
    this.solids.push({ g, bone, col: lin(col), surf: SURF.glow, own: -1 });
    return this;
  }

  ring(bone: number, c: V3, R: number, r: number, axis: V3, col: string, s: Kind = 'metal'): this {
    const g = new THREE.TorusGeometry(R, r, Math.max(4, Math.round(8 * this.q)), Math.max(8, Math.round(24 * this.q)));
    _q.setFromUnitVectors(_a.set(0, 0, 1), _b.set(axis[0], axis[1], axis[2]).normalize());
    g.applyQuaternion(_q).translate(c[0], c[1], c[2]);
    this.solids.push({ g, bone, col: lin(col), surf: this.surf(s), own: -1 });
    return this;
  }

  /** A flat outline (points in the plane across `n`), given thickness: fins, membranes, blades. */
  plate(bone: number, pts: readonly V3[], thick: number, col: string, s: Kind = 'metal'): this {
    // Fan from the first point, both faces and the rim.
    const n = new THREE.Vector3().subVectors(_a.set(...pts[1]), _b.set(...pts[0])).cross(new THREE.Vector3(...pts[2]).sub(new THREE.Vector3(...pts[0]))).normalize().multiplyScalar(thick / 2);
    const pos: number[] = [];
    const v = (p: V3, k: number): [number, number, number] => [p[0] + n.x * k, p[1] + n.y * k, p[2] + n.z * k];
    const tri = (a: V3, b: V3, c: V3): void => void pos.push(...a, ...b, ...c);
    const c0 = pts.reduce((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length, m[2] + p[2] / pts.length] as [number, number, number], [0, 0, 0] as [number, number, number]);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      tri(v(c0, 1.6), v(a, 0.4), v(b, 0.4));
      tri(v(c0, -1.6), v(b, -0.4), v(a, -0.4));
      tri(v(a, 0.4), v(a, -0.4), v(b, 0.4));
      tri(v(b, 0.4), v(a, -0.4), v(b, -0.4));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    this.solids.push({ g, bone, col: lin(col), surf: this.surf(s), own: -1 });
    return this;
  }

  /* ---- reading the field ---- */

  private field(x: number, y: number, z: number, list: Mass[]): number {
    let d = 1e9;
    let na = 0, nf = 0;
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (m.paint) continue;
      const e = distTo(m, x, y, z);
      if (m.cut) {
        const h = Math.max(m.k - Math.abs(-e - d), 0) / m.k;
        d = Math.max(d, -e) + h * h * m.k * 0.25;
        continue;
      }
      if (m.n > 0 && e < 0.4 * m.br && m.n > na) {
        na = m.n;
        nf = m.f;
      }
      if (d > 1e8) d = e;
      else {
        const h = Math.max(m.k - Math.abs(e - d), 0) / m.k;
        d = Math.min(d, e) - h * h * m.k * 0.25;
      }
    }
    if (na > 0 && d < na * 4 && d > -na * 4) d -= fbm3(x * nf, y * nf, z * nf) * na;
    return d;
  }

  /** Everything near a point (for the fine evaluations round it). */
  private near(x: number, y: number, z: number, r: number, from: Mass[], out: Mass[]): Mass[] {
    out.length = 0;
    for (const m of from) {
      const dx = x - m.bx, dy = y - m.by, dz = z - m.bz, R = m.br + r + m.k;
      if (dx * dx + dy * dy + dz * dz < R * R) out.push(m);
    }
    return out;
  }

  /* ---- making the mesh ---- */

  geometry(): THREE.BufferGeometry {
    const w = this.work();
    for (;;) {
      const r = w.next();
      if (r.done) return r.value;
    }
  }

  /** The same, a slice at a time (each step a few milliseconds), so a new creature doesn't stall the game. */
  *work(): Generator<void, THREE.BufferGeometry> {
    const pos: number[] = [], nor: number[] = [], col: number[] = [], surf: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [];
    for (const g of new Set(this.masses.map((m) => m.g))) {
      const ms = this.masses.filter((m) => m.g === g);
      if (ms.some((m) => !m.cut && !m.paint)) yield* this.flesh(ms, this.opt.cell * (this.fine.get(g) ?? 1), pos, nor, col, surf, si, sw, idx);
    }
    for (const k of this.skins) yield* this.wrap(k, pos, nor, col, surf, si, sw, idx);
    // The hard parts: shaded by the flesh and by one another.
    const all = [...this.masses.filter((m) => !m.paint && !m.cut), ...this.shade];
    const act: Mass[] = [];
    let ns = 0;
    for (const s of this.solids) {
      if (++ns % 4 === 0) yield;
      const g = s.g;
      const p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute;
      const base = pos.length / 3;
      const skip = s.own >= 0 ? this.shade[s.own] : null;
      g.computeBoundingSphere();
      const bs = g.boundingSphere!;
      this.near(bs.center.x, bs.center.y, bs.center.z, bs.radius + 0.5, all, act);
      const others = act.filter((m) => m !== skip);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = n.getX(i), b = n.getY(i), c = n.getZ(i);
        pos.push(x, y, z);
        nor.push(a, b, c);
        let occ = 0;
        if (others.length) for (let k = 1; k <= 4; k++) {
          const t = 0.05 * k * k;
          let d = 1e9;
          for (const m of others) d = Math.min(d, distTo(m, x + a * t, y + b * t, z + c * t));
          occ += Math.max(0, t - Math.max(d, -0.1)) / (k * 0.6) / t * 0.32;
        }
        const ao = s.surf[2] > 0 ? 1 : Math.max(0.12, 1 - occ) * (0.78 + 0.22 * (b * 0.5 + 0.5));
        const w = s.surf[2] > 0 ? 1 : 1 + noise3(x * 5, y * 5, z * 5) * 0.09;
        col.push(s.col.r * w * ao, s.col.g * w * ao, s.col.b * w * ao);
        surf.push(...s.surf);
        si.push(s.bone, 0, 0, 0);
        sw.push(1, 0, 0, 0);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
      else for (let i = 0; i < p.count; i++) idx.push(base + i);
      g.dispose();
    }
    yield;
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(nor, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127)), 3, true));
    yield;
    out.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(col, (v) => Math.round(Math.sqrt(Math.max(0, Math.min(1, v))) * 255)), 3, true));
    out.setAttribute('surf', new THREE.BufferAttribute(Uint8Array.from(surf, (v, i) => (i % 4 === 3 ? v * 16 : Math.round(v * 255))), 4, true));
    yield;
    out.setAttribute('skinIndex', new THREE.BufferAttribute(Uint8Array.from(si), 4));
    out.setAttribute('skinWeight', new THREE.BufferAttribute(Uint8Array.from(sw, (v) => Math.round(v * 255)), 4, true));
    yield;
    out.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    return out;
  }

  /** A ringed skin's points: smooth normals, and the shade of the rest of the body. */
  private *wrap(k: Skin, pos: number[], nor: number[], col: number[], surf: number[], si: number[], sw: number[], idx: number[]): Generator<void> {
    const base = pos.length / 3, n = k.col.length, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(k.pos, 3));
    g.setIndex(k.idx);
    g.computeVertexNormals();
    const N = g.attributes.normal.array;
    for (let i = 0; i < n; i++) {
      if (i % 260 === 0) yield;
      const x = k.pos[i * 3], y = k.pos[i * 3 + 1], z = k.pos[i * 3 + 2], a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2];
      let occ = 0;
      for (let q = 1; q <= 3; q++) {
        const t = 0.045 * q * q;
        let d = 1e9;
        for (const m of this.shade) if (this.parts.has(m) && !(this.parts.get(m)! & k.tag[i])) d = Math.min(d, distTo(m, x + a * t, y + b * t, z + c * t));
        occ += (Math.max(0, t - Math.max(d, -0.1)) / t) * [0, 0.3, 0.2, 0.14][q];
      }
      const s = this.surf(k.kind[i]), h = lin(k.col[i]), w = Math.max(0.3, 1 - occ) * (0.82 + 0.18 * (b * 0.5 + 0.5)) * (1 + noise3(x * 2.4, y * 2.4, z * 2.4) * 0.035);
      pos.push(x, y, z);
      nor.push(a, b, c);
      col.push(h.r * w, h.g * w, h.b * w);
      surf.push(s[0], s[1], s[2], s[3]);
      const top = [...k.w[i]].filter((q) => q[1] > 0.015).sort((p, q) => q[1] - p[1]).slice(0, 4), sum = top.reduce((p, q) => p + q[1], 0) || 1;
      for (let q = 0; q < 4; q++) {
        si.push(top[q]?.[0] ?? 0);
        sw.push((top[q]?.[1] ?? 0) / sum);
      }
    }
    for (const i of k.idx) idx.push(base + i);
    g.dispose();
  }

  /** Skins the field: a coarse look for where the surface runs, then a fine net over it. */
  private *flesh(ms: Mass[], h: number, pos: number[], nor: number[], col: number[], surf: number[], si: number[], sw: number[], idx: number[]): Generator<void> {
    const B = 4;
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (const m of ms) {
      if (m.cut || m.paint) continue;
      x0 = Math.min(x0, m.bx - m.br);
      y0 = Math.min(y0, m.by - m.br);
      z0 = Math.min(z0, m.bz - m.br);
      x1 = Math.max(x1, m.bx + m.br);
      y1 = Math.max(y1, m.by + m.br);
      z1 = Math.max(z1, m.bz + m.br);
    }
    x0 -= h * 2;
    y0 -= h * 2;
    z0 -= h * 2;
    const bx = Math.ceil((x1 - x0) / h / B) + 1, by = Math.ceil((y1 - y0) / h / B) + 1, bz = Math.ceil((z1 - z0) / h / B) + 1;
    const nx = bx * B + 1, ny = by * B + 1, nz = bz * B + 1;
    const val = new Float32Array(nx * ny * nz).fill(1);
    const seen = new Uint8Array(val.length);
    const at = (i: number, j: number, k: number): number => i + nx * (j + ny * k);
    const act: Mass[] = [];
    const half = (B * h) / 2, diag = half * 1.7321;
    const live: number[] = [];
    for (let c = 0; c < bz; c++) for (let b = 0; b < by; b++) for (let a = 0; a < bx; a++) {
      if (a === 0 && b % 4 === 0) yield;
      const cx = x0 + (a * B + B / 2) * h, cy = y0 + (b * B + B / 2) * h, cz = z0 + (c * B + B / 2) * h;
      this.near(cx, cy, cz, diag, ms, act);
      if (!act.length) continue;
      const d = this.field(cx, cy, cz, act);
      // (Eggs' distances run short when they're flat, so look a little wider.)
      if (Math.abs(d) > diag * 1.9 + 0.02) {
        if (d < 0) for (let k = 0; k <= B; k++) for (let j = 0; j <= B; j++) for (let i = 0; i <= B; i++) {
          const q = at(a * B + i, b * B + j, c * B + k);
          if (!seen[q]) val[q] = -1;
        }
        continue;
      }
      live.push(a, b, c);
      for (let k = 0; k <= B; k++) for (let j = 0; j <= B; j++) for (let i = 0; i <= B; i++) {
        const q = at(a * B + i, b * B + j, c * B + k);
        if (seen[q]) continue;
        seen[q] = 1;
        val[q] = this.field(x0 + (a * B + i) * h, y0 + (b * B + j) * h, z0 + (c * B + k) * h, act);
      }
    }
    const vid = new Int32Array(val.length).fill(-1);
    const base = pos.length / 3;
    const wB = new Float64Array(this.bones.length);
    let nv = 0;
    for (let q = 0; q < live.length; q += 3) {
      if (q % 24 === 0) yield;
      const a0 = live[q] * B, b0 = live[q + 1] * B, c0 = live[q + 2] * B;
      this.near(x0 + (a0 + B / 2) * h, y0 + (b0 + B / 2) * h, z0 + (c0 + B / 2) * h, diag + 0.3, ms, act);
      for (let k = c0; k < c0 + B; k++) for (let j = b0; j < b0 + B; j++) for (let i = a0; i < a0 + B; i++) {
        let sx = 0, sy = 0, sz = 0, cnt = 0, neg = 0;
        const o = at(i, j, k);
        const c = [val[o], val[o + 1], val[o + nx], val[o + nx + 1], val[o + nx * ny], val[o + nx * ny + 1], val[o + nx * ny + nx], val[o + nx * ny + nx + 1]];
        for (const v of c) if (v < 0) neg++;
        if (neg === 0 || neg === 8) continue;
        for (const [p, r, ax] of EDGES) {
          const u = c[p], v = c[r];
          if (u < 0 === v < 0) continue;
          const t = u / (u - v);
          sx += (p & 1) + (ax === 0 ? t : 0);
          sy += ((p >> 1) & 1) + (ax === 1 ? t : 0);
          sz += (p >> 2) + (ax === 2 ? t : 0);
          cnt++;
        }
        let x = x0 + (i + sx / cnt) * h, y = y0 + (j + sy / cnt) * h, z = z0 + (k + sz / cnt) * h;
        const e = h * 0.35;
        let gx = 0, gy = 0, gz = 0;
        for (let it = 0; it < 2; it++) {
          const d = this.field(x, y, z, act);
          gx = this.field(x + e, y, z, act) - d;
          gy = this.field(x, y + e, z, act) - d;
          gz = this.field(x, y, z + e, act) - d;
          const l = Math.hypot(gx, gy, gz) || 1;
          gx /= l;
          gy /= l;
          gz /= l;
          if (it === 0) {
            // Settle it onto the surface (never further than its own cell).
            const s = Math.max(-h * 0.6, Math.min(h * 0.6, d));
            x -= gx * s;
            y -= gy * s;
            z -= gz * s;
          }
        }
        // Colour and surface melt along with the masses; bones share it by how near each one's masses are.
        let d = 1e9, r = 0, g = 0, b = 0, s0 = 0, s1 = 0, s2 = 0, s3 = 0, best = 1e9;
        const ds: number[] = [];
        for (const m of act) {
          const w = distTo(m, x, y, z);
          ds.push(w);
          if (!m.cut && !m.paint && w < best) best = w;
        }
        wB.fill(0);
        for (let u = 0; u < act.length; u++) {
          const m = act[u], w = ds[u];
          if (m.cut) {
            if (-w > d - 0.02) {
              const t = Math.min(1, Math.max(0, (-w - d + 0.02) / 0.04));
              r += (m.col.r - r) * t;
              g += (m.col.g - g) * t;
              b += (m.col.b - b) * t;
            }
            continue;
          }
          let t: number;
          if (d > 1e8) t = 1;
          else {
            const kk = Math.max(0.02, m.k * (m.paint ? 1 : 0.7));
            t = Math.max(0, Math.min(1, 0.5 + (0.5 * (d - w)) / kk));
            if (m.paint) t = Math.max(0, Math.min(1, 0.5 - w / kk));
          }
          r += (m.col.r - r) * t;
          g += (m.col.g - g) * t;
          b += (m.col.b - b) * t;
          s0 += (m.surf[0] - s0) * t;
          s1 += (m.surf[1] - s1) * t;
          s2 += (m.surf[2] - s2) * t;
          if (t > 0.5) s3 = m.surf[3];
          if (m.paint) continue;
          d = Math.min(d, w);
          const f = Math.exp(-Math.max(0, w - best) * (3.2 / Math.max(0.05, m.k)));
          if (f > wB[m.bone]) wB[m.bone] = f;
        }
        // Occlusion: how soon the field closes in along the normal.
        let occ = 0, dec = 1;
        for (let u = 1; u <= 5; u++) {
          const t = 0.035 * u * u * 0.6 + 0.02;
          occ += (t - Math.max(-0.02, this.field(x + gx * t, y + gy * t, z + gz * t, act))) * dec * 1.7;
          dec *= 0.72;
        }
        // (A face is smooth and even: gentler hollows, hardly a blotch.)
        const plain = s3 === 0;
        const ao = s2 > 0.5 ? 1 : Math.max(plain ? 0.45 : 0.2, 1 - Math.max(0, occ) * (plain ? 0.85 : 1.7)) * (0.8 + 0.2 * (gy * 0.5 + 0.5));
        const w = (1 + fbm3(x * 2.3, y * 2.3, z * 2.3) * (plain ? 0.07 : 0.34)) * ao;
        vid[o] = base + nv++;
        pos.push(x, y, z);
        nor.push(gx, gy, gz);
        col.push(r * w, g * w, b * w);
        surf.push(s0, s1, s2, s3);
        // The four strongest bones.
        let sum = 0;
        const bi = [0, 0, 0, 0], bw = [0, 0, 0, 0];
        for (let u = 0; u < wB.length; u++) {
          const v = wB[u];
          if (v <= bw[3] || v < 0.02) continue;
          let p = 3;
          while (p > 0 && bw[p - 1] < v) {
            bw[p] = bw[p - 1];
            bi[p] = bi[p - 1];
            p--;
          }
          bw[p] = v;
          bi[p] = u;
        }
        for (const v of bw) sum += v;
        si.push(...bi);
        sw.push(bw[0] / sum, bw[1] / sum, bw[2] / sum, bw[3] / sum);
      }
    }
    // Faces: a quad across every edge the surface crosses.
    for (let q = 0; q < live.length; q += 3) {
      const a0 = live[q] * B, b0 = live[q + 1] * B, c0 = live[q + 2] * B;
      for (let k = c0; k < c0 + B; k++) for (let j = b0; j < b0 + B; j++) for (let i = a0; i < a0 + B; i++) {
        const o = at(i, j, k), v = val[o] < 0;
        if (j > 0 && k > 0 && v !== val[o + 1] < 0) quad(idx, vid[o], vid[o - nx], vid[o - nx - nx * ny], vid[o - nx * ny], !v);
        if (i > 0 && k > 0 && v !== val[o + nx] < 0) quad(idx, vid[o], vid[o - nx * ny], vid[o - nx * ny - 1], vid[o - 1], !v);
        if (i > 0 && j > 0 && v !== val[o + nx * ny] < 0) quad(idx, vid[o], vid[o - 1], vid[o - 1 - nx], vid[o - nx], !v);
      }
    }
  }

  /** The model on its skeleton, hung on `root`: empty until its mesh has been worked out (see `grow`). */
  build(material: THREE.Material): THREE.SkinnedMesh {
    const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), material);
    this.root.updateMatrixWorld(true);
    const inv = this.bones.map((b) => new THREE.Matrix4().makeTranslation(-b.x, -b.y, -b.z));
    mesh.bind(new THREE.Skeleton(this.bones.map((b) => b.o) as THREE.Bone[], inv), new THREE.Matrix4());
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.root.add(mesh);
    const w = this.work();
    this.grow = (ms) => {
      if (this.ready) return true;
      const t0 = performance.now();
      do {
        const r = w.next();
        if (r.done) {
          mesh.geometry = r.value;
          this.masses = this.shade = [];
          this.solids = [];
          this.skins = [];
          return (this.ready = true);
        }
      } while (performance.now() - t0 < ms);
      return false;
    };
    return mesh;
  }

  /** Another of the same: its own joints, the same mesh. */
  copy(mesh: THREE.SkinnedMesh): { root: THREE.Group; joints: THREE.Object3D[]; mesh: THREE.SkinnedMesh } {
    const joints: THREE.Object3D[] = [];
    for (const b of this.bones) {
      const o = new THREE.Group(), p = b.up >= 0 ? this.bones[b.up] : b;
      o.position.set(b.x - p.x, b.y - p.y, b.z - p.z);
      if (b.up >= 0) joints[b.up].add(o);
      joints.push(o);
    }
    const m = new THREE.SkinnedMesh(mesh.geometry, mesh.material);
    m.bind(new THREE.Skeleton(joints as THREE.Bone[], mesh.skeleton.boneInverses), new THREE.Matrix4());
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    const root = joints[0] as THREE.Group;
    root.add(m);
    return { root, joints, mesh: m };
  }

  ready = false;
  /** Works on the mesh for about so many milliseconds; true once it's done. */
  grow: (ms: number) => boolean = () => true;
}

const EDGES: [number, number, number][] = [[0, 1, 0], [2, 3, 0], [4, 5, 0], [6, 7, 0], [0, 2, 1], [1, 3, 1], [4, 6, 1], [5, 7, 1], [0, 4, 2], [1, 5, 2], [2, 6, 2], [3, 7, 2]];

function quad(idx: number[], a: number, b: number, c: number, d: number, flip: boolean): void {
  if (a < 0 || b < 0 || c < 0 || d < 0) return;
  if (flip) idx.push(a, c, b, a, d, c);
  else idx.push(a, b, c, a, c, d);
}

/** Puts a shape built at the origin in its place. */
export function place(g: THREE.BufferGeometry, c: V3, r?: V3): THREE.BufferGeometry {
  if (r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0], r[1], r[2])));
  return g.translate(c[0], c[1], c[2]);
}

/** Turns a shape built up the Y axis to run from `a` towards `b`. */
export function along(g: THREE.BufferGeometry, a: V3, b: V3): THREE.BufferGeometry {
  _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  g.applyQuaternion(_q.setFromUnitVectors(UP, _a));
  return g.translate(a[0], a[1], a[2]);
}

/** A box with its edges shaved, half sizes a, b, c. */
export function bevelBox(a: number, b: number, c: number, v: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [];
  const S = [a, b, c];
  const face = (p: number[][], n: number[]): void => {
    for (const i of p.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
      pos.push(...p[i]);
      nor.push(...n);
    }
  };
  const orient = (p: number[][], n: number[]): void => {
    const u = p[0], w = p[1], t = p[2];
    const x = (w[1] - u[1]) * (t[2] - u[2]) - (w[2] - u[2]) * (t[1] - u[1]), y = (w[2] - u[2]) * (t[0] - u[0]) - (w[0] - u[0]) * (t[2] - u[2]), z = (w[0] - u[0]) * (t[1] - u[1]) - (w[1] - u[1]) * (t[0] - u[0]);
    if (x * n[0] + y * n[1] + z * n[2] < 0) p.reverse();
    face(p, n);
  };
  const pt = (ax: number, s: number, u: number, su: number, w: number, sw: number, du: number, dw: number): number[] => {
    const r = [0, 0, 0];
    r[ax] = s * S[ax];
    r[u] = su * (S[u] - du);
    r[w] = sw * (S[w] - dw);
    return r;
  };
  for (let ax = 0; ax < 3; ax++) {
    const u = (ax + 1) % 3, w = (ax + 2) % 3;
    for (const s of [-1, 1]) {
      const n = [0, 0, 0];
      n[ax] = s;
      orient([pt(ax, s, u, -1, w, -1, v, v), pt(ax, s, u, 1, w, -1, v, v), pt(ax, s, u, 1, w, 1, v, v), pt(ax, s, u, -1, w, 1, v, v)], n);
      // The shaved edge between this face and the next one round.
      for (const t of [-1, 1]) {
        const m = [0, 0, 0];
        m[ax] = s * 0.7071;
        m[u] = t * 0.7071;
        const e = (sw: number): number[][] => {
          const p = [0, 0, 0], q = [0, 0, 0];
          p[ax] = s * S[ax];
          p[u] = t * (S[u] - v);
          p[w] = sw * (S[w] - v);
          q[ax] = s * (S[ax] - v);
          q[u] = t * S[u];
          q[w] = sw * (S[w] - v);
          return [p, q];
        };
        const [p, q] = e(-1), [p2, q2] = e(1);
        orient([p, q, q2, p2], m);
      }
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) orient([[x * a, y * (b - v), z * (c - v)], [x * (a - v), y * b, z * (c - v)], [x * (a - v), y * (b - v), z * c]], [x * 0.577, y * 0.577, z * 0.577]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** A lathe whose corners stay crisp: each run of the profile has its own normals, round the axis they're smooth. */
export function hardLathe(pts: THREE.Vector2[], n: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
    if (l < 1e-6) continue;
    const nr = dy / l, ny = -dx / l, base = pos.length / 3;
    for (let j = 0; j <= n; j++) {
      const t = (j / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      pos.push(a.x * c, a.y, a.x * s, b.x * c, b.y, b.x * s);
      nor.push(nr * c, ny, nr * s, nr * c, ny, nr * s);
      if (j < n) {
        const p = base + j * 2;
        idx.push(p, p + 1, p + 2, p + 2, p + 1, p + 3);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
