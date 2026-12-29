import { DECK_OPEN_CC, MODULES, TITAN_LIFTS, TITAN_SPINE } from '../../game/defs';
import type { ModuleInst } from '../../game/tank';

/**
 * One deck of the Titan as a place to walk: the Spine down the middle, the lifts beside it, your rooms where you built
 * them, and the ship's own spaces (stores, a gym, boiler rooms, by deck) everywhere else. Rooms are bays, open along
 * the Spine, so you see who's at work in each as you pass; between one room and the next is a bulkhead.
 *
 * Plan coordinates are metres: x across the hull (0 its centreline, starboard positive), z from the bow back.
 */

/** Metres to a deck cell, and floor to ceiling. */
export const CELL = 2.6, HIGH = 3.3;
/** The Spine's half width (m). */
export const SPINE_W = CELL;

export const SPINE = -1, LIFT = -2;

export interface Bay {
  /** The module's id, or a negative number for one of the ship's own spaces. */
  id: number;
  /** What it's fitted out as: a module key, or one of `SPACES`. */
  key: string;
  name: string;
  mod?: ModuleInst;
  side: -1 | 1;
  /** Its floor in cells (inclusive). */
  c0: number;
  c1: number;
  r0: number;
  r1: number;
  /** Reaches the hull (portholes). */
  hull: boolean;
}

export type EdgeKind = 'wall' | 'window' | 'open' | 'lift';
/** A side of a cell with something standing on it. `ax` x: it runs across the hull, z: along it. */
export interface Edge {
  kind: EdgeKind;
  ax: 'x' | 'z';
  /** The middle of it (m). */
  x: number;
  z: number;
  /** The bays either side (their ids; 0 outside). */
  a: number;
  b: number;
}

export interface DeckPlan {
  deck: number;
  cols: number;
  rows: number;
  /** Whose floor each cell is: a bay's id, SPINE, LIFT or 0 for nothing. */
  owner: Int32Array;
  bays: Bay[];
  edges: Edge[];
}

/** What the ship's own spaces are, deck by deck. */
export const SPACES: Record<number, [string, string][]> = {
  1: [['comms', 'Communications'], ['charts', 'Chart Room'], ['ready', 'Ready Room'], ['servers', 'Computer Core'], ['lounge', "Officers' Lounge"], ['stores', 'Signal Stores']],
  2: [['gym', 'Gymnasium'], ['lounge', 'Crew Lounge'], ['bar', 'The Rusty Track'], ['garden', 'Winter Garden'], ['games', 'Games Room'], ['lounge', 'Observation Lounge']],
  3: [['cabins', 'Bunk Room'], ['laundry', 'Laundry'], ['lounge', 'Common Room'], ['cabins', 'Night Watch Bunks'], ['stores', 'Linen Stores'], ['garden', 'Planter Room']],
  4: [['armoury', 'Turret Gallery'], ['shop', 'Machine Shop'], ['class', 'Briefing Room'], ['stores', 'General Stores'], ['lounge', 'Crew Lounge'], ['garden', 'Green Room']],
  5: [['vehicles', 'Vehicle Bay'], ['shop', 'Motor Workshop'], ['parts', 'Parts Cage'], ['vehicles', 'Walker Bay'], ['ammo', 'Ready Ammunition'], ['stores', 'Hangar Stores']],
  6: [['stores', 'Warehouse'], ['ammo', 'Magazine'], ['tanks', 'Water Tanks'], ['parts', 'Spare Parts'], ['stores', 'Food Stores'], ['tanks', 'Fuel Bunker']],
  7: [['boilers', 'Boiler Room'], ['turbines', 'Turbine Hall'], ['pumps', 'Pump Room'], ['switch', 'Switchgear'], ['shop', 'Engineering Shop'], ['tanks', 'Coolant Tanks']],
};

const h2 = (a: number, b: number): number => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export interface PlanShip {
  modules: readonly ModuleInst[];
  cols: number;
  rows: number;
}

