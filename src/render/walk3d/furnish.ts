import { TITAN_LIFTS } from '../../game/defs';
import type { Act as Pose } from '../creature3d/people';
import { FITS } from './kit';
import { CELL, HIGH, ownerAt, planX, planZ, type Bay, type Box, type DeckPlan } from './layout';

/** Fitting out a deck: what stands where in every room, and the places in it where someone works, sits or sleeps. */

/** One piece put down: `rot` is the way it (or whoever works at it) faces, 0 to starboard, a quarter turn astern. */
export interface Put {
  kind: string;
  col: string;
  x: number;
  y: number;
  z: number;
  rot: number;
}
/** A place for one person. */
export interface Station {
  pose: Pose;
  x: number;
  y: number;
  z: number;
  rot: number;
  bay: number;
  /** The fitting it's at. */
  at: string;
  /** How high the work is (metres), where it isn't the usual. */
  h?: number;
}
export interface Lamp {
  x: number;
  y: number;
  z: number;
  col: string;
  power: number;
  /** Fire and furnaces waver. */
  flicker?: boolean;
}
export interface Fitted {
  puts: Put[];
  stations: Station[];
  lamps: Lamp[];
  boxes: Box[];
  /** Guns on show: where, by turn. */
  plinths: { x: number; y: number; z: number }[];
}

export interface Theme {
  wall: string;
  floor: string;
  floorKind: 'floor' | 'planks' | 'tiles';
  ceiling: string;
  light: string;
  /** Fittings' colours, by turn. */
  fit: [string, string];
}
export const THEMES: Record<number, Theme> = {
  0: { wall: '#5a646c', floor: '#50565c', floorKind: 'floor', ceiling: '#3a4046', light: '#ffe0b0', fit: ['#5a646c', '#6a6048'] },
  1: { wall: '#3d5260', floor: '#4a5258', floorKind: 'floor', ceiling: '#2c3840', light: '#ffe2ba', fit: ['#3a5566', '#4a5058'] },
  2: { wall: '#7a5a40', floor: '#8a5a36', floorKind: 'planks', ceiling: '#4a3c32', light: '#ffc880', fit: ['#8a3a2a', '#3a6a68'] },
  3: { wall: '#8a7c60', floor: '#7a5234', floorKind: 'planks', ceiling: '#585040', light: '#ffcf90', fit: ['#4a6478', '#7a4a34'] },
  4: { wall: '#4f7470', floor: '#c4bca4', floorKind: 'tiles', ceiling: '#40504e', light: '#ffe0b0', fit: ['#4a7a72', '#8a6a3a'] },
  5: { wall: '#6a6844', floor: '#565a5c', floorKind: 'floor', ceiling: '#3a3c34', light: '#ffdca8', fit: ['#7a7440', '#4a5a62'] },
  6: { wall: '#7a6650', floor: '#58544e', floorKind: 'floor', ceiling: '#443c34', light: '#ffc98c', fit: ['#a0602c', '#5a6a48'] },
  7: { wall: '#6a4538', floor: '#4c4a4a', floorKind: 'floor', ceiling: '#38302e', light: '#ffb070', fit: ['#7a3a2c', '#4a5a5c'] },
};

