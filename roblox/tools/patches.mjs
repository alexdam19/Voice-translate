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
    ['for (const c of this.chunks) if (c) yield c;', 'for (const [, c] of this.chunks) yield c;'],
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
