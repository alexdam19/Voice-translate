import type { Kind, V3 } from './sculpt';

/**
 * Bodies and clothes laid out the way a character artist would: rings of points round a limb, joined into strips of
 * quads, with more rings where it bends. A `Tube` is the shape (a few key rings, smoothly joined); a `Skin` is the mesh
 * drawn over it. Clothes are drawn over the same tube a little further out, so a belt, a pocket or a coat front always
 * sits on the body and moves with it. Every ring says which joints carry it, so a bend is shared out over several.
 */

/** One key ring: its centre, how far it reaches, and what it hangs from. */
export interface Ring {
  c: V3;
  /** Which way angle 0 faces (default +X) and which way a quarter turn on faces (default +Z). */
  x?: V3;
  z?: V3;
  /** Reach toward angle 0 (front) and away from it (back). */
  f: number;
  b?: number;
  /** Reach toward a quarter turn (side) and away from it. */
  s?: number;
  t?: number;
  /** 2 is an ellipse, more is squarer. */
  p?: number;
  /** Joints carrying it: [joint, share]. */
  w: readonly (readonly [number, number])[];
}

/** The numbers of a ring: centre, both axes, four reaches, squareness. */
type Nums = Float64Array;
const NN = 14;

export type Weights = Map<number, number>;

export class Tube {
  private n: Nums[];
  readonly last: number;
  /** Turned so its outside faces out, whichever way it runs. */
  readonly flip: boolean;