/** What a fitting asks of whoever uses it: the pose, how far back from its origin they are, and how high. */
const USE: Record<string, { pose: Pose; dx?: number; y?: number; turn?: boolean; dz?: number; h?: number }[]> = {
  console: [{ pose: 'console' }], helm: [{ pose: 'steer', dx: 0.02 }], chart: [{ pose: 'plot', dx: -1.3 }], bigscreen: [{ pose: 'clip', dx: -1.3 }], servers: [{ pose: 'wrench', dx: -0.85 }], switchgear: [{ pose: 'wrench', dx: -0.85 }],
  mess: [{ pose: 'eat', dx: 0 }], table: [], sofa: [{ pose: 'sit', dx: 0.0, turn: true, dz: -0.45, y: -0.02 }, { pose: 'sit', dx: 0.0, turn: true, dz: 0.45, y: -0.02 }], galley: [{ pose: 'cook', dz: -0.5 }, { pose: 'tend', dz: 0.36, h: 0.95 }], bar: [{ pose: 'eat', y: 0.3, dz: 0 }, { pose: 'eat', y: 0.3, dz: -0.8 }],
  bed: [{ pose: 'clip' }], cabinet: [{ pose: 'clip', dx: -0.75 }], planter: [{ pose: 'tend', h: 1.45 }, { pose: 'tend', dz: 0.7, h: 1.4 }], locker: [{ pose: 'stand', dx: -0.8 }], shelfbooks: [{ pose: 'clip', dx: -0.75 }],
  bench: [{ pose: 'curl', dx: -0.15 }], treadmill: [{ pose: 'jog', dx: 0.12, y: 0.19 }], bag: [{ pose: 'punch', dx: 0 }], washer: [{ pose: 'tend', dx: -0.8, dz: -0.33, h: 1.22 }],
  workbench: [{ pose: 'hammer' }], lathe: [{ pose: 'tend', dx: 0.03, h: 0.98 }], forge: [{ pose: 'hammer', dx: -0.47, dz: -1.25, h: 0.73 }], press: [{ pose: 'tend', dx: -0.02, h: 0.8 }], shelves: [{ pose: 'clip', dx: -0.95 }], ammo: [{ pose: 'lift', dx: -0.95 }],
  engine: [{ pose: 'wrench', dx: -1.42, dz: -0.8 }, { pose: 'clip', dx: 1.42, dz: 0.6, turn: true }, { pose: 'wrench', dx: -1.42, dz: 1, h: 0.95 }], turbine: [{ pose: 'wrench', dx: -1.35 }, { pose: 'clip', dx: 1.35, turn: true, dz: 0.7 }], reactor: [{ pose: 'clip', dx: -1.6 }, { pose: 'wrench', dx: 1.5, turn: true }], shieldgen: [{ pose: 'clip', dx: -1.4 }], crystal: [{ pose: 'talk', dx: -1.4 }],
  boiler: [{ pose: 'wrench', dx: -0.85 }], pump: [{ pose: 'pump', dx: -0.1, dz: -0.3 }], tank: [{ pose: 'clip', dx: -1.15 }], refinery: [{ pose: 'wrench', dx: -0.05 }], drillrig: [{ pose: 'drill', dx: -0.05 }], labtable: [{ pose: 'tend', h: 0.97 }],
  gunrack: [{ pose: 'clip', dx: -0.8 }], desk: [{ pose: 'write', y: 0.0 }], board: [{ pose: 'guard', dx: -1.1 }], jukebox: [{ pose: 'stand', dx: -0.9 }], crates: [{ pose: 'lift', dx: -1.15 }], drums: [], pot: [],
  bunk: [{ pose: 'sleep', dx: 0.93, y: 0.55 }, { pose: 'sleep', dx: 0.93, y: 1.51 }],
};

