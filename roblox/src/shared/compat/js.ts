/**
 * The bits of JavaScript the game leans on that Luau does differently. tools/port.mjs rewrites the game's source to
 * call these; nothing here is meant to be used by hand-written Roblox code.
 */

/* ---------------- Math ---------------- */

let rnd: () => number = () => math.random();
/** Math.random, replaceable so tests can seed it. */
export function random(): number {
	return rnd();
}
export function setRandom(f?: () => number): void {
	rnd = f !== undefined && f !== random ? f : () => math.random();
}

export function hypot(a: number, b: number, c = 0): number {
	return math.sqrt(a * a + b * b + c * c);
}

/** Math.round: halves go up (Luau's math.round sends -0.5 away from zero). */
export function round(x: number): number {
	return math.floor(x + 0.5);
}

export function trunc(x: number): number {
	return x < 0 ? math.ceil(x) : math.floor(x);
}

/** `x | 0`: to a signed 32-bit integer (bit32 works in unsigned). */
export function i32(x: number): number {
	const u = trunc(x) % 4294967296;
	return u >= 2147483648 ? u - 4294967296 : u;
}

/** Math.imul, in two halves so nothing passes 2^53. The result is unsigned: callers only mix it or `>>> 0` it. */
export function imul(a: number, b: number): number {
	const x = a % 4294967296, y = b % 4294967296;
	const lo = y % 65536;
	return (((x * ((y - lo) / 65536)) % 65536) * 65536 + x * lo) % 4294967296;
}

export function maxOf(xs: ReadonlyArray<number>): number {
	let m = -math.huge;
	for (const x of xs) if (x > m) m = x;
	return m;
}

export function minOf(xs: ReadonlyArray<number>): number {
	let m = math.huge;
	for (const x of xs) if (x < m) m = x;
	return m;
}

/** Number(x). */
export function num(x: unknown): number {
	if (x === true) return 1;
	if (x === false || x === '') return 0;
	return tonumber(x) ?? 0 / 0;
}

/** parseFloat: the number a string starts with. */
export function parseFloat(s: string): number {
	return tonumber(s.match('^%s*([+-]?%d*%.?%d+)')[0] ?? s.match('^%s*([+-]?%d+)')[0]) ?? 0 / 0;
}

export function isFinite(x: unknown): x is number {
	return typeIs(x, 'number') && x === x && x !== math.huge && x !== -math.huge;
}

export function toFixed(x: number, digits = 0): string {
	return string.format(`%.${digits}f`, x);
}

/** x.toLocaleString(): thousands separators. */
export function grouped(x: number): string {
	let s = tostring(math.floor(math.abs(x)));
	let out = '';
	while (s.size() > 3) {
		out = `,${s.sub(-3)}${out}`;
		s = s.sub(1, -4);
	}
	return (x < 0 ? '-' : '') + s + out;
}

/* ---------------- Strings ---------------- */

export function strSlice(s: string, from = 0, to = math.huge): string {
	const n = s.size();
	const a = from < 0 ? math.max(0, n + from) : from;
	const b = to < 0 ? n + to : math.min(n, to);
	return b <= a ? '' : s.sub(a + 1, b);
}

export function strHas(s: string, sub: string): boolean {
	return s.find(sub, 1, true)[0] !== undefined;
}

export function startsWith(s: string, sub: string): boolean {
	return s.sub(1, sub.size()) === sub;
}

export function endsWith(s: string, sub: string): boolean {
	return sub === '' || s.sub(-sub.size()) === sub;
}

export function trim(s: string): string {
	return s.match('^%s*(.-)%s*$')[0] as string;
}

/** s.replace(string, string): the first one only. */
export function strReplace(s: string, a: string, b: string): string {
	const [i, j] = s.find(a, 1, true);
	return i === undefined ? s : s.sub(1, i - 1) + b + s.sub((j as number) + 1);
}

/* ---------------- Arrays ---------------- */

export function slice<T extends defined>(a: ReadonlyArray<T>, from = 0, to = math.huge): T[] {
	const n = a.size();
	const lo = from < 0 ? math.max(0, n + from) : from;
	const hi = to < 0 ? n + to : math.min(n, to);
	const out: T[] = [];
	return hi <= lo ? out : (a.move(lo, hi - 1, 0, out) as T[]);
}

/** a.splice(i, del, ...add): takes out `del` from `i` (all the rest by default), puts `add` there, returns what came out. */
export function splice<T extends defined>(a: T[], i: number, del = math.huge, ...add: T[]): T[] {
	const n = a.size();
	const at = i < 0 ? math.max(0, n + i) : math.min(n, i);
	const count = math.clamp(del, 0, n - at);
	if (count === 1 && add.size() === 0) return [a.remove(at) as T];
	const out = slice(a, at, at + count);
	const rest = slice(a, at + count);
	truncate(a, at);
	for (const x of add) a.push(x);
	for (const x of rest) a.push(x);
	return out;
}

