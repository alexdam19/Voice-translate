import type { Game } from '../game';
import { compName, type SysKey } from './titan';

/**
 * What the captain can do with their own two hands, on foot aboard: put out a fire, pump a flooded deck, mend a
 * system at its machinery. One pair of hands does the work of a small team, as long as they stay on it.
 */
export const DOUSE = 0.07, BAIL = 0.05, MEND = 0.018, MEND_SCRAP = 16;

/** Which of the ship's systems a piece of machinery belongs to. */
export const SYSTEM_AT: Record<string, SysKey> = {
  reactor: 'power', switchgear: 'power', turbine: 'power', engine: 'propulsion', boiler: 'propulsion', refinery: 'propulsion', helm: 'steering', tank: 'life', planter: 'life', servers: 'sensors', bigscreen: 'sensors', ammo: 'weapons', gunrack: 'weapons',
};

/** Fights the fire in a compartment for `dt` seconds. True when it's just gone out. */
export function douse(g: Game, comp: number, dt: number): boolean {
  const f = g.titan.fire, v = f[comp] ?? 0;
  if (v <= 0) return false;
  f[comp] = Math.max(0, v - DOUSE * dt);
  if (f[comp] > 0) return false;
  g.commander.xp += 5;
  g.hooks.toast(`Fire out: ${compName(comp)}. Good work, Captain.`, '#76ff03');
  return true;
}

/** Works the pumps in a compartment for `dt` seconds. True when it's dry. */
export function bail(g: Game, comp: number, dt: number): boolean {
  const f = g.titan.flood, v = f[comp] ?? 0;
  if (v <= 0) return false;
  f[comp] = Math.max(0, v - BAIL * dt);
  if (f[comp] > 0.005) return false;
  f[comp] = 0;
  g.hooks.toast(`Pumped dry: ${compName(comp)}.`, '#76ff03');
  return true;
}

/** Mends a system for `dt` seconds (it takes scrap). Why not, when it can't. */
export function mend(g: Game, key: SysKey, dt: number): 'done' | 'scrap' | null {
  const s = g.titan.systems, v = s[key];
  if (v >= 0.999) return null;
  const fix = Math.min(MEND * dt, 1 - v), cargo = g.player.cargo;
  if (cargo.count('scrap') < 1) return 'scrap';
  g.titan.owed += fix * MEND_SCRAP;
  while (g.titan.owed >= 1 && cargo.count('scrap') > 0) {
    cargo.take('scrap', 1);
    g.titan.owed -= 1;
  }
  s[key] = v + fix;
  if (s[key] < 0.999) return null;
  s[key] = 1;
  return 'done';
}