interface Kitlist {
  /** Along each bulkhead, over and over, from the Spine to the hull. */
  a: string[];
  b: string[];
  /** Down the middle, when there's the width. */
  mid?: string[];
  /** Across the far end. */
  end?: string;
  floor?: Theme['floorKind'];
}
const KITS: Record<string, Kitlist> = {
  bridge: { a: ['console', 'console'], b: ['console', 'bigscreen', 'console'], mid: ['helm', 'chart', 'console'] },
  science_lab: { a: ['labtable', 'labtable', 'servers'], b: ['labtable', 'cabinet', 'console'], mid: ['chart'], end: 'bigscreen', floor: 'tiles' },
  radar: { a: ['console'], b: ['servers'], end: 'bigscreen' },
  shield: { a: ['console', 'switchgear'], b: ['switchgear', 'console'], mid: ['shieldgen'], end: 'servers' },
  quarters: { a: ['bunk', 'bunk', 'bunk', 'locker'], b: ['bunk', 'bunk', 'locker', 'bunk'], end: 'locker' },
  barracks: { a: ['bunk', 'bunk', 'bunk', 'bunk', 'gunrack'], b: ['bunk', 'bunk', 'bunk', 'locker'], mid: ['table'], end: 'gunrack' },
  mess_hall: { a: ['galley', 'galley', 'shelves'], b: ['mess', 'mess', 'mess', 'mess', 'mess', 'mess'], mid: ['messrow'], floor: 'tiles' },
  medbay: { a: ['bed', 'bed', 'cabinet'], b: ['cabinet', 'bed', 'desk'], end: 'cabinet', floor: 'tiles' },
  hydroponics: { a: ['planter'], b: ['planter', 'planter', 'tank'], end: 'planter' },
  training_grounds: { a: ['bench', 'treadmill', 'bag'], b: ['treadmill', 'treadmill', 'bench', 'gunrack'], mid: ['bag', 'crates'], floor: 'planks' },
  workshop: { a: ['workbench', 'lathe', 'shelves'], b: ['lathe', 'workbench', 'press'], mid: ['crates', 'drums'], end: 'shelves' },
  forge: { a: ['forge', 'press', 'gunrack'], b: ['workbench', 'forge', 'ammo'], mid: ['crates'], end: 'gunrack' },
  repair_bay: { a: ['workbench', 'shelves'], b: ['press', 'lathe'], end: 'shelves' },
  ammo_depot: { a: ['ammo'], b: ['ammo', 'crates'], end: 'ammo' },
  garage: { a: ['workbench', 'shelves', 'drums'], b: ['lathe', 'shelves', 'crates'], mid: ['veh_buggy'], end: 'shelves' },
  tank_bay: { a: ['workbench', 'ammo'], b: ['press', 'shelves'], mid: ['veh_tank'], end: 'ammo' },
  mech_bay: { a: ['workbench', 'servers'], b: ['press', 'shelves'], mid: ['veh_mech'], end: 'shelves' },
  drone_bay: { a: ['workbench', 'console'], b: ['servers', 'shelves'], mid: ['veh_drone'], end: 'console' },
  jet_hangar: { a: ['workbench', 'drums'], b: ['ammo', 'shelves'], mid: ['veh_jet'], end: 'shelves' },
  cargo: { a: ['shelves', 'crates'], b: ['crates', 'shelves', 'drums'], end: 'shelves' },
  vault: { a: ['shelves'], b: ['crates'], end: 'switchgear' },
  refinery: { a: ['refinery', 'tank'], b: ['switchgear', 'refinery', 'drums'], mid: ['drums'], end: 'tank' },
  fuel_refinery: { a: ['refinery'], b: ['tank', 'refinery', 'pump'], mid: ['drums'], end: 'tank' },
  fuel_drill: { a: ['drillrig', 'pump'], b: ['tank', 'drums'], end: 'drillrig' },
  drill_mk2: { a: ['drillrig', 'pump'], b: ['crates', 'drums'], end: 'shelves' },
  drill_mk3: { a: ['drillrig', 'drillrig'], b: ['pump', 'crates'], end: 'shelves' },
  reactor: { a: ['switchgear', 'servers'], b: ['console', 'switchgear'], mid: ['reactor'], end: 'switchgear' },
  fission: { a: ['switchgear', 'tank'], b: ['console', 'tank'], mid: ['reactor'], end: 'switchgear' },
  engine: { a: ['switchgear', 'pump', 'shelves'], b: ['pump', 'console', 'tank'], mid: ['engine'], end: 'boiler' },
  ion_engine: { a: ['switchgear', 'servers'], b: ['console', 'tank'], mid: ['turbine'], end: 'servers' },
  arcane_sanctum: { a: ['shelfbooks', 'labtable'], b: ['shelfbooks', 'desk'], mid: ['crystal'], end: 'shelfbooks', floor: 'planks' },
  rad_baffles: { a: ['switchgear'], b: ['tank'], end: 'switchgear' },
  thermal: { a: ['boiler'], b: ['pump'], end: 'tank' },
  sealant: { a: ['pump'], b: ['tank'], end: 'drums' },
  // The ship's own spaces.
  comms: { a: ['console', 'servers', 'console'], b: ['console', 'console', 'switchgear'], end: 'bigscreen' },
  charts: { a: ['shelfbooks', 'board', 'desk'], b: ['desk', 'shelfbooks'], mid: ['chart'], end: 'board', floor: 'planks' },
  ready: { a: ['sofa', 'board'], b: ['locker', 'desk', 'gunrack'], mid: ['table'], end: 'board' },
  servers: { a: ['servers'], b: ['servers', 'servers', 'console'], mid: ['servers2'], end: 'switchgear' },
  lounge: { a: ['sofa', 'pot2', 'shelfbooks'], b: ['jukebox', 'sofa', 'pot2', 'sofa'], mid: ['table'], end: 'sofa', floor: 'planks' },
  stores: { a: ['shelves'], b: ['shelves', 'crates', 'shelves', 'drums'], mid: ['crates'], end: 'shelves' },
  gym: { a: ['bench', 'bag', 'bench'], b: ['treadmill', 'treadmill', 'treadmill', 'locker'], mid: ['bag'], end: 'locker', floor: 'planks' },
  bar: { a: ['bar', 'bar'], b: ['jukebox', 'sofa', 'pot2'], mid: ['table'], end: 'sofa', floor: 'planks' },
  garden: { a: ['planter'], b: ['planter', 'pot2', 'sofa', 'pot2'], mid: ['table'], end: 'planter' },
  games: { a: ['sofa', 'jukebox', 'bag'], b: ['desk', 'sofa', 'pot2'], mid: ['table'], end: 'sofa', floor: 'planks' },
  cabins: { a: ['bunk', 'bunk', 'locker'], b: ['bunk', 'locker', 'bunk'], end: 'locker' },
  laundry: { a: ['washer'], b: ['shelves', 'washer', 'pot2'], end: 'shelves', floor: 'tiles' },
  class: { a: ['desk'], b: ['desk', 'desk', 'shelfbooks'], end: 'bigscreen' },
  armoury: { a: ['gunrack', 'workbench'], b: ['ammo', 'gunrack'], mid: ['plinth', 'plinth', 'plinth', 'plinth', 'plinth', 'plinth'], end: 'board' },
  shop: { a: ['workbench', 'lathe'], b: ['press', 'shelves', 'workbench'], mid: ['drums'], end: 'shelves' },
  parts: { a: ['shelves', 'crates'], b: ['shelves'], end: 'shelves' },
  vehicles: { a: ['workbench', 'drums'], b: ['shelves', 'crates'], mid: ['veh_mech', 'veh_buggy'], end: 'shelves' },
  ammo: { a: ['ammo'], b: ['ammo', 'ammo', 'crates'], end: 'ammo' },
  tanks: { a: ['tank'], b: ['tank', 'pump'], end: 'tank' },
  boilers: { a: ['boiler'], b: ['boiler', 'pump'], end: 'switchgear' },
  turbines: { a: ['switchgear', 'pump'], b: ['console', 'switchgear'], mid: ['turbine'], end: 'servers' },
  pumps: { a: ['pump'], b: ['pump', 'tank'], end: 'tank' },
  switch: { a: ['switchgear'], b: ['switchgear', 'servers'], end: 'switchgear' },
};
const DEFAULT: Kitlist = { a: ['shelves', 'workbench'], b: ['crates', 'locker'], end: 'shelves' };

