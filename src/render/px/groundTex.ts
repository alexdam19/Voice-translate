import { TER } from '../../shared/map';

/**
 * Fine ground at four pixels a metre: wind ripples, stones with their own small shadows, cracked rock, turf, packed
 * snow. Each is a tiling height field already lit by the low north-west sun, stored as a brightness (128 = as is), so
 * painting it costs a lookup a pixel. Also the lie of the dunes, which the bigger light and shadow comes from.
 */

const N = 512, MASK = N - 1;
type Kind = 'sand' | 'gravel' | 'rock' | 'turf' | 'snow' | 'paved' | 'mud';

const KIND: Partial<Record<number, Kind>> = {
  [TER.SAND]: 'sand', [TER.DUNE]: 'sand', [TER.DIRT]: 'gravel', [TER.RUST]: 'gravel', [TER.CAMP]: 'gravel', [TER.CRATER]: 'gravel', [TER.ASH]: 'gravel',
  [TER.BASALT]: 'rock', [TER.GLASS]: 'rock', [TER.GRASS]: 'turf', [TER.SNOW]: 'snow', [TER.ICE]: 'snow', [TER.ROAD]: 'paved', [TER.CONCRETE]: 'paved', [TER.MUD]: 'mud',
};
const made = new Map<Kind, Uint8Array>();

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
/** Smooth noise that wraps at N, `f` cells across, in -1..1. */
function layer(f: number, seed: number): (x: number, y: number) => number {
  const r = rng(seed * 7919 + f), g = new Float32Array(f * f);
  for (let i = 0; i < g.length; i++) g[i] = r() * 2 - 1;
  const k = f / N;
  return (x, y) => {
    const u = ((x * k) % f + f) % f, v = ((y * k) % f + f) % f, i = Math.floor(u), j = Math.floor(v), i1 = (i + 1) % f, j1 = (j + 1) % f;
    let a = u - i, b = v - j;
    a = a * a * (3 - 2 * a);
    b = b * b * (3 - 2 * b);
    return (g[j * f + i] * (1 - a) + g[j * f + i1] * a) * (1 - b) + (g[j1 * f + i] * (1 - a) + g[j1 * f + i1] * a) * b;
  };
}

/** Stones set into a height field: a dome each, bigger ones rarer. */
function stones(h: Float32Array, n: number, rMin: number, rMax: number, seed: number): void {
  const r = rng(seed), clump = layer(9, seed + 5);
  for (let i = 0; i < n; i++) {
    const cx = r() * N, cy = r() * N;
    if (clump(cx, cy) < r() * 1.3 - 0.75) continue;
    const R = rMin + (rMax - rMin) * r() ** 4, sx = 0.75 + r() * 0.5, sy = 0.75 + r() * 0.5, an = r() * 3, ca = Math.cos(an), sa = Math.sin(an), m = Math.ceil(R * 1.4);
    for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) {
      const u = (x * ca + y * sa) * sx, v = (-x * sa + y * ca) * sy, d = (u * u + v * v) / (R * R);
      if (d >= 1) continue;
      const q = ((Math.floor(cy) + y) & MASK) * N + ((Math.floor(cx) + x) & MASK);
      h[q] = Math.max(h[q], Math.min(0.75, Math.sqrt(1 - d)) * R * 0.9);
    }
  }
}