export function planDeck(ship: PlanShip, deck: number): DeckPlan {
  const { cols, rows } = ship, owner = new Int32Array(cols * rows), bays: Bay[] = [];
  const at = (c: number, r: number): number => (c < 0 || r < 0 || c >= cols || r >= rows ? 0 : owner[r * cols + c]);
  const put = (c: number, r: number, v: number): void => void (owner[r * cols + c] = v);
  for (let r = TITAN_SPINE.r0; r <= TITAN_SPINE.r1; r++) for (let c = TITAN_SPINE.c0; c <= TITAN_SPINE.c1; c++) put(c, r, SPINE);
  for (const l of TITAN_LIFTS) for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) put(l.cx + c, l.cy + r, LIFT);
  // Your rooms.
  for (const m of ship.modules) {
    const d = MODULES[m.key];
    if (m.deck !== deck || !d) continue;
    for (let r = 0; r < d.h; r++) for (let c = 0; c < d.w; c++) if (at(m.cx + c, m.cy + r) === 0 && m.cx + c < cols && m.cy + r < rows) put(m.cx + c, m.cy + r, m.id);
    bays.push({ id: m.id, key: m.key, name: d.name, mod: m, side: m.cx + d.w / 2 <= cols / 2 ? -1 : 1, c0: m.cx, c1: m.cx + d.w - 1, r0: m.cy, r1: m.cy + d.h - 1, hull: false });
  }
  const mine = new Set(bays.map((b) => b.id));
  // Each side, seen from the Spine: `u` 0 beside it to the hull.
  for (const side of [-1, 1] as const) {
    const col = (u: number): number => (side < 0 ? TITAN_SPINE.c0 - 1 - u : TITAN_SPINE.c1 + 1 + u), depth = side < 0 ? TITAN_SPINE.c0 : cols - 1 - TITAN_SPINE.c1;
    const free: boolean[] = [];
    for (let r = 0; r < rows; r++) {
      const taken: number[] = [];
      for (let u = 0; u < depth; u++) if (at(col(u), r) > 0) taken.push(u);
      free.push(!taken.length);
      if (!taken.length) continue;
      // A room set back from the Spine opens out to it; what's left toward the hull joins it when it's not much.
      for (let u = 0; u < taken[0]; u++) if (at(col(u), r) === 0) put(col(u), r, at(col(taken[0]), r));
      for (let i = 1; i < taken.length; i++) for (let u = taken[i - 1] + 1; u < taken[i]; u++) if (at(col(u), r) === 0) put(col(u), r, at(col(taken[i - 1]), r));
      const last = taken[taken.length - 1];
      if (depth - 1 - last <= 2) for (let u = last + 1; u < depth; u++) if (at(col(u), r) === 0) put(col(u), r, at(col(last), r));
    }
    // A room near the bow takes the last of the nose.
    for (let r = 0; r < 3; r++) if (!free[r]) {
      for (let q = r - 1; q >= 0; q--) {
        for (let u = 0; u < depth; u++) if (at(col(u), q) === 0) put(col(u), q, Math.max(0, at(col(u), r)));
        free[q] = false;
      }
      break;
    }
    // So does one right at the stern: the Spine stops a row short of it, so that row can't be a room by itself.
    if (free[rows - 1] && !free[rows - 2]) {
      for (let u = 0; u < depth; u++) if (at(col(u), rows - 1) === 0) put(col(u), rows - 1, Math.max(0, at(col(u), rows - 2)));
      free[rows - 1] = false;
    }
    // The ship's own spaces in what's left, three to five cells long, some running out to the hull.
    let r = 0, n = Math.floor(h2(deck, side + 3) * 6);
    while (r < rows) {
      if (!free[r]) {
        r++;
        continue;
      }
      let end = r;
      while (end + 1 < rows && free[end + 1]) end++;
      const run = end - r + 1, want = 3 + Math.floor(h2(r + deck * 9, side) * 3), len = run - want < 3 ? run : want;
      const [key, name] = SPACES[deck]?.[n % 6] ?? ['stores', 'Stores'], id = -(10 + bays.length), hull = h2(r, deck + side * 5) > 0.45, d = hull ? depth : 4 + Math.floor(h2(r, deck + 40) * 2);
      n++;
      let c0 = cols, c1 = -1;
      for (let q = r; q < r + len; q++) for (let u = 0; u < d; u++) if (at(col(u), q) === 0) {
        put(col(u), q, id);
        c0 = Math.min(c0, col(u));
        c1 = Math.max(c1, col(u));
      }
      if (c1 >= 0) bays.push({ id, key, name, side, c0, c1, r0: r, r1: r + len - 1, hull });
      r += len;
    }
  }
  // Your rooms as they ended up.
  for (const b of bays) if (mine.has(b.id)) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (at(c, r) === b.id) {
      b.c0 = Math.min(b.c0, c);
      b.c1 = Math.max(b.c1, c);
      b.r0 = Math.min(b.r0, r);
      b.r1 = Math.max(b.r1, r);
    }
    b.hull = b.c0 === 0 || b.c1 === cols - 1;
  }
  return { deck, cols, rows, owner, bays, edges: edgesOf(owner, cols, rows, deck) };
}