/** Turning machinery that wants a wider gap about it. */
const LONG: Record<string, number> = { engine: 3.8, turbine: 3.4, veh_tank: 4.6, veh_mech: 3.2, veh_buggy: 4.2, veh_jet: 5, veh_drone: 2.6 };

export function kitOf(b: Bay): Kitlist {
  return KITS[b.key] ?? DEFAULT;
}
export const floorOf = (b: Bay, t: Theme): Theme['floorKind'] => kitOf(b).floor ?? t.floorKind;

export function fitOut(p: DeckPlan): Fitted {
  const out: Fitted = { puts: [], stations: [], lamps: [], boxes: [], plinths: [] }, th = THEMES[p.deck] ?? THEMES[1];
  const add = (kind: string, x: number, z: number, rot: number, bay: number, n = 0, y = 0): void => {
    const fx = Math.cos(rot), fz = Math.sin(rot), at = (a: number, b: number): [number, number] => [x + a * fx - b * fz, z + a * fz + b * fx];
    if (!kind.startsWith('veh_')) out.puts.push({ kind, col: th.fit[n % 2], x, y, z, rot });
    const f = FITS[kind];
    for (const [cx, cz, hw, hd] of f?.foot ?? (kind.startsWith('veh_') ? [[0, 0, 1.1, 1.3]] : [])) {
      const [mx, mz] = at(cx, cz), ex = Math.abs(hw * fx) + Math.abs(hd * fz), ez = Math.abs(hw * fz) + Math.abs(hd * fx);
      out.boxes.push({ x0: mx - ex, x1: mx + ex, z0: mz - ez, z1: mz + ez });
    }
    if (f?.lamp) out.lamps.push({ x: at(0.2, 0)[0], y: f.lamp[1], z: at(0.2, 0)[1], col: f.lamp[0], power: f.lamp[2], flicker: kind === 'forge' || kind === 'boiler' });
    for (const u of USE[kind] ?? (kind.startsWith('veh_') ? [{ pose: 'weld' as Pose, dx: -1.7 }, { pose: 'wrench' as Pose, dx: 1.7, turn: true }] : [])) {
      const [sx, sz] = at(u.dx ?? 0, u.dz ?? 0);
      if (ownerAt(p, sx, sz) === bay) out.stations.push({ pose: u.pose, x: sx, y: y + (u.y ?? 0), z: sz, rot: rot + (u.turn ? Math.PI : 0), bay, at: kind, h: u.h });
    }
  };
  for (const b of p.bays) {
    const k = kitOf(b), front = planX(p.cols, b.side < 0 ? b.c1 + 1 : b.c0), D = (b.c1 - b.c0 + 1) * CELL, z0 = planZ(b.r0), W = (b.r1 - b.r0 + 1) * CELL, X = (u: number): number => front + b.side * u;
    const mine = (x: number, z: number): boolean => ownerAt(p, x, z) === b.id, outRot = b.side > 0 ? 0 : Math.PI;
    const wide = W > 6.5;
    // Down each bulkhead.
    for (const [list, wall, rot] of [[k.a, z0, -Math.PI / 2], [k.b, z0 + W, Math.PI / 2]] as const) {
      if (rot > 0 && W < 4) continue;
      let u = 0.45, i = 0, miss = 0;
      const inward = rot > 0 ? -1 : 1, stop = D - (k.end ? 1.5 : 0.3);
      while (miss < list.length) {
        // (Two rows of berths would leave no way between them in a narrow room; a very narrow one is fitted down one side.)
        const kind = rot > 0 && list[i % list.length] === 'bunk' && W < 6 ? 'locker' : list[i % list.length], real = kind === 'pot2' ? 'pot' : kind, foot = FITS[real]?.foot?.[0] ?? [0, 0, 0.1, 0.4], lie = real === 'bunk', w = foot[3] * 2, deep = foot[0] + foot[2] + 0.13;
        i++;
        if (u + w > stop) {
          miss++;
          continue;
        }
        const x = X(u + w / 2), z = wall + inward * deep;
        // Only where the bulkhead (and the floor) is this room's.
        if (mine(x, z) && mine(X(u + 0.05), wall + inward * 0.2) && mine(X(u + w - 0.05), wall + inward * 0.2) && !mine(x, wall - inward * 0.2)) {
          add(real, x, z, lie ? rot + Math.PI : rot, b.id, i);
          miss = 0;
        } else miss++;
        u += w + (lie ? 0.5 : 0.22);
        if (u > D) break;
      }
    }
    // Down the middle.
    if (k.mid && (wide || k.mid[0].startsWith('engine') || k.mid[0] === 'turbine' || k.mid[0] === 'reactor')) {
      const mz = z0 + W / 2;
      if (k.mid[0] === 'messrow') for (let u = 1.6; u < D - 2; u += 0.96) for (const s of [-1, 1]) add('mess', X(u), mz + s * 0.66, s < 0 ? Math.PI / 2 : -Math.PI / 2, b.id, 0);
      else {
        let u = 2.2, i = 0;
        const gap = k.mid[0] === 'plinth' ? 2.1 : 3.4;
        // (The bridge's middle once: the wheel right at the front windows, the plot behind it.)
        const max = b.key === 'bridge' || b.key === 'reactor' || b.key === 'fission' ? 3 : 8;
        while (u < D - 1.4 && i < max) {
          let kind = k.mid[i % k.mid.length];
          if (kind === 'servers2') kind = 'servers';
          const long = LONG[kind] ?? 0;
          if (long) u += long / 2 - 1.2;
          if (u > D - 1.2) break;
          if (b.key === 'bridge') {
            const at: Record<string, [number, number, number]> = { helm: [D * 0.5, 3.1, -Math.PI / 2], chart: [D * 0.5, W * 0.56, -Math.PI / 2], console: [D * 0.5 - 3, 3.1, -Math.PI / 2] }, [bu, bv, br] = at[kind];
            add(kind, X(bu), z0 + bv, br, b.id, i);
            if (kind === 'console') add(kind, X(D * 0.5 + 3), z0 + bv, br, b.id, i);
          } else if (mine(X(u), mz)) {
            // Long machinery lies along the room.
            add(kind, X(u), mz, long && !kind.startsWith('veh') ? Math.PI / 2 : outRot + Math.PI, b.id, i);
            if (kind === 'plinth') out.plinths.push({ x: X(u), y: 0.82, z: mz });
          }
          u += gap + long / 2;
          i++;
        }
      }
    }
    // Across the far end.
    if (k.end && !(b.hull && (k.end === 'locker' || k.end === 'shelves' || k.end === 'board' || k.end === 'bigscreen') && p.deck < 5)) {
      const f = FITS[k.end].foot?.[0] ?? [0, 0, 0.1, 1.15], deep = f[0] + f[2] + 0.14, n = Math.max(1, Math.floor((W - 1.2) / (f[3] * 2 + 0.25)));
      for (let i = 0; i < n; i++) {
        const z = z0 + W / 2 + (i - (n - 1) / 2) * (f[3] * 2 + 0.25), x = X(D - deep);
        if (mine(x, z)) add(k.end, x, z, outRot, b.id, i);
      }
    }
    // Lamps along it.
    for (let u = 1.6; u < D; u += 4.4) for (let q = 0; q < (wide ? Math.round(W / 5) : 1); q++) {
      const z = z0 + (W * (q + 0.5)) / (wide ? Math.round(W / 5) : 1), x = X(u);
      if (!mine(x, z)) continue;
      const cosy = floorOf(b, th) === 'planks';
      out.puts.push({ kind: cosy ? 'cage' : 'lamp', col: '#3a4046', x, y: 0, z, rot: b.side > 0 ? Math.PI / 2 : -Math.PI / 2 });
      out.lamps.push({ x, y: HIGH - 0.35, z, col: th.light, power: cosy ? 0.8 : 1 });
    }
    if ((b.r0 + p.deck) % 2 === 0) out.puts.push({ kind: 'extinguisher', col: '#a83224', x: X(0.18), y: 0, z: z0 + 0.32, rot: -Math.PI / 2 });
  }
  // The Spine's own lamps, and a map of the ship by each lift.
  for (let r = 2; r < 36; r += 2.5) {
    out.puts.push({ kind: 'cage', col: '#3a4046', x: 0, y: 0, z: planZ(r), rot: 0 });
    out.lamps.push({ x: 0, y: HIGH - 0.4, z: planZ(r), col: th.light, power: 0.85 });
  }
  for (const l of TITAN_LIFTS) out.lamps.push({ x: planX(p.cols, l.cx + 1), y: HIGH - 0.5, z: planZ(l.cy + 1), col: '#ffe8c0', power: 0.8 });
  return out;
}
