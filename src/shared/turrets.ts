import type { Rarity } from './rarity';
import { WEAPONS } from './weapons';

/**
 * Every turret has a home rarity: the tier it's found at, from the guns any scrapyard can bolt together to the ones
 * nobody can explain. Finding one always gives it at that many stars or better; duplicates add a star.
 */
const TIERS: string[][] = [
  ['autocannon', 'gatling', 'scattergun', 'grenade_launcher', 'flamethrower', 'mortar', 'main_battery'],
  ['flak', 'point_defense', 'laser', 'acid_launcher', 'missile_pod', 'howitzer'],
  ['raygun', 'cryo_blaster', 'swarm_hive', 'tesla', 'sonic_cannon', 'plasma_launcher', 'rail_cannon'],
  ['soul_reaper', 'hornet_nest', 'dragons_breath', 'kraken', 'ray_rail', 'storm_spire'],
  ['maw', 'hydra', 'thunderhead', 'chrono_cannon', 'arcane_orb', 'gravity_cannon', 'phoenix_launcher'],
  ['sunspear', 'stormcaller', 'oblivion', 'starfall', 'void_lance'],
];

export const TURRET_TIERS: readonly (readonly string[])[] = TIERS;
export const TURRET_COUNT = TIERS.reduce((n, t) => n + t.length, 0);
const HOME = new Map(TIERS.flatMap((t, i) => t.map((k) => [k, i as Rarity] as const)));

export const homeRarity = (key: string): Rarity => HOME.get(key) ?? 0;

/** A turret for a drop of this rarity: usually one that belongs to the tier, sometimes a lesser gun of finer make. */
export function rollTurret(rng: () => number, rarity: Rarity): string {
  const pool = [...HOME].filter(([k, h]) => h <= rarity && !WEAPONS[k].exclusive);
  const top = Math.max(...pool.map(([, h]) => h)), w = (h: number): number => (h === top ? 4 : h === top - 1 ? 1 : 0.35);
  let pick = rng() * pool.reduce((s, [, h]) => s + w(h), 0);
  for (const [k, h] of pool) {
    pick -= w(h);
    if (pick <= 0) return k;
  }
  return pool[0][0];
}
