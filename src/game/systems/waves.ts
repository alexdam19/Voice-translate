import { giveCrate } from '../crates';
import { inCompound } from '../../shared/compound';
import { MAP_SIZE } from '../../shared/constants';
import { ZONE } from '../../shared/map';
import { REGION_INFO, threatAt } from '../../shared/mapgen';
import { ENEMIES, zoneHorde } from '../enemyDefs';
import type { Game } from '../game';
import { nearHome } from './spawns';
import { comm } from './comms';

/**
 * Horde waves, World War Z style. A calm spell, a warning that says where it's coming from, then a surge: for a
 * minute or more, a flood pours in from that side (from the nearest hostile place, and it's that zone's creatures), sprinting,
 * piling against the hull and climbing aboard. Every wave lasts longer, comes thicker and brings heavier things;
 * every third one brings a boss. The longer you survive, the stronger they get.
 *
 * From the fourth wave on, some are DEAD WAVES: the whole country emptying toward you, a wall of them a kilometre wide
 * rolling forward faster than a walk, far more than any guns can stop. You can't fight one. Run: get the wall more
 * than a kilometre behind you and hold it there, and they lose the scent. Let it catch you and it just keeps coming.
 */

/** How far ahead of a dead wave's front you have to stay, and for how long, to lose it. */
export const DEAD_ESCAPE = 1100;
const DEAD_HOLD = 6;

/** Horde units alive at once (phones get fewer). */
export const MAX_HORDE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 420 : 900;
const FIRST_CALM = 100;
const WARNING = 10;
const DEAD_WARNING = 20;

export const COMPASS = ['EAST', 'SOUTH-EAST', 'SOUTH', 'SOUTH-WEST', 'WEST', 'NORTH-WEST', 'NORTH', 'NORTH-EAST'];

/** Screen-style compass name for a world direction (north is up the screen). */
export function compassName(a: number): string {
  const i = Math.round(((a % (Math.PI * 2)) + Math.PI * 2) / (Math.PI / 4)) % 8;
  return COMPASS[i];
}

/** How long wave `n` surges for (seconds). */
export function surgeTime(n: number): number {
  return Math.min(180, 50 + 9 * n);
}

/** How many per second pour in during wave `n`. */
export function surgeRate(n: number, threat: number, inCamp: boolean, esc = 1): number {
  return (2 + 1.5 * n) * (0.7 + 0.22 * threat) * (inCamp ? 0.7 : 1) * Math.min(2.5, esc);
}

/** About how many come in wave `n` in total. */
export function hordeSize(n: number, threat: number, inCamp: boolean, esc = 1): number {
  return Math.round(surgeRate(n, threat, inCamp, esc) * surgeTime(n));
}

export function hordeAlive(g: Game): number {
  let k = 0;
  for (const e of g.enemies) if (e.horde && e.hp > 0) k++;
  return k;
}

/** Where the next horde comes from: the nearest hostile place, or whatever the land around you breeds. */
function hordeSource(g: Game): { dir: number; zone: number; from: string } {
  const p = g.player;
  let best: { d: number; a: number; zone: number; name: string } | null = null;
  for (const r of g.gen.regions) {
    if (!REGION_INFO[r.kind].hostile) continue;
    const d = Math.hypot(r.x - p.x, r.y - p.y);
    if (d < r.r + 3000 && (!best || d < best.d)) best = { d, a: Math.atan2(r.y - p.y, r.x - p.x), zone: r.zone, name: r.name };
  }
  // Minor places nearby count too.
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const reg = g.gen.regionAt(p.x + Math.cos(a) * 900, p.y + Math.sin(a) * 900);
    if (reg && !reg.major && REGION_INFO[reg.kind].hostile) {
      const d = Math.hypot(reg.x - p.x, reg.y - p.y);
      if (!best || d < best.d) best = { d, a: Math.atan2(reg.y - p.y, reg.x - p.x), zone: reg.zone, name: reg.name };
    }
  }
  if (best && best.zone !== ZONE.DIVOT) return { dir: best.a + (Math.random() - 0.5) * 0.6, zone: best.zone, from: best.name };
  const dir = best ? best.a : Math.random() * Math.PI * 2;
  const z = g.map.zoneAt(p.x + Math.cos(dir) * 600, p.y + Math.sin(dir) * 600);
  return { dir, zone: z === ZONE.EDGE || z === ZONE.DIVOT ? g.map.zoneAt(p.x, p.y) : z, from: best?.name ?? '' };
}