/** a.length = n (only ever to make it shorter). */
export function truncate<T>(a: T[], n: number): void {
	if (n === 0) table.clear(a);
	else for (let i = (a as defined[]).size() - 1; i >= n; i--) (a as defined[]).pop();
}

export function pushAll<T extends defined>(a: T[], more: ReadonlyArray<T>): number {
	for (const x of more) a.push(x);
	return a.size();
}

export function flatMap<T extends defined, U extends defined>(a: ReadonlyArray<T>, f: (x: T, i: number) => U[]): U[] {
	const out: U[] = [];
	a.forEach((x, i) => pushAll(out, f(x, i)));
	return out;
}

/** What a value comes back as after a trip through JSON: a copy, with every key of an object a string. */
export function viaJson<T>(x: T): T {
	if (!typeIs(x, 'table')) return x;
	const t = x as unknown as Map<defined, unknown>;
	const out = new Map<defined, unknown>();
	const list = t.get(1) !== undefined;
	for (const [k, v] of t) out.set(list ? k : tostring(k), viaJson(v));
	return out as unknown as T;
}

/** Array.sort: stable, with a comparator that returns a number (table.sort is neither). A merge sort, in place. */
export function sort<T extends defined>(a: T[], cmp: (a: T, b: T) => number): T[] {
	const n = a.size();
	// Short runs by insertion, then merged.
	const RUN = 8;
	for (let s = 0; s < n; s += RUN) {
		for (let i = s + 1; i < math.min(s + RUN, n); i++) {
			const v = a[i];
			let j = i - 1;
			while (j >= s && cmp(a[j], v) > 0) {
				a[j + 1] = a[j];
				j--;
			}
			a[j + 1] = v;
		}
	}
	for (let w = RUN; w < n; w *= 2) {
		for (let lo = 0; lo + w < n; lo += w * 2) {
			const mid = lo + w, hi = math.min(lo + w * 2, n);
			const left = slice(a, lo, mid);
			let i = 0, j = mid, k = lo;
			while (i < w && j < hi) a[k++] = cmp(left[i], a[j]) > 0 ? a[j++] : left[i++];
			while (i < w) a[k++] = left[i++];
		}
	}
	return a;
}

export function reverse<T extends defined>(a: T[]): T[] {
	for (let i = 0, j = a.size() - 1; i < j; i++, j--) {
		const t = a[i];
		a[i] = a[j];
		a[j] = t;
	}
	return a;
}

export function filled<T>(n: number, v: T): T[] {
	return table.create(n, v as defined) as T[];
}

export function fill<T>(a: T[], v: T): T[] {
	for (let i = 0; i < (a as defined[]).size(); i++) a[i] = v;
	return a;
}

/** [a, b, ...] without the ones that aren't there. */
export function present<T>(a?: T, b?: T, c?: T, d?: T): NonNullable<T>[] {
	const out: defined[] = [];
	if (a !== undefined) out.push(a as defined);
	if (b !== undefined) out.push(b as defined);
	if (c !== undefined) out.push(c as defined);
	if (d !== undefined) out.push(d as defined);
	return out as NonNullable<T>[];
}

/** Array.from({ length: n }, (_, i) => ...). */
export function times<T extends defined>(n: number, f: (x: undefined, i: number) => T): T[] {
	const out: T[] = [];
	for (let i = 0; i < n; i++) out.push(f(undefined, i));
	return out;
}

/* ---------------- Objects, maps and sets ---------------- */

/**
 * Object.keys and friends. JavaScript keeps the order things were put in; Luau tables have none. So the converter
 * marks the records the game may walk: `ordered` for a literal's own keys, `tracked` for one that is filled in later.
 * Anything else comes out sorted, so at least it's the same every run.
 */
const orders = new WeakMap<object, defined[]>();
const tracking = {
	__newindex: (t: object, k: unknown, v: unknown): void => {
		rawset(t as Map<unknown, unknown>, k, v);
		if (v !== undefined) (orders.get(t) as defined[]).push(k as defined);
	},
};

/** Notes the order an object literal's keys were written in, and of any added later. */
export function ordered<T extends object>(o: T, order: defined[]): T {
	orders.set(o, order);
	return setmetatable(o, tracking as never) as T;
}

/** An empty record that remembers the order its keys go in. */
export function tracked<T extends object>(o: T): T {
	return ordered(o, []);
}