function make(kind: Kind): Uint8Array {
  const h = new Float32Array(N * N), alb = new Float32Array(N * N);
  const L = [4, 9, 21, 47, 101, 200].map((f, i) => layer(f, i + 3 + kind.length * 11));
  const fb = (x: number, y: number, a: number): number => L[a](x, y) * 0.55 + L[a + 1](x, y) * 0.3 + L[a + 2](x, y) * 0.15;
  /** Cracks where two noises cross zero together. */
  const crack = (x: number, y: number, a: number, w: number): number => Math.max(0, 1 - Math.abs(L[a](x, y) + L[a + 1](x, y) * 0.35) / w);
  let gain = 0.2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const q = y * N + x;
    let v = 0, a = 0;
    switch (kind) {
      case 'sand': {
        // Ripples across the wind, forking where the warp pinches them, dying out in the lee.
        const wp = L[0](x, y) * 9 + L[1](x, y) * 4 + L[2](x, y) * 1.2, ph = ((x * 46 + y * 34) / N) * Math.PI * 2 + wp, s = (Math.sin(ph) + 0.35 * Math.sin(ph * 2 + 0.6)) * 0.5;
        const am = Math.max(0, 0.55 + L[1](x + 90, y) * 0.8 + L[0](x, y + 40) * 0.4);
        v = s * am * 0.95 + L[5](x, y) * 0.24 + L[3](x, y) * 0.5;
        a = L[5](x + 7, y) * 0.05 + fb(x, y, 1) * 0.1;
        break;
      }
      case 'gravel':
        v = fb(x, y, 1) * 4 + L[4](x, y) * 0.6 + L[5](x, y) * 0.5 - crack(x, y, 2, 0.03) * 1.2;
        a = fb(x, y, 1) * 0.16 + L[5](x, y) * 0.05;
        break;
      case 'rock': {
        const c = crack(x, y, 1, 0.035) + crack(x + 60, y + 90, 2, 0.05) * 0.7, st = Math.floor((fb(x, y, 1) + 1) * 5) / 5;
        v = st * 5 + fb(x, y, 3) * 1.6 - c * 3;
        a = fb(x, y, 2) * 0.16 - Math.min(1, c) * 0.25;
        break;
      }
      case 'turf': {
        const tuft = Math.max(0, L[4](x, y) + L[5](x, y) * 0.8);
        v = tuft * 2 + L[3](x, y) * 0.8;
        a = (tuft - 0.35) * 0.28 + fb(x, y, 1) * 0.14;
        break;
      }
      case 'snow':
        v = Math.abs(fb(x, y, 1)) * -5 + L[4](x, y) * 0.22 + Math.sin(((x * 20 - y * 34) / N) * Math.PI * 2 + L[1](x, y) * 5) * 0.35 * Math.max(0, L[0](x, y) + 0.3);
        a = L[5](x, y) * 0.02;
        gain = 0.13;
        break;
      case 'paved': {
        const c = crack(x, y, 1, 0.012) + crack(x + 77, y, 2, 0.02) * 0.6;
        v = L[5](x, y) * 0.55 - c * 2;
        a = fb(x, y, 1) * 0.14 - Math.min(1, c) * 0.3 + L[5](x, y) * 0.04;
        break;
      }
      case 'mud':
        v = fb(x, y, 1) * 5 + L[4](x, y) * 0.5;
        a = fb(x, y, 1) * 0.2;
        break;
    }
    h[q] = v;
    alb[q] = a;
  }
  if (kind === 'gravel') {
    const s = new Float32Array(N * N);
    stones(s, 5200, 0.8, 5, 11);
    for (let i = 0; i < s.length; i++) if (s[i] > 0) {
      h[i] = h[i] * 0.4 + s[i] + 0.6;
      alb[i] += 0.07;
    }
  } else if (kind === 'sand' || kind === 'rock') {
    const s = new Float32Array(N * N);
    stones(s, kind === 'sand' ? 420 : 1500, 0.8, 4.5, 17);
    for (let i = 0; i < s.length; i++) if (s[i] > 0) {
      h[i] = h[i] * 0.4 + s[i] + 0.4;
      alb[i] -= kind === 'sand' ? 0.12 : 0;
    }
  }
  const out = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const q = y * N + x, at = (dx: number, dy: number): number => h[((y + dy) & MASK) * N + ((x + dx) & MASK)];
    // Facing the sun or turned from it; in the shadow of what stands up-sun; and dark in the hollows.
    const slope = (h[q] - at(-1, -1)) * 0.7 + (at(1, 1) - h[q]) * 0.7;
    let sh = 0;
    for (let s = 1; s <= 5; s++) sh = Math.max(sh, Math.min(1, (at(-s, -s) - h[q] - s * 0.75) * 0.9));
    const ao = (at(3, 0) + at(-3, 0) + at(0, 3) + at(0, -3)) / 4 - h[q];
    const k = (1 + Math.max(-0.5, Math.min(0.5, slope * gain))) * (1 + alb[q]) * (1 - sh * 0.36) * (1 - Math.max(0, Math.min(0.3, ao * 0.07)));
    out[q] = Math.max(0, Math.min(255, k * 128));
  }
  return out;
}

/** The lit fine texture of a ground (null: it has none), N x N at four pixels a metre. */
export function groundTexture(t: number): Uint8Array | null {
  const k = KIND[t];
  if (!k) return null;
  let m = made.get(k);
  if (!m) made.set(k, (m = make(k)));
  return m;
}
export const TEX_MASK = MASK, TEX_N = N;

/** How strongly the dunes lie over each ground. */
export const DUNES: number[] = [];
DUNES[TER.DUNE] = 1;
DUNES[TER.SAND] = 0.72;
DUNES[TER.SNOW] = 0.6;
DUNES[TER.ASH] = 0.42;
DUNES[TER.DIRT] = 0.3;
DUNES[TER.RUST] = 0.36;
DUNES[TER.CRATER] = 0.35;
DUNES[TER.GRASS] = 0.2;

const ss = (x: number): number => x * x * (3 - 2 * x);
/** Height (m) of the wind-built dunes at a point: a long climb from the north-west to a crest, then the slip face. */
export function duneHeight(x: number, y: number, vnoise: (x: number, y: number, cell: number, seed: number) => number): number {
  const w = vnoise(x, y, 130, 71), w2 = vnoise(x, y, 41, 72);
  const ph = (x * 0.78 + y * 0.5) / 78 + w * 2.6 + w2 * 0.42, s = ph - Math.floor(ph);
  const p = s < 0.74 ? ss(s / 0.74) : 1 - ss((s - 0.74) / 0.26);
  const ph2 = (x * 0.62 + y * 0.72) / 25 + w * 1.5 + w2 * 1.1, s2 = ph2 - Math.floor(ph2);
  const p2 = s2 < 0.7 ? ss(s2 / 0.7) : 1 - ss((s2 - 0.7) / 0.3);
  return p * (3 + vnoise(x, y, 95, 73) * 7) + p2 * 1.3 * vnoise(x, y, 60, 74);
}