function edgesOf(owner: Int32Array, cols: number, rows: number, deck: number): Edge[] {
  const at = (c: number, r: number): number => (c < 0 || r < 0 || c >= cols || r >= rows ? 0 : owner[r * cols + c]);
  const out: Edge[] = [], X = (c: number): number => (c - cols / 2) * CELL;
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    // Between this cell and the one to port of it: across the hull, where people come and go.
    if (r < rows) {
      const a = at(c - 1, r), b = at(c, r);
      if (a !== b) {
        const shut = a === 0 || b === 0, lift = a === LIFT || b === LIFT, hull = shut && (c === 0 || c === cols);
        const kind: EdgeKind = lift ? ((a === SPINE || b === SPINE) ? 'lift' : 'wall') : !shut ? 'open' : hull && deck < 7 && (r % 2 === 0 || deck <= 3) ? 'window' : 'wall';
        out.push({ kind, ax: 'z', x: X(c), z: (r + 0.5) * CELL, a, b });
      }
    }
    // Between it and the one toward the bow: always a bulkhead.
    if (c < cols) {
      const a = at(c, r - 1), b = at(c, r);
      if (a !== b) out.push({ kind: (r === 0 || (a === 0 && r <= 1 && b === SPINE)) && deck <= 4 ? 'window' : 'wall', ax: 'x', x: X(c + 0.5), z: r * CELL, a, b });
    }
  }
  return out;
}

export const toCell = (p: DeckPlan, x: number, z: number): [number, number] => [Math.floor(x / CELL + p.cols / 2), Math.floor(z / CELL)];
export function ownerAt(p: DeckPlan, x: number, z: number): number {
  const [c, r] = toCell(p, x, z);
  return c < 0 || r < 0 || c >= p.cols || r >= p.rows ? 0 : p.owner[r * p.cols + c];
}
export const bayAt = (p: DeckPlan, x: number, z: number): Bay | undefined => {
  const id = ownerAt(p, x, z);
  return p.bays.find((b) => b.id === id);
};
/** The deck's cells (as the crew count them) in plan metres, and back. */
export const planX = (cols: number, cx: number): number => (cx - cols / 2) * CELL;
export const planZ = (cy: number): number => cy * CELL;

/** Something solid on the floor: a box in plan metres. */
export interface Box {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** The walls as boxes to bump into. */
export function wallBoxes(p: DeckPlan): Box[] {
  const t = 0.12, h = CELL / 2;
  return p.edges.filter((e) => e.kind !== 'open' && e.kind !== 'lift').map((e) => (e.ax === 'z' ? { x0: e.x - t, x1: e.x + t, z0: e.z - h, z1: e.z + h } : { x0: e.x - h, x1: e.x + h, z0: e.z - t, z1: e.z + t }));
}

/** Walks a body of radius `r` from (x,z) by (dx,dz), sliding along whatever's in the way. */
export function slide(boxes: readonly Box[], x: number, z: number, dx: number, dz: number, r = 0.3): { x: number; z: number } {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.15));
  for (let i = 0; i < n; i++) {
    x += dx / n;
    z += dz / n;
    for (let pass = 0; pass < 2; pass++) for (const b of boxes) {
      const px = Math.max(b.x0, Math.min(b.x1, x)), pz = Math.max(b.z0, Math.min(b.z1, z)), ox = x - px, oz = z - pz, d = ox * ox + oz * oz;
      if (d >= r * r) continue;
      if (d > 1e-9) {
        const k = r / Math.sqrt(d);
        x = px + ox * k;
        z = pz + oz * k;
      } else {
        // Right inside it: out by the nearest side.
        const s = [x - b.x0, b.x1 - x, z - b.z0, b.z1 - z], m = s.indexOf(Math.min(...s));
        if (m === 0) x = b.x0 - r;
        else if (m === 1) x = b.x1 + r;
        else if (m === 2) z = b.z0 - r;
        else z = b.z1 + r;
      }
    }
  }
  return { x, z };
}

export const deckOpens = (deck: number): number => DECK_OPEN_CC[deck] ?? 1;