export function keys(o: object | undefined): string[] {
	if (!o) return [];
	const t = o as unknown as Map<defined, defined>;
	const known = orders.get(o);
	const out: defined[] = [];
	let seen: Set<defined> | undefined;
	if (known) {
		seen = new Set<defined>();
		for (const k of known) {
			if (seen.has(k)) continue;
			seen.add(k);
			if (t.get(k) !== undefined) out.push(k);
		}
	}
	const rest: defined[] = [];
	for (const [k] of t) if (!seen || !seen.has(k)) rest.push(k);
	if (rest.size() > 1) rest.sort((a, b) => (typeIs(a, 'number') && typeIs(b, 'number') ? a < b : tostring(a) < tostring(b)));
	for (const k of rest) out.push(k);
	return out as string[];
}

export function values<T>(o: { [k: string]: T } | { [k: number]: T } | undefined): NonNullable<T>[] {
	const t = o as unknown as Map<string, NonNullable<T>>;
	return keys(o).map((k) => t.get(k) as NonNullable<T> & defined) as NonNullable<T>[];
}

export function entries<T>(o: { [k: string]: T } | { [k: number]: T } | undefined): [string, NonNullable<T>][] {
	const t = o as unknown as Map<string, NonNullable<T>>;
	return keys(o).map((k) => [k, t.get(k) as NonNullable<T>] as [string, NonNullable<T>]);
}

export function fromEntries<T>(list: ReadonlyArray<readonly [string, T]>): { [k: string]: T } {
	const out: { [k: string]: T } = {};
	for (const [k, v] of list) out[k] = v;
	return ordered(out, list.map((e) => e[0]));
}

export function assign<T extends object>(to: T, ...from: object[]): T {
	for (const o of from) for (const [k, v] of o as unknown as Map<defined, defined>) (to as unknown as Map<defined, defined>).set(k, v);
	return to;
}

export function mapKeys<K extends defined>(m: ReadonlyMap<K, defined>): K[] {
	const out: K[] = [];
	for (const [k] of m) out.push(k);
	return out;
}

export function mapValues<V extends defined>(m: ReadonlyMap<defined, V>): V[] {
	const out: V[] = [];
	for (const [, v] of m) out.push(v);
	return out;
}

/* ---------------- Typed arrays (buffers) ---------------- */

/** Uint8Array.fill. */
export function fillU8(b: buffer, v: number, from = 0, to = buffer.len(b)): buffer {
	if (to > from) buffer.fill(b, from, v, to - from);
	return b;
}

/** Int32Array.fill (and Uint32Array). */
export function fillI32(b: buffer, v: number, from = 0, to = buffer.len(b) / 4): buffer {
	if (to <= from) return b;
	// 0 and -1 are one repeated byte.
	if (v === 0 || v === -1) buffer.fill(b, from * 4, v === 0 ? 0 : 255, (to - from) * 4);
	else for (let i = from; i < to; i++) buffer.writei32(b, i * 4, v);
	return b;
}

export function fillF64(b: buffer, v: number): buffer {
	for (let i = 0; i < buffer.len(b); i += 8) buffer.writef64(b, i, v);
	return b;
}

/** [...typedArray]. */
export function bufferList(b: buffer, kind: 'u8' | 'i32' | 'f32', size: number): number[] {
	const out: number[] = [];
	for (let i = 0; i < buffer.len(b); i += size) out.push(kind === 'u8' ? buffer.readu8(b, i) : kind === 'i32' ? buffer.readi32(b, i) : buffer.readf32(b, i));
	return out;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function toBase64(b: buffer): string {
	const out: string[] = [];
	const n = buffer.len(b);
	const digit = (v: number): string => B64.sub(v + 1, v + 1);
	for (let i = 0; i < n; i += 3) {
		const v = buffer.readu8(b, i) * 65536 + (i + 1 < n ? buffer.readu8(b, i + 1) * 256 : 0) + (i + 2 < n ? buffer.readu8(b, i + 2) : 0);
		out.push(digit(v.idiv(262144)), digit(v.idiv(4096) % 64), i + 1 < n ? digit(v.idiv(64) % 64) : '=', i + 2 < n ? digit(v % 64) : '=');
	}
	return out.join('');
}

export function fromBase64(s: string): buffer {
	const pad = s.sub(-2) === '==' ? 2 : s.sub(-1) === '=' ? 1 : 0;
	const n = (s.size() / 4) * 3 - pad;
	const b = buffer.create(n);
	for (let i = 0, o = 0; i < s.size(); i += 4, o += 3) {
		let v = 0;
		for (let k = 1; k <= 4; k++) v = v * 64 + ((B64.find(s.sub(i + k, i + k), 1, true)[0] ?? 1) - 1);
		for (let k = 0; k < 3; k++) if (o + k < n) buffer.writeu8(b, o + k, v.idiv(256 ** (2 - k)) % 256);
	}
	return b;
}

/* ---------------- Time and timers ---------------- */

export function dateNow(): number {
	return DateTime.now().UnixTimestampMillis;
}

export function setTimeout(f: () => void, ms: number): void {
	task.delay(ms / 1000, f);
}
