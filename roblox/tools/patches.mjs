/**
 * The few places in the browser game's source that no general rule can convert. Each is [find, replace] on the
 * original text, applied before converting; `find` has to match exactly once, so if the source moves on, the build
 * says so instead of quietly leaving something out.
 */
export const PATCHES = {
  // Only ever looked up by index, and a part that's gone is skipped.
  'game/systems/colossus.ts': [['const alive = c.parts.map((id) => partOf(g, id));', 'const alive = new Map(c.parts.map((id, i) => [i, partOf(g, id)] as [number, Enemy | null]).filter((e): e is [number, Enemy] => !!e[1]));'], ['const e = alive[i];', 'const e = alive.get(i);'], ['!(alive[i] && alive[i]!.hp > 0)', '!((alive.get(i)?.hp ?? 0) > 0)'], ['const core = alive[coreI];', 'const core = alive.get(coreI);']],
  // 19 million slots, nearly all empty: fine as a sparse JS array, 300 MB as a Luau table.
  'shared/map.ts': [
    ['private chunks: (MapChunk | undefined)[];', 'private chunks: Map<number, MapChunk>;'],
    ['this.chunks = new Array(this.cps * this.cps);', 'this.chunks = new Map<number, MapChunk>();'],
    ['let c = this.chunks[k];', 'let c = this.chunks.get(k);'],
    ['this.chunks[k] = c;', 'this.chunks.set(k, c);'],
    ['return this.chunks[cy * this.cps + cx];', 'return this.chunks.get(cy * this.cps + cx);'],
    ['for (const c of this.chunks) {\n      if (!c) continue;', 'for (const [, c] of this.chunks) {'],
    ['for (let k = 0; k < this.chunks.length; k++) {\n      const c = this.chunks[k];\n      if (!c || c.touched) continue;', 'for (const [k, c] of this.chunks) {\n      if (c.touched) continue;'],
    ['this.chunks[k] = undefined;', 'this.chunks.delete(k);'],
    // A 100 m hull covers thousands of tiles, checked every step for the few that can stop it. Remember which chunks have any.
    ['  touched: boolean;\n', '  touched: boolean;\n  hard?: boolean;\n'],
    ['if (v.obs !== undefined) c.obs[i] = v.obs;', 'if (v.obs !== undefined) {\n      c.obs[i] = v.obs;\n      c.hard = undefined;\n    }'],
    ['  /** Clearance at a tile, 3 x tiles', `  /** Could anything in this rectangle stop a hull that crushes everything else? */
  anyHard(x0: number, y0: number, x1: number, y1: number): boolean {
    if (!this.inside(x0, y0) || !this.inside(x1, y1)) return true;
    for (let cy = y0 >> CH_SHIFT; cy <= y1 >> CH_SHIFT; cy++) {
      for (let cx = x0 >> CH_SHIFT; cx <= x1 >> CH_SHIFT; cx++) {
        const c = this.chunk(cx, cy);
        if (c.hard === undefined) {
          c.hard = false;
          for (let i = 0; i < c.obs.length; i++) {
            if (hardObs(c.obs[i])) {
              c.hard = true;
              break;
            }
          }
        }
        if (c.hard) return true;
      }
    }
    return false;
  }

  /** Clearance at a tile, 3 x tiles`],
    ['for (const c of this.chunks) if (c) yield c;', 'for (const [, c] of this.chunks) yield c;'],
  ],
  'shared/motion.ts': [
    ["import { CLEAR_REACH, crushable, type GameMap,", "import { CLEAR_REACH, crushable, isCrushMode, type GameMap,"],
    ['y1 = Math.floor(y + r);\n  for (let ty = y0;', 'y1 = Math.floor(y + r);\n  if (isCrushMode(mode) && !map.anyHard(x0, y0, x1, y1)) return false;\n  for (let ty = y0;'],
    ['y1 = Math.floor(y + r);\n    for (let ty = y0;', 'y1 = Math.floor(y + r);\n    if (isCrushMode(mode) && !map.anyHard(x0, y0, x1, y1)) break;\n    for (let ty = y0;'],
  ],
  // Luau's built-in Perlin noise: the same spread, about ten times faster than ours in script. The Crater's hills land
  // elsewhere than in the browser's; its zones, roads and places don't move.
  'shared/noise.ts': [
    ['/** Seeded 2D Perlin noise.', 'declare function nativeNoise(x: number, y: number, z: number): number;\n\n/** Seeded 2D Perlin noise.'],
    ['private p = new Uint8Array(512);', 'private ox = 0;\n  private oy = 0;\n  private oz = 0;'],
    [/const perm = new Uint8Array\(256\);[\s\S]*?this\.p\[i\] = perm\[i & 255\];/, 'this.ox = Math.floor(rnd() * 256);\n    this.oy = Math.floor(rnd() * 256);\n    this.oz = Math.floor(rnd() * 256);'],
    [/const fx = Math\.floor\(x\), fy = Math\.floor\(y\);[\s\S]*?return lerp\(x1, x2, v\);/, 'return nativeNoise(x + this.ox, y + this.oy, this.oz);'],
  ],
  // With that noise a river wanders through Iron Hollow's wall: they stop at a fort.
  'shared/mapgen.ts': [
    ['if (rivers.length && z !== ZONE.EDGE) {', "if (rivers.length && z !== ZONE.EDGE && !regions.some((r) => r.kind === 'settlement' && Math.hypot(x - r.x, y - r.y) < r.r)) {"],
  ],
  // The captain's cabin stands on the roof at the bow here: 8 cells wide, round the head of Lift A, with its stairs behind.
  // The bow battery's cells (rows 1 to 4) reach just under its front; the turret is drawn that much further forward.
  'game/defs.ts': [
    ['  return deck === ROOF ? inR(TITAN_SKYLIGHT)', '  if (deck === ROOF && (inR({ c0: 5, c1: 12, r0: 5, r1: 9 }) || inR({ c0: 8, c1: 9, r0: 10, r1: 12 }))) return true;\n  return deck === ROOF ? inR(TITAN_SKYLIGHT)'],
  ],
  // The rim band it flattens is far wider than she moves in a step: seven looks a second miss nothing.
  'game/systems/movement.ts': [
    ['    crushUnder(g, t, full);', '    if (full || (t.crushAt ?? 0) <= g.time) {\n      t.crushAt = g.time + 0.14;\n      crushUnder(g, t, full);\n    }'],
  ],
  'game/tank.ts': [
    ['  crushT = 0;', '  crushT = 0;\n  /** When it next looks for things to flatten. */\n  crushAt?: number;'],
  ],
  // Planned again, the route can have fewer points: measure the one she's on now.
  'game/systems/nav.ts': [
    ['  const total = n.cum[last];', '  const total = n.cum[n.cum.length - 1];'],
  ],
  // Everyone in the place is crew, each on a gun of their own. The gun being stepped or hitting something is `gunner`.
  'game/systems/gunner.ts': [
    ['  magOf(g, m);\n  g.hooks.sound(\'vhs\');', '  g.gunners.set(m.id, g.gunner);\n  magOf(g, m);\n  g.hooks.sound(\'vhs\');'],
    ['  const gn = g.gunner;\n  g.gunner = null;', '  const gn = g.gunner;\n  g.gunner = null;\n  g.gunners.delete(gn.id);'],
    ['  gn.id = next.id;', '  if (g.gunners.has(next.id)) return;\n  g.gunners.delete(gn.id);\n  g.gunners.set(next.id, gn);\n  gn.id = next.id;'],
    ['  const gn = g.gunner;\n  if (!gn) return;\n  gn.t += dt;', '  const now = g.gunner;\n  for (const gn of [...g.gunners.values()]) tickGunner(g, gn, dt);\n  g.gunner = now && g.gunners.get(now.id) === now ? now : null;\n}\n\nfunction tickGunner(g: Game, gn: Gunner, dt: number): void {\n  gn.t += dt;'],
    ['(m.wreck ?? 0) >= 1) leaveGun(g);', "(m.wreck ?? 0) >= 1) {\n    g.gunner = gn;\n    leaveGun(g);\n  }"],
  ],
  'game/systems/weapons.ts': [
    ['if (t === g.player && g.gunner?.id === m.id) {', 'const gnr = t === g.player ? g.gunners.get(m.id) : undefined;\n    if (gnr) {\n      g.gunner = gnr;'],
  ],
  'game/systems/damage.ts': [
    ['  if (g.gunner && o.srcTank === g.player.id && o.wkey === g.gunner.wkey) gunnerHit(g, e, e.hp <= 0);', `  if (o.srcTank === g.player.id) {
    const was = g.gunner;
    for (const gn of g.gunners.values()) {
      if (o.wkey !== gn.wkey) continue;
      g.gunner = gn;
      gunnerHit(g, e, e.hp <= 0);
    }
    g.gunner = was;
  }`],
  ],
  // `undefined` can't sit in the middle of a Luau array: an empty slot is `false`.
  'shared/inventory.ts': [
    ['export type Slot = Stack | null;', 'export type Slot = Stack | false;'],
    ['new Array<Slot>(size).fill(null)', 'new Array<Slot>(size).fill(false)'],
    ['this.slots[i] = slots[i] ? { ...slots[i]! } : null;', 'this.slots[i] = slots[i] ? { ...(slots[i] as Stack) } : false;'],
    ['if (s.n <= 0) this.slots[i] = null;', 'if (s.n <= 0) this.slots[i] = false;'],
    ['this.slots.fill(null);', 'this.slots.fill(false);'],
    ['this.slots.push(null);', 'this.slots.push(false);'],
    ['this.slots.map((s) => (s ? { ...s } : null))', 'this.slots.map((s) => (s ? { ...s } : false))'],
  ],
  'shared/fog.ts': [
    ['btoa(String.fromCharCode(...bytes))', 'toBase64(bytes)'],
    ['const bin = atob(b);', 'const bin = fromBase64(b);'],
    ['(bin.charCodeAt(i >> 3) >> (i & 7)) & 1', '(bin[i >> 3] >> (i & 7)) & 1'],
    ["import { CH } from './map';", "import { CH } from './map';\ndeclare function toBase64(b: Uint8Array): string;\ndeclare function fromBase64(s: string): Uint8Array;"],
  ],
  // A place turns the dev build on with a Workspace attribute.
  'game/devFlag.ts': [
    [`(() => {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { IRONCRAWL_DEV?: boolean };
  return !!w.IRONCRAWL_DEV || /[?&]dev(=|&|$)/.test(window.location?.search ?? '');
})()`, 'devFlag()'],
    ['export const DEV: boolean', 'declare function devFlag(): boolean;\nexport const DEV: boolean'],
  ],
  // Functions held in fields, not methods: Luau calls the two differently.
  'game/game.ts': [
    ['  gunner: Gunner | null = null;', "  gunner: Gunner | null = null;\n  /** Everyone on a gun (Roblox: there's a whole crew), by module id. */\n  gunners = new Map<number, Gunner>();"],
    ['  toast(text: string, color?: string): void;', '  toast: (text: string, color?: string) => void;'],
    ['  sound(name: string, x?: number, y?: number, vol?: number): void;', '  sound: (name: string, x?: number, y?: number, vol?: number) => void;'],
    ['  chest(kind: ChestKind, rewards: Reward[], choice: boolean): void;', '  chest: (kind: ChestKind, rewards: Reward[], choice: boolean) => void;'],
    ['  levelUp(reward: LevelReward): void;', '  levelUp: (reward: LevelReward) => void;'],
    ['  died(): void;', '  died: () => void;'],
    ['  enterDeadZone(): void;', '  enterDeadZone: () => void;'],
    ['  victory?(): void;', '  victory?: () => void;'],
  ],
  // The phone's limit: the server runs this for everyone in the place.
  'game/systems/waves.ts': [["typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 420 : 900", '420']],
  'game/save.ts': [
    ['g.builds.map(({ modId, order: _o, ...b }) => ({ ...b, mod: idx(modId) }))', 'g.builds.map((b) => ({ kind: b.kind, to: b.to, t: b.t, total: b.total, cost: b.cost, mod: idx(b.modId) }))'],
    ['.map(({ mod, ...b }) => ({ ...b, modId: at(mod) }))', '.map((b) => ({ kind: b.kind, to: b.to, t: b.t, total: b.total, cost: b.cost, modId: at(b.mod) }))'],
    ['bumpUid(Math.max(d.nextUid ?? 1, ...g.armory.map((w) => w.uid), ...g.player.modules.map((m) => m.weapon?.uid ?? 0)));', 'bumpUid(Math.max(d.nextUid ?? 1, Math.max(...g.armory.map((w) => w.uid)), Math.max(...g.player.modules.map((m) => m.weapon?.uid ?? 0))));'],
    ["typeof w.touchedFeatures === 'function' ? [...w.touchedFeatures()] : [{ nodes: g.gen.nodes, sites: g.gen.sites, runes: g.gen.runes }]", '[...w.touchedFeatures()]'],
    ['localStorage.setItem(SAVE_KEY, JSON.stringify(serialize(g)));', 'storeSave(SAVE_KEY, serialize(g));'],
    ['const raw = localStorage.getItem(SAVE_KEY);\n    if (!raw) return null;\n    const d = JSON.parse(raw) as SaveData;', 'const d = readSave(SAVE_KEY) as SaveData | undefined;'],
    ['return d && d.v >= 3', 'return d !== undefined && d.v >= 3'],
    ['localStorage.removeItem(SAVE_KEY);', 'dropSave(SAVE_KEY);'],
    ['export function saveGame(', 'declare function storeSave(key: string, d: unknown): void;\ndeclare function readSave(key: string): unknown;\ndeclare function dropSave(key: string): void;\n\nexport function saveGame('],
  ],
};

/** Files that belong to the browser: Roblox has its own input and sound. */
export const SKIP = ['game/input.ts', 'game/audio.ts'];

/** Tests that need the browser, the disk or the Dead Zone's web server. */
export const SKIP_TESTS = ['art.test.ts', 'deadzone.test.ts'];