  constructor(readonly keys: readonly Ring[]) {
    this.n = keys.map((k) => Float64Array.of(...k.c, ...(k.x ?? [1, 0, 0]), ...(k.z ?? [0, 0, 1]), k.f, k.b ?? k.f, k.s ?? k.f, k.t ?? k.s ?? k.f, k.p ?? 2));
    this.last = keys.length - 1;
    const a = this.n[0], b = this.n[1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const c = [a[4] * a[8] - a[5] * a[7], a[5] * a[6] - a[3] * a[8], a[3] * a[7] - a[4] * a[6]];
    this.flip = d[0] * c[0] + d[1] * c[1] + d[2] * c[2] > 0;
  }

  /** The ring at `u` (0 the first key, 1 the second, and so on). */
  ring(u: number): Nums {
    const i = Math.max(0, Math.min(this.last - 1, Math.floor(u))), t = Math.max(0, Math.min(1, u - i)), out = new Float64Array(NN);
    const p1 = this.n[i], p2 = this.n[i + 1], p0 = this.n[i - 1], p3 = this.n[i + 2], t2 = t * t, t3 = t2 * t;
    for (let q = 0; q < NN; q++) {
      const a = p1[q], b = p2[q], m0 = p0 ? (b - p0[q]) / 2 : b - a, m1 = p3 ? (p3[q] - a) / 2 : b - a;
      out[q] = (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b + (t3 - t2) * m1;
    }
    return out;
  }

  /** The place at `u` and angle `th` (radians), `off` further out. */
  at(u: number, th: number, off = 0): [number, number, number] {
    return ringAt(this.ring(u), th, off);
  }

  weights(u: number): Weights {
    const i = Math.max(0, Math.min(this.last - 1, Math.floor(u))), t = Math.max(0, Math.min(1, u - i)), k = t * t * (3 - 2 * t), m: Weights = new Map();
    for (const [b, v] of this.keys[i].w) m.set(b, (m.get(b) ?? 0) + v * (1 - k));
    for (const [b, v] of this.keys[i + 1].w) m.set(b, (m.get(b) ?? 0) + v * k);
    return m;
  }

  /** Where along it the middle is at height `y`. */
  uAt(y: number): number {
    const up = this.n[this.last][1] > this.n[0][1];
    let a = 0, b = this.last;
    for (let i = 0; i < 30; i++) {
      const m = (a + b) / 2;
      if (this.ring(m)[1] < y === up) a = m;
      else b = m;
    }
    return (a + b) / 2;
  }

  /** How long it is between two places along it. */
  len(u0: number, u1: number): number {
    let l = 0, p = this.ring(u0);
    for (let i = 1; i <= 12; i++) {
      const q = this.ring(u0 + ((u1 - u0) * i) / 12);
      l += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      p = q;
    }
    return l;
  }
}

export function ringAt(r: Nums, th: number, off: number): [number, number, number] {
  const c = Math.cos(th), s = Math.sin(th), p = r[13], k = p === 2 ? 1 : (Math.abs(c) ** p + Math.abs(s) ** p) ** (-1 / p);
  const a = c * k * ((c > 0 ? r[9] : r[10]) + off), b = s * k * ((s > 0 ? r[11] : r[12]) + off);
  return [r[0] + r[3] * a + r[6] * b, r[1] + r[4] * a + r[7] * b, r[2] + r[5] * a + r[8] * b];
}

export type Angle = number | ((v: number) => number);

export interface Drape {
  /** From where to where along the tube (default all of it). */
  u0?: number;
  u1?: number;
  /** Only between these angles (radians; may change along it): a front, a pocket, a strap. All round when left out. */
  a0?: Angle;
  a1?: Angle;
  /** How far off the tube, and how thick its open edges are turned. */
  off?: Angle;
  thick?: number;
  col: string;
  kind?: Kind;
  /** Rings and points round (before the level of detail). */
  rings?: number;
  seg?: number;
  /** Folds: how far out or in, by place along (0..1) and angle. */
  fold?: (v: number, th: number) => number;
  /** Its own say in which joints carry a point. */
  w?: (w: Weights, p: [number, number, number], v: number, th: number) => Weights;
  /** Closes the start or the end with a dome. */
  capA?: boolean;
  capB?: boolean;
  /** Turns the end's edge under (a cuff, a hem). */
  hemA?: boolean;
  hemB?: boolean;
  /** Which part of the body it is (a bit): it takes no shade from its own part. */
  tag?: number;
  /** Colours a point differently. */
  dye?: (v: number, th: number) => string | null;
}

const val = (a: Angle, v: number): number => (typeof a === 'number' ? a : a(v));

export class Skin {
  pos: number[] = [];
  idx: number[] = [];
  /** Per point: colour (hex), surface kind, joints, part. */
  col: string[] = [];
  kind: Kind[] = [];
  w: Weights[] = [];
  tag: number[] = [];

  /** `q` how fine: 1 close up. */
  constructor(readonly q: number) {}

  vert(p: readonly number[], col: string, kind: Kind, w: Weights, tag: number): number {
    this.pos.push(p[0], p[1], p[2]);
    this.col.push(col);
    this.kind.push(kind);
    this.w.push(w);
    this.tag.push(tag);
    return this.col.length - 1;
  }

  /** A strip of quads between two rows of points. */
  strip(a: readonly number[], b: readonly number[], flip: boolean, loop: boolean): void {
    const n = a.length;
    for (let i = 0; i < (loop ? n : n - 1); i++) {
      const j = (i + 1) % n, p = a[i], q = a[j], r = b[i], s = b[j];
      // (Cut each quad across its shorter side, so nothing pinches.)
      const d1 = this.gap(p, s), d2 = this.gap(q, r);
      if (d1 <= d2) flip ? this.idx.push(p, q, s, p, s, r) : this.idx.push(p, s, q, p, r, s);
      else flip ? this.idx.push(p, q, r, q, s, r) : this.idx.push(p, r, q, q, r, s);
    }
  }
  private gap(a: number, b: number): number {
    const p = this.pos;
    return (p[a * 3] - p[b * 3]) ** 2 + (p[a * 3 + 1] - p[b * 3 + 1]) ** 2 + (p[a * 3 + 2] - p[b * 3 + 2]) ** 2;
  }

  /** Draws a skin (or a piece of cloth) over a tube. Gives back its rows of points. */
  drape(t: Tube, o: Drape): number[][] {
    const u0 = o.u0 ?? 0, u1 = o.u1 ?? t.last, open = o.a0 !== undefined, kind = o.kind ?? 'cloth', tag = o.tag ?? 0, thick = o.thick ?? 0.014;
    const R = Math.max(1, Math.round((o.rings ?? Math.ceil(t.len(u0, u1) / 0.04)) * this.q)), S = Math.max(open ? 1 : 5, Math.round((o.seg ?? 24) * this.q));
    const rows: number[][] = [];
    const row = (v: number, off: number, inset = 0): number[] => {
      const u = u0 + (u1 - u0) * v, r = t.ring(u), w = t.weights(u), out: number[] = [];
      const a = open ? val(o.a0!, v) + inset : 0, b = open ? val(o.a1!, v) - inset : Math.PI * 2;
      for (let i = 0; i < (open ? S + 1 : S); i++) {
        const th = a + ((b - a) * i) / S, p = ringAt(r, th, off + (o.fold ? o.fold(v, th) : 0));
        out.push(this.vert(p, o.dye?.(v, th) ?? o.col, kind, o.w ? o.w(w, p, v, th) : w, tag));
      }
      return out;
    };
    const off = (v: number): number => val(o.off ?? 0, v);
    for (let i = 0; i <= R; i++) rows.push(row(i / R, off(i / R)));
    for (let i = 0; i < R; i++) this.strip(rows[i], rows[i + 1], t.flip, !open);
    if (open) {
      // Its edges, turned under all round.
      const e = 0.0001, under = [...Array(R + 1).keys()].map((i) => row(i / R, off(i / R) - thick, e));
      this.strip(under[0], rows[0], t.flip, false);
      this.strip(rows[R], under[R], t.flip, false);
      const L = rows.map((r) => r[0]), l = under.map((r) => r[0]), Rr = rows.map((r) => r[S]), rr = under.map((r) => r[S]);
      this.strip(l, L, !t.flip, false);
      this.strip(Rr, rr, !t.flip, false);
    } else {
      const hem = (v: number, first: boolean): void => {
        const a = row(v, off(v) - thick), b = row(v + (first ? 1 : -1) * Math.min(0.3, 0.05 / Math.max(0.05, t.len(u0, u1))), off(v) - thick * 1.4), edge = first ? rows[0] : rows[R];
        if (first) {
          this.strip(a, edge, t.flip, true);
          this.strip(b, a, t.flip, true);
        } else {
          this.strip(edge, a, t.flip, true);
          this.strip(a, b, t.flip, true);
        }
      };
      if (o.hemA) hem(0, true);
      if (o.hemB) hem(1, false);
      const cap = (v: number, first: boolean): void => {
        const u = u0 + (u1 - u0) * v, r = t.ring(u), q = t.ring(u + (first ? 0.05 : -0.05)), d = [r[0] - q[0], r[1] - q[1], r[2] - q[2]], l = Math.hypot(...d) || 1, w = t.weights(u);
        const h = Math.min(r[9] + r[10], r[11] + r[12]) * 0.5, n = Math.max(1, Math.round(3 * this.q));
        let prev = first ? rows[0] : rows[R];
        for (let i = 1; i <= n; i++) {
          const a = (i / (n + 0.4)) * (Math.PI / 2), c = r.slice();
          for (let k = 0; k < 3; k++) c[k] += (d[k] / l) * h * Math.sin(a);
          for (let k = 9; k < 13; k++) c[k] = (c[k] + off(v)) * Math.cos(a);
          const next: number[] = [];
          for (let j = 0; j < S; j++) next.push(this.vert(ringAt(c, (j / S) * Math.PI * 2, 0), o.dye?.(v, (j / S) * Math.PI * 2) ?? o.col, kind, w, tag));
          if (first) this.strip(next, prev, t.flip, true);
          else this.strip(prev, next, t.flip, true);
          prev = next;
        }
        const tip = this.vert([0, 1, 2].map((k) => r[k] + (d[k] / l) * h), o.dye?.(v, 0) ?? o.col, kind, w, tag);
        for (let j = 0; j < S; j++) {
          const a = prev[j], b = prev[(j + 1) % S];
          if (first === t.flip) this.idx.push(a, tip, b);
          else this.idx.push(a, b, tip);
        }
      };
      if (o.capA) cap(0, true);
      if (o.capB) cap(1, false);
    }
    return rows;
  }
}
