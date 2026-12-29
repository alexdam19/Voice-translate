import { describe, expect, it } from 'vitest';
import { bestMount, collection, crateOdds, GOALS, levelCrate, openCrate, PITY_EPIC, PITY_LEGENDARY, rollCrate } from '../src/game/crates';
import { deserialize, serialize } from '../src/game/save';
import { game } from './helpers';
import { homeRarity, rollTurret, TURRET_COUNT, TURRET_TIERS } from '../src/shared/turrets';
import { WEAPON_LIST } from '../src/shared/weapons';

const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

describe('turret crates', () => {
  it('gives every turret in the game exactly one home rarity', () => {
    const all = TURRET_TIERS.flat();
    expect([...all].sort()).toEqual(WEAPON_LIST.map((w) => w.key).sort());
    expect(new Set(all).size).toBe(TURRET_COUNT);
    for (const t of TURRET_TIERS) expect(t.length).toBeGreaterThan(3);
  });

  it('never drops a turret below its home rarity', () => {
    const r = seeded(7);
    for (let i = 0; i < 600; i++) {
      const rar = (i % 6) as 0;
      expect(homeRarity(rollTurret(r, rar))).toBeLessThanOrEqual(rar);
    }
  });

  it('pays out at the odds it shows', () => {
    const g = game(), r = seeded(3), n = 6000, hits = [0, 0, 0, 0, 0, 0], odds = crateOdds(g, 'field');
    for (let i = 0; i < n; i++) hits[rollCrate(g, 'field', r).rarity]++;
    expect(odds.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    odds.forEach((o, i) => expect(Math.abs(hits[i] / n - o)).toBeLessThan(0.025));
    expect(crateOdds(g, 'relic').slice(0, 3)).toEqual([0, 0, 0]);
  });

  it('keeps its promise of an Epic and a Legendary, adds stars for duplicates, and pays the marks', () => {
    const g = game(), r = seeded(99);
    g.crates.held.field = 400;
    let dry = 0, dryL = 0, stars = 0, marks = 0;
    for (let i = 0; i < 300; i++) {
      const before = new Map(g.armory.map((w) => [w.uid, w.rarity])), p = openCrate(g, 'field', r)!;
      dry = p.rarity >= 3 ? 0 : dry + 1;
      dryL = p.rarity >= 4 ? 0 : dryL + 1;
      expect(dry).toBeLessThan(PITY_EPIC);
      expect(dryL).toBeLessThan(PITY_LEGENDARY);
      expect(p.item.rarity).toBeGreaterThanOrEqual(homeRarity(p.key));
      if (p.outcome === 'star') {
        stars++;
        if (before.has(p.item.uid)) expect(p.item.rarity).toBeGreaterThan(before.get(p.item.uid)!);
      }
      if (p.goal) marks++;
    }
    expect(stars).toBeGreaterThan(5);
    expect(marks).toBeGreaterThan(1);
    expect(g.crates.goal).toBe(marks);
    expect(marks).toBeLessThanOrEqual(GOALS.length);
    g.crates.held.war = 0;
    expect(openCrate(g, 'war', r)).toBeNull();
  });

  it('hands one out for each level and remembers everything in a save', () => {
    const g = game(), had = g.crates.held.field;
    g.mode = 'world';
    g.gainXp(1e4, 0);
    expect(g.commander.level).toBeGreaterThan(5);
    expect(g.crates.held.field).toBeGreaterThan(had);
    expect(g.crates.held.war).toBeGreaterThan(0);
    expect([levelCrate(4), levelCrate(5), levelCrate(10)]).toEqual(['field', 'war', 'relic']);
    const p = openCrate(g, 'field')!, slot = g.armory.includes(p.item) ? bestMount(g, p.item) : null;
    if (slot) expect(slot.weapon?.uid).not.toBe(p.item.uid);
    const back = deserialize(JSON.parse(JSON.stringify(serialize(g))));
    expect(back.crates).toEqual(g.crates);
    expect(collection(back)).toEqual(collection(g));
    const old = JSON.parse(JSON.stringify(serialize(g)));
    delete old.crates;
    expect(collection(deserialize(old))[p.key]).toBeDefined();
  });
});
