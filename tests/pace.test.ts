import { describe, expect, it } from 'vitest';
import { GameMap } from '../src/shared/map';
import { Pace } from '../src/ui/pace';

/** Runs the pace-keeper for `secs`, each frame taking what the machine needs at the detail it's at. */
function run(p: Pace, secs: number, cost: (level: number) => number, from = 1000): number {
  let t = from;
  for (const end = from + secs * 1000; t < end; ) p.tick((t += Math.max(16.7, cost(p.level))));
  return t;
}

describe('the pace on foot', () => {
  it('leaves everything on when the machine keeps up', () => {
    const p = new Pace();
    run(p, 30, () => 9);
    expect(p.level).toBe(0);
    expect(p.fps).toBeGreaterThan(59);
  });

  it('lets detail go until frames are on time, within a couple of seconds', () => {
    const p = new Pace(), need = [30, 24, 18, 15, 12];
    run(p, 2.5, (l) => need[l]);
    expect(need[p.level]).toBeLessThan(16.7);
    expect(p.sharp).toBeLessThan(1);
  });

  it('takes detail back when the load has passed, and tries less and less often when it cannot', () => {
    const p = new Pace(), need = [30, 24, 18, 15, 12];
    const t = run(p, 5, (l) => need[l]);
    run(p, 60, () => 8, t);
    expect(p.level).toBe(0);
    const q = new Pace();
    let late = 0, n = 0;
    run(q, 240, (l) => (n++, need[l] > 16.7 && late++, need[l]));
    expect(late / n).toBeLessThan(0.05);
  });

  it('does not look bad for nothing on a screen that only runs at 30', () => {
    const p = new Pace();
    run(p, 20, () => 33.3);
    expect(p.level).toBeLessThan(4);
  });
});

describe('the map in memory', () => {
  it('drops far ground nothing changed, and keeps the rest', () => {
    const m = new GameMap(4096);
    m.chunk(0, 0);
    m.chunk(1, 0);
    m.chunk(100, 100);
    m.chunk(90, 3).touched = true;
    m.evict(10, 10, 200);
    expect([...m.loadedChunks()].map((c) => [c.cx, c.cy])).toEqual([[0, 0], [1, 0], [90, 3]]);
    expect(m.loaded).toBe(3);
  });
});
