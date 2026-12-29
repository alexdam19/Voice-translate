import { RARITIES, type Rarity } from '../shared/rarity';
import { homeRarity, TURRET_COUNT, TURRET_TIERS } from '../shared/turrets';
import { rollAffixes, WEAPONS, weaponScore, type WeaponItem } from '../shared/weapons';
import { canMount, MODULES } from './defs';
import type { Game } from './game';
import type { ModuleInst } from './tank';
import { newWeapon } from './templates';

/** Turret crates: what they are, how you earn them, what comes out, and the collection they fill. */
export type CrateKind = 'field' | 'war' | 'titan' | 'relic';

export const CRATES: Record<CrateKind, { name: string; color: string; min: Rarity; luck: number; from: string }> = {
  field: { name: 'Field Crate', color: '#b8c0c8', min: 0, luck: 0.5, from: 'Every commander level, and off elites' },
  war: { name: 'War Crate', color: '#5ee06a', min: 1, luck: 0.7, from: 'Every 5th level, and hordes you outlast' },
  titan: { name: 'Titan Crate', color: '#45a6ff', min: 2, luck: 0.9, from: 'Titans and bosses brought down' },
  relic: { name: 'Relic Crate', color: '#c45cff', min: 3, luck: 0.8, from: 'Every 10th level, and colossi' },
};
export const CRATE_KINDS = Object.keys(CRATES) as CrateKind[];

/** Opening this many without an Epic (or a Legendary) guarantees one. */
export const PITY_EPIC = 10, PITY_LEGENDARY = 35;
/** Turrets found, and the crate each mark earns. */
export const GOALS: readonly [number, CrateKind][] = [[8, 'war'], [16, 'titan'], [24, 'titan'], [32, 'relic'], [TURRET_COUNT, 'relic']];

export interface CrateState {
  held: Record<CrateKind, number>;
  /** Crates opened since the last Epic or better, and since the last Legendary or better. */
  dryEpic: number;
  dryLegend: number;
  opened: number;
  /** Best stars seen for each turret ever owned. */
  found: Record<string, Rarity>;
  goal: number;
}

export const newCrates = (): CrateState => ({ held: { field: 1, war: 0, titan: 0, relic: 0 }, dryEpic: 0, dryLegend: 0, opened: 0, found: {}, goal: 0 });

export function loadCrates(d: Partial<CrateState> | undefined): CrateState {
  const s = newCrates(), n = (v: unknown): number => (typeof v === 'number' && v > 0 ? Math.floor(v) : 0);
  if (!d) return s;
  for (const k of CRATE_KINDS) s.held[k] = n(d.held?.[k]);
  for (const [k, r] of Object.entries(d.found ?? {})) if (WEAPONS[k]) s.found[k] = Math.min(5, n(r)) as Rarity;
  return { ...s, dryEpic: n(d.dryEpic), dryLegend: n(d.dryLegend), opened: n(d.opened), goal: Math.min(GOALS.length, n(d.goal)) };
}

export const cratesHeld = (g: Game): number => CRATE_KINDS.reduce((s, k) => s + g.crates.held[k], 0);

export function giveCrate(g: Game, kind: CrateKind, why: string): void {
  g.crates.held[kind]++;
  g.hooks.toast(`${CRATES[kind].name} earned: ${why}. Open it in ARSENAL.`, CRATES[kind].color);
}

/** The crate for reaching a commander level. */
export const levelCrate = (level: number): CrateKind => (level % 10 === 0 ? 'relic' : level % 5 === 0 ? 'war' : 'field');

function owned(g: Game): WeaponItem[] {
  return [...g.armory, ...g.player.modules.flatMap((m) => (m.weapon ? [m.weapon] : []))];
}

/** Everything found so far, with anything aboard that hasn't been written in yet. */
export function collection(g: Game): Record<string, Rarity> {
  const f = g.crates.found;
  for (const w of owned(g)) if (f[w.key] === undefined || f[w.key] < w.rarity) f[w.key] = w.rarity;
  return f;
}