function spawnPoint(g: Game, dir: number, spread: number): { x: number; y: number } {
  const p = g.player;
  const ext = p.stats.length / 2;
  const a = dir + (Math.random() - 0.5) * spread;
  // Out past the edge of sight, so the wall of them comes over the horizon.
  let d = ext + (p.fortress ? 330 + Math.random() * 60 : 44 + Math.random() * 16);
  // Never inside the Mega Hangar's wall: they come from outside it.
  const hg = g.gen.hangar;
  if (hg) while (d < 3000 && inCompound(p.x + Math.cos(a) * d - hg.x, p.y + Math.sin(a) * d - hg.y, 40)) d += 60;
  return {
    x: Math.max(4, Math.min(MAP_SIZE - 4, p.x + Math.cos(a) * d)),
    y: Math.max(4, Math.min(MAP_SIZE - 4, p.y + Math.sin(a) * d)),
  };
}

/** Somewhere in the wall of a dead wave: across its front, a little behind it. */
function deadPoint(g: Game): { x: number; y: number } {
  const w = g.wave;
  const p = g.player;
  const a = Math.atan2(p.y - w.fy, p.x - w.fx);
  const side = (Math.random() - 0.5) * 900, back = Math.random() * 90;
  return {
    x: Math.max(4, Math.min(MAP_SIZE - 4, w.fx - Math.sin(a) * side - Math.cos(a) * back)),
    y: Math.max(4, Math.min(MAP_SIZE - 4, w.fy + Math.cos(a) * side - Math.sin(a) * back)),
  };
}

function spawnOne(g: Game, kind: string, elite = false): void {
  const w = g.wave;
  const { x, y } = w.dead ? deadPoint(g) : spawnPoint(g, w.dir, 1.2);
  const t = threatAt(x, y);
  const e = g.spawnEnemy(kind, x, y, t, elite || Math.random() < 0.008 * Math.min(10, w.n));
  e.horde = true;
  e.aggro = true;
  // Later waves are tougher and faster.
  e.maxHp = e.hp = e.hp * (1 + 0.06 * (w.n - 1));
  // Horde runners sprint: they have a long way to come to reach a Titan.
  if ((ENEMIES[kind].size ?? 1) < 8 && !ENEMIES[kind].flying) e.speed *= 1.35 + Math.min(0.25, 0.02 * w.n) + (Math.random() - 0.5) * 0.15;
  // A dead wave moves together, about as fast as its front: a Titan flat out leaves it behind.
  if (w.dead && !ENEMIES[kind].flying) e.speed = w.fv * (0.85 + Math.random() * 0.4);
  w.spawned++;
}

/** One horde runner from the wave's zone (sometimes a flyer). */
function hordeKind(g: Game): string {
  const w = g.wave;
  const u = zoneHorde(w.zone);
  if (u.flyer && w.n >= 3 && Math.random() < 0.05) return u.flyer;
  return u.horde[Math.floor(Math.random() * u.horde.length)];
}

