import { setRandom } from '../compat/js';
import type { Rx } from '../compat/regex';

/** As much of vitest as the game's tests use. The runner (tools/test.luau) reads `suite` and runs it. */

export const suite: { name: string; run: () => void }[] = [];
let group = '';

export function describe(name: string, body: () => void): void {
	const was = group;
	group = was === '' ? name : `${was} > ${name}`;
	body();
	group = was;
}

type Body = () => void;
/** it(name, test), it(name, test, timeout) or it(name, { timeout }, test). */
export function it(name: string, a: Body | { timeout: number }, b?: Body | number): void {
	suite.push({ name: `${group} > ${name}`, run: (typeIs(a, 'function') ? a : b) as Body });
}

let cleanup: (() => void)[] = [];
export function onTestFinished(f: () => void): void {
	cleanup.push(f);
}
export function finish(): void {
	for (const f of cleanup) f();
	cleanup = [];
}

export function spyRandom(f: () => number): { mockRestore(): void } {
	setRandom(f);
	return {
		mockRestore() {
			setRandom();
		},
	};
}

type Bag = Map<unknown, unknown>;

function same(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (!typeIs(a, 'table') || !typeIs(b, 'table')) return false;
	return within(a as never, b as never) && within(b as never, a as never);
}

/** Everything in `b` is in `a`. */
function within(a: Bag, b: Bag): boolean {
	for (const [k, v] of b) if (!same(a.get(k), v)) return false;
	return true;
}

function show(v: unknown): string {
	if (typeIs(v, 'string')) return `"${v}"`;
	if (!typeIs(v, 'table')) return tostring(v);
	const bits: string[] = [];
	for (const [k, x] of v as unknown as Bag) if (bits.size() < 6) bits.push(`${tostring(k)}=${typeIs(x, 'table') ? '{..}' : tostring(x)}`);
	return `{${bits.join(', ')}}`;
}

class Expect {
	private v: unknown;
	private flip: boolean;
	declare not: Expect;

	constructor(v: unknown, flip = false) {
		this.v = v;
		this.flip = flip;
		if (!flip) this.not = new Expect(v, true);
	}

	private check(ok: boolean, what: string, want?: unknown): void {
		if (ok === this.flip) throw `expected ${show(this.v)} ${this.flip ? 'not ' : ''}${what}${want === undefined ? '' : ` ${show(want)}`}`;
	}

	toBe(x?: unknown): void { this.check(this.v === x, 'to be', x); }
	toEqual(x: unknown): void { this.check(same(this.v, x), 'to equal', x); }
	toMatchObject(x: unknown): void { this.check(typeIs(this.v, 'table') && within(this.v as never, x as never), 'to match', x); }
	toBeCloseTo(x: number, digits = 2): void { this.check(math.abs((this.v as number) - x) < 10 ** -digits / 2, 'to be close to', x); }
	toBeDefined(): void { this.check(this.v !== undefined, 'to be defined'); }
	toBeUndefined(): void { this.check(this.v === undefined, 'to be undefined'); }
	toBeNull(): void { this.check(this.v === undefined, 'to be null'); }
	toBeTruthy(): void { this.check(this.v !== undefined && this.v !== false && this.v !== 0 && this.v !== '', 'to be truthy'); }
	toBeGreaterThan(x: number): void { this.check((this.v as number) > x, 'to be greater than', x); }
	toBeGreaterThanOrEqual(x: number): void { this.check((this.v as number) >= x, 'to be at least', x); }
	toBeLessThan(x: number): void { this.check((this.v as number) < x, 'to be less than', x); }
	toBeLessThanOrEqual(x: number): void { this.check((this.v as number) <= x, 'to be at most', x); }
	toMatch(x: Rx): void { this.check(x.test(this.v as string), 'to match the pattern'); }
	toContain(x: defined): void {
		if (typeIs(this.v, 'string')) this.check(this.v.find(x as string, 1, true)[0] !== undefined, 'to contain', x);
		else this.check((this.v as defined[]).includes(x), 'to contain', x);
	}
}

export function expect(v?: unknown, _message?: string): Expect {
	return new Expect(v);
}