/** The chance of each rarity from a crate opened now. */
export function crateOdds(g: Game, kind: CrateKind): number[] {
  const c = CRATES[kind], s = g.crates, min = Math.max(c.min, s.dryLegend + 1 >= PITY_LEGENDARY ? 4 : s.dryEpic + 1 >= PITY_EPIC ? 3 : 0);
  const w = RARITIES.map((r, i) => (i < min ? 0 : r.weight * (1 + c.luck) ** i)), sum = w.reduce((a, b) => a + b, 0);
  return w.map((v) => v / sum);
}

export function rollCrate(g: Game, kind: CrateKind, rng: () => number): { key: string; rarity: Rarity } {
  const odds = crateOdds(g, kind);
  let pick = rng(), rarity = odds.reduce((top, v, i) => (v > 0 ? i : top), 0) as Rarity;
  for (let i = 0; i < odds.length; i++) if ((pick -= odds[i]) < 0) {
    rarity = i as Rarity;
    break;
  }
  // Turrets you haven't found yet turn up more often.
  const found = collection(g), pool = TURRET_TIERS[rarity], w = (k: string): number => (found[k] === undefined ? 2.5 : 1);
  let p = rng() * pool.reduce((s, k) => s + w(k), 0);
  return { key: pool.find((k) => (p -= w(k)) < 0) ?? pool[0], rarity };
}

export interface Prize {
  key: string;
  /** The tier it came up at. */
  rarity: Rarity;
  item: WeaponItem;
  outcome: 'new' | 'star' | 'again' | 'melted';
  /** Stars before a duplicate raised them. */
  was?: Rarity;
  /** A collection mark this one reached. */
  goal?: { n: number; crate: CrateKind };
}

export function openCrate(g: Game, kind: CrateKind, rng: () => number = () => g.rng.next()): Prize | null {
  const s = g.crates;
  if (s.held[kind] <= 0) return null;
  const { key, rarity } = rollCrate(g, kind, rng), had = s.found[key] !== undefined;
  s.held[kind]--;
  s.opened++;
  s.dryEpic = rarity >= 3 ? 0 : s.dryEpic + 1;
  s.dryLegend = rarity >= 4 ? 0 : s.dryLegend + 1;
  const mine = owned(g).filter((w) => w.key === key).sort((a, b) => b.rarity - a.rarity)[0];
  let prize: Prize;
  if (!mine) {
    const item = newWeapon(key, rarity, rng);
    g.addWeapon(item);
    prize = { key, rarity, item, outcome: had ? 'again' : 'new' };
  } else if (mine.rarity < 5) {
    // A second one goes into the first: another star, and its extra trait.
    const was = mine.rarity;
    mine.rarity = Math.max(homeRarity(key), was + 1) as Rarity;
    mine.affixes = rollAffixes(rng, key, mine.rarity, mine.affixes);
    g.player.version++;
    g.applyCrew();
    prize = { key, rarity, item: mine, outcome: 'star', was };
  } else {
    g.give('tech_parts', 3 + rarity * 2, true);
    g.give('mythic_essence', 1, true);
    prize = { key, rarity, item: mine, outcome: 'melted' };
  }
  const n = Object.keys(collection(g)).length, next = GOALS[s.goal];
  if (next && n >= next[0]) {
    s.goal++;
    s.held[next[1]]++;
    prize.goal = { n: next[0], crate: next[1] };
  }
  return prize;
}

/** Where a turret would do the most good: an empty mount that takes it, or the weakest gun it beats. */
export function bestMount(g: Game, w: WeaponItem): ModuleInst | null {
  const fits = g.player.hardpoints().filter((m) => MODULES[m.key].hardpoint && canMount(MODULES[m.key], WEAPONS[w.key].size));
  const free = fits.find((m) => !m.weapon);
  if (free) return free;
  const worst = fits.sort((a, b) => weaponScore(a.weapon!) - weaponScore(b.weapon!))[0];
  return worst && weaponScore(worst.weapon!) < weaponScore(w) ? worst : null;
}