export function updateWaves(g: Game, dt: number): void {
  const w = g.wave;
  const p = g.player;
  if (g.mode !== 'world') return;
  if (p.dead) {
    // The horde loses interest once the fortress is towed away.
    if (w.phase !== 'calm') {
      w.phase = 'calm';
      w.t = 45;
      for (const e of g.enemies) if (e.horde) e.hp = 0;
    }
    return;
  }
  w.t -= dt;
  if (w.phase === 'calm') {
    if (w.t > 0) return;
    w.n++;
    w.phase = 'warning';
    w.t = WARNING;
    const src = hordeSource(g);
    w.dir = src.dir;
    w.zone = src.zone;
    const inCamp = nearHome(g, p.x, p.y);
    w.rate = surgeRate(w.n, threatAt(p.x, p.y), inCamp, g.escalation());
    w.dur = surgeTime(w.n);
    w.total = Math.round(w.rate * w.dur);
    w.spawned = 0;
    w.batchT = 0;
    w.elapsed = 0;
    w.bossDone = false;
    w.dead = w.n >= 4 && (w.n % 5 === 4 || Math.random() < 0.15);
    w.escT = 0;
    if (w.dead) {
      // The wall: several times a normal surge, for longer, rolling in from the edge of sight.
      w.t = DEAD_WARNING;
      w.rate *= 4.5;
      w.dur = Math.max(120, w.dur * 1.4);
      w.total = Math.round(w.rate * w.dur);
      w.fv = Math.min(11, 7.5 + 0.2 * w.n);
      const d = p.stats.length / 2 + 520;
      w.fx = p.x + Math.cos(w.dir) * d;
      w.fy = p.y + Math.sin(w.dir) * d;
      g.hooks.toast(`DEAD WAVE in the ${compassName(w.dir)}: everything in ${zoneHorde(w.zone).name} is coming, thousands of them. You can't fight that. RUN ${compassName(w.dir + Math.PI)} and keep going: get the wall a kilometre behind you and they'll lose the scent.`, '#ff1744');
      comm(g, 'ops', `Dead wave! The whole valley is moving, a wall of them a kilometre wide, ${compassName(w.dir)} of you. Don't stop to fight. Throttle to the stops and run ${compassName(w.dir + Math.PI)}.`, 'alert');
      g.hooks.sound('alarm');
      return;
    }
    const boss = w.n % 3 === 0;
    g.hooks.toast(`HORDE ${w.n}: the creatures of ${zoneHorde(w.zone).name} ${src.from ? `from ${src.from} ` : ''}in the ${compassName(w.dir)}. About ${w.total} of them over ${Math.round(w.dur)}s${boss ? ', and a BOSS' : ''}. Get ready!`, '#ff5252');
    g.hooks.sound('alarm');
    return;
  }
  if (w.phase === 'warning') {
    if (w.t > 0) return;
    w.phase = 'surge';
    w.t = 0;
    g.hooks.sound('roar');
  }
  // A dead wave: the wall rolls on toward her; outrun it and it gives up.
  if (w.dead) {
    const dx = p.x - w.fx, dy = p.y - w.fy, d = Math.hypot(dx, dy);
    if (d > 60) {
      w.fx += (dx / d) * w.fv * dt;
      w.fy += (dy / d) * w.fv * dt;
    }
    w.escT = d > DEAD_ESCAPE ? w.escT + dt : 0;
    if (w.escT > DEAD_HOLD) {
      for (const e of g.enemies) {
        if (!e.horde || e.boss) continue;
        e.horde = false;
        e.aggro = false;
        e.latch = null;
        // They scatter and die off out there.
        e.hp = Math.random() < 0.7 ? 0 : e.hp;
      }
      const xp = 60 + 20 * w.n;
      g.gainXp(xp);
      g.stats.hordes = (g.stats.hordes ?? 0) + 1;
      giveCrate(g, 'war', 'horde outlasted');
      g.hooks.toast(`YOU OUTRAN THE DEAD WAVE. It's lost the scent and breaking up behind you. +${xp} XP.`, '#76ff03');
      g.hooks.sound('levelup');
      w.dead = false;
      w.phase = 'calm';
      w.t = Math.max(45, 90 - w.n * 2);
      return;
    }
  }
  // Surge: pour them in for the whole surge time, as fast as the cap allows.
  w.elapsed += dt;
  if (w.elapsed < w.dur) {
    w.batchT -= dt;
    if (w.batchT <= 0) {
      w.batchT = 0.25;
      const room = MAX_HORDE - hordeAlive(g);
      // Thicker as the surge peaks.
      const peak = 0.6 + 0.8 * Math.sin(Math.PI * Math.min(1, w.elapsed / w.dur));
      const n = Math.min(Math.max(0, room), Math.max(1, Math.round(w.rate * 0.25 * peak + Math.random())));
      for (let i = 0; i < n; i++) spawnOne(g, hordeKind(g));
      // Heavies every 12 seconds from wave 2.
      if (w.n >= 2 && Math.floor((w.elapsed - dt) / 12) !== Math.floor(w.elapsed / 12)) {
        const u = zoneHorde(w.zone);
        for (let i = 0; i < Math.min(4, 1 + Math.floor(w.n / 4)); i++) spawnOne(g, u.heavy[Math.floor(Math.random() * u.heavy.length)], w.n >= 5);
      }
      // Every third wave: the boss arrives a third of the way in.
      if (w.n % 3 === 0 && !w.bossDone && w.elapsed > w.dur * 0.33) {
        w.bossDone = true;
        const kind = zoneHorde(w.zone).boss;
        const { x, y } = spawnPoint(g, w.dir, 0.3);
        const e = g.spawnEnemy(kind, x, y, threatAt(x, y));
        e.horde = true;
        e.aggro = true;
        // A horde boss is a lieutenant: half the health of the one in its stronghold.
        e.maxHp = e.hp = e.hp * 0.5 * (1 + 0.05 * w.n);
        e.dmg *= 0.6;
        e.name = `${ENEMIES[kind].name} (horde)`;
        g.hooks.toast(`BOSS: ${ENEMIES[kind].name} leads the horde!`, '#ff1744');
        g.hooks.sound('roar');
      }
    }
    return;
  }
  const left = hordeAlive(g);
  const over = w.elapsed > w.dur + 45;
  if (left <= Math.max(3, Math.floor(w.spawned * 0.05)) || over) {
    // Stragglers break and run.
    for (const e of g.enemies) {
      if (!e.horde || e.boss) continue;
      e.horde = false;
      e.aggro = false;
      e.latch = null;
    }
    const xp = 30 + 12 * w.n;
    const scrap = 20 + 8 * w.n;
    g.give('scrap', scrap, true);
    g.gainXp(xp);
    if (w.n % 2 === 0) g.packs.push(w.n >= 10 ? 'epic_pack' : w.n >= 6 ? 'rare_pack' : 'pack');
    g.stats.hordes = (g.stats.hordes ?? 0) + 1;
    giveCrate(g, 'war', 'horde outlasted');
    g.objectiveCounters.hordes = (g.objectiveCounters.hordes ?? 0) + 1;
    g.hooks.toast(w.dead ? `YOU SURVIVED A DEAD WAVE. Nobody does that. +${xp} XP, +${scrap} scrap.` : `HORDE ${w.n} SURVIVED! +${xp} XP, +${scrap} scrap${w.n % 2 === 0 ? ', a card pack' : ''}. They'll be stronger next time.`, '#76ff03');
    g.hooks.sound('levelup');
    w.dead = false;
    w.phase = 'calm';
    w.t = Math.max(35, 80 - w.n * 3);
  }
}

