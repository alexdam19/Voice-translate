import { describe, expect, it } from 'vitest';
import { Aboard } from '../src/game/aboard';
import { TITAN_LIFTS } from '../src/game/defs';
import { Game } from '../src/game/game';
import { CELL, LIFT, ownerAt, planDeck, planX, planZ, slide, SPINE, wallBoxes } from '../src/render/walk3d/layout';

const g = new Game(5);
const decks = [1, 2, 3, 4, 5, 6, 7];

describe('walking the ship', () => {
  it('gives every deck a Spine, its lifts and rooms down both sides', () => {
    for (const d of decks) {
      const p = planDeck(g.player, d);
      for (let r = 1; r <= 36; r++) expect(ownerAt(p, 0.1, planZ(r + 0.5))).toBe(SPINE);
      for (const l of TITAN_LIFTS) expect(ownerAt(p, planX(p.cols, l.cx + 1), planZ(l.cy + 1))).toBe(LIFT);
      expect(p.bays.filter((b) => b.side < 0).length).toBeGreaterThan(4);
      expect(p.bays.filter((b) => b.side > 0).length).toBeGreaterThan(4);
      expect(new Set(p.bays.map((b) => b.id)).size).toBe(p.bays.length);
    }
  });

  it('keeps your own rooms where you built them', () => {
    for (const m of g.player.modules.filter((k) => k.deck > 0)) {
      const p = planDeck(g.player, m.deck);
      expect(ownerAt(p, planX(p.cols, m.cx + 0.5), planZ(m.cy + 0.5))).toBe(m.id);
    }
  });

  it('lets you walk from the Spine to everyone at work, and never through the hull', () => {
    const ab = new Aboard();
    ab.sync(g, true);
    for (const d of decks) {
      const p = planDeck(g.player, d), boxes = wallBoxes(p);
      for (const pr of ab.people.filter((q) => q.deck === d)) {
        const tx = planX(p.cols, pr.x), tz = planZ(pr.y);
        let at = { x: 0, z: tz };
        for (let i = 0; i < 200; i++) at = slide(boxes, at.x, at.z, Math.max(-0.2, Math.min(0.2, tx - at.x)), 0);
        expect(Math.abs(at.x - tx)).toBeLessThan(0.5);
      }
      // Straight at the hull, as hard as you like.
      let at = { x: 0, z: planZ(12.5) };
      for (let i = 0; i < 400; i++) at = slide(boxes, at.x, at.z, 0.3, 0.02);
      expect(at.x).toBeLessThan((p.cols / 2) * CELL);
    }
  });
});

describe('fitting out the ship', () => {
  it('furnishes every room without blocking the way in, and gives people places in it', async () => {
    const { fitOut } = await import('../src/render/walk3d/furnish');
    for (const d of decks) {
      const p = planDeck(g.player, d), f = fitOut(p), boxes = [...wallBoxes(p), ...f.boxes];
      expect(f.puts.length).toBeGreaterThan(60);
      expect(f.stations.length).toBeGreaterThan(25);
      for (const b of p.bays) {
        expect(f.puts.filter((q) => ownerAt(p, q.x, q.z) === b.id).length, `${d} ${b.name}`).toBeGreaterThan(1);
        // In from the Spine somewhere along its front.
        const front = planX(p.cols, b.side < 0 ? b.c1 + 1 : b.c0);
        let best = 0;
        for (let z = planZ(b.r0) + 0.4; z < planZ(b.r1 + 1); z += 0.3) {
          let at = { x: 0, z };
          for (let i = 0; i < 90; i++) at = slide(boxes, at.x, at.z, b.side * 0.1, 0);
          best = Math.max(best, (at.x - front) * b.side);
        }
        if (Math.abs(front) < CELL + 0.1) expect(best, `${d} ${b.name}`).toBeGreaterThan(1.2);
      }
      // Clear down the Spine from end to end.
      let at = { x: 0, z: planZ(1.6) };
      for (let i = 0; i < 700; i++) at = slide(boxes, at.x, at.z, 0, 0.15);
      expect(at.z).toBeGreaterThan(planZ(36.5));
    }
  });
});