/** For the HUD: what the wave is doing right now. */
export function waveStatus(g: Game): { label: string; frac: number; urgent: boolean } | null {
  const w = g.wave;
  if (g.mode !== 'world' || g.player.dead) return null;
  if (w.dead && w.phase === 'warning') return { label: `☠ DEAD WAVE · ${compassName(w.dir)} · RUN ${compassName(w.dir + Math.PI)} · ${Math.ceil(w.t)}s`, frac: 1 - w.t / DEAD_WARNING, urgent: true };
  if (w.dead && w.phase === 'surge') {
    const d = Math.hypot(g.player.x - w.fx, g.player.y - w.fy);
    return { label: w.escT > 0 ? `☠ DEAD WAVE · ${Math.round(d)} m back · losing them ${Math.ceil(DEAD_HOLD - w.escT)}s` : `☠ DEAD WAVE · RUN · ${Math.round(d)} m behind you`, frac: Math.min(1, d / DEAD_ESCAPE), urgent: true };
  }
  if (w.phase === 'warning') return { label: `HORDE ${w.n} · ${compassName(w.dir)} · ${Math.ceil(w.t)}s`, frac: 1 - w.t / WARNING, urgent: true };
  if (w.phase === 'surge') {
    const alive = hordeAlive(g);
    const t = Math.max(0, w.dur - w.elapsed);
    return { label: t > 0 ? `HORDE ${w.n} · ${alive} on you · ${Math.ceil(t)}s left` : `HORDE ${w.n} · ${alive} left`, frac: Math.min(1, w.elapsed / w.dur), urgent: true };
  }
  if (w.t < 20) return { label: `Next horde in ${Math.ceil(w.t)}s`, frac: 1 - w.t / 20, urgent: false };
  return null;
}

export { FIRST_CALM };
