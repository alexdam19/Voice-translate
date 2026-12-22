/**
 * A small backtracking matcher for the regular expressions the game uses (Luau's patterns have no alternation):
 * literals, classes, \d \w \s \b, groups, |, * + ?, ^ and $, and the `g` and `i` flags.
 */
type Node =
	| { t: 'set'; neg: boolean; has: (c: string) => boolean }
	| { t: 'start' | 'end' | 'word' }
	| { t: 'group'; alts: Node[][]; n: number }
	| { t: 'repeat'; node: Node; min: number };

type Caps = Map<number, string>;

const isDigit = (c: string): boolean => c.match('^%d$')[0] !== undefined;
const isWord = (c: string): boolean => c.match('^[%w_]$')[0] !== undefined;
const isSpace = (c: string): boolean => c.match('^%s$')[0] !== undefined;

export class Rx {
	private alts: Node[][];
	private i = 1;
	private groups = 0;
	private src: string;
	private fold: boolean;
	private all: boolean;

	constructor(src: string, flags = '') {
		this.src = src;
		this.fold = flags.find('i', 1, true)[0] !== undefined;
		this.all = flags.find('g', 1, true)[0] !== undefined;
		this.alts = this.parseAlts();
	}

	/** Is it in there anywhere? */
	test(s: string): boolean {
		return this.search(s, 1) !== undefined;
	}

	/** The first match and its groups. */
	exec(s: string): string[] | undefined {
		const m = this.search(s, 1);
		if (!m) return undefined;
		const out = [s.sub(m[0], m[1] - 1)];
		for (let k = 1; k <= this.groups; k++) out.push(m[2].get(k) ?? '');
		return out;
	}

	/** s.replace(this, by): the first match, or all of them with the `g` flag. */
	replace(s: string, by: string | ((whole: string, a: string, b: string) => string)): string {
		let out = '';
		let at = 1;
		while (at <= s.size() + 1) {
			const m = this.search(s, at);
			if (!m) break;
			const [a, b, caps] = m;
			out += s.sub(at, a - 1) + (typeIs(by, 'string') ? by : by(s.sub(a, b - 1), caps.get(1) ?? '', caps.get(2) ?? ''));
			if (b === a) {
				out += s.sub(a, a);
				at = a + 1;
			} else at = b;
			if (!this.all) break;
		}
		return out + s.sub(at);
	}

	private search(s: string, from: number): [number, number, Caps] | undefined {
		for (let a = from; a <= s.size() + 1; a++) {
			const caps: Caps = new Map();
			let stop = 0;
			if (this.matchAlts(this.alts, s, a, caps, (e) => { stop = e; return true; })) return [a, stop, caps];
		}
		return undefined;
	}

	private matchAlts(alts: Node[][], s: string, p: number, caps: Caps, k: (p: number) => boolean): boolean {
		for (const seq of alts) if (this.matchSeq(seq, 0, s, p, caps, k)) return true;
		return false;
	}

	private matchSeq(seq: Node[], i: number, s: string, p: number, caps: Caps, k: (p: number) => boolean): boolean {
		if (i >= seq.size()) return k(p);
		return this.matchNode(seq[i], s, p, caps, (e) => this.matchSeq(seq, i + 1, s, e, caps, k));
	}

	private matchNode(n: Node, s: string, p: number, caps: Caps, k: (p: number) => boolean): boolean {
		if (n.t === 'set') {
			const c = s.sub(p, p);
			if (c === '') return false;
			const hit = n.has(c) || (this.fold && (n.has(c.lower()) || n.has(c.upper())));
			return hit !== n.neg && k(p + 1);
		}
		if (n.t === 'start') return p === 1 && k(p);
		if (n.t === 'end') return p === s.size() + 1 && k(p);
		if (n.t === 'word') return (p > 1 && isWord(s.sub(p - 1, p - 1))) !== isWord(s.sub(p, p)) && k(p);
		if (n.t === 'group') {
			return this.matchAlts(n.alts, s, p, caps, (e) => {
				const was = caps.get(n.n);
				caps.set(n.n, s.sub(p, e - 1));
				if (k(e)) return true;
				if (was === undefined) caps.delete(n.n);
				else caps.set(n.n, was);
				return false;
			});
		}
		// Greedy: as many as it can, giving them back one at a time.
		if (n.t === 'repeat') return this.matchRepeat(n.node, n.min, 0, s, p, caps, k);
		return false;
	}

	private matchRepeat(n: Node, min: number, count: number, s: string, p: number, caps: Caps, k: (p: number) => boolean): boolean {
		// min -1 stands for `?`: none or one.
		const most = min < 0 ? 1 : math.huge;
		if (count < most && this.matchNode(n, s, p, caps, (e) => e !== p && this.matchRepeat(n, min, count + 1, s, e, caps, k))) return true;
		return count >= min && k(p);
	}

	private peek(): string {
		return this.src.sub(this.i, this.i);
	}

	private take(): string {
		const c = this.peek();
		this.i++;
		return c;
	}

	private parseAlts(): Node[][] {
		const alts: Node[][] = [];
		let seq: Node[] = [];
		while (this.peek() !== '' && this.peek() !== ')') {
			if (this.peek() === '|') {
				this.i++;
				alts.push(seq);
				seq = [];
				continue;
			}
			const n = this.parseAtom();
			const q = this.peek();
			if (q === '*' || q === '+' || q === '?') {
				this.i++;
				seq.push({ t: 'repeat', node: n, min: q === '*' ? 0 : q === '+' ? 1 : -1 });
			} else seq.push(n);
		}
		alts.push(seq);
		return alts;
	}

	private parseAtom(): Node {
		const c = this.take();
		if (c === '^') return { t: 'start' };
		if (c === '$') return { t: 'end' };
		if (c === '.') return { t: 'set', neg: true, has: (x) => x === '\n' };
		if (c === '(') {
			this.groups++;
			const n = this.groups;
			const alts = this.parseAlts();
			this.i++;
			return { t: 'group', alts, n };
		}
		if (c === '[') return this.parseClass();
		if (c === '\\') {
			if (this.peek() === 'b') {
				this.i++;
				return { t: 'word' };
			}
			return { t: 'set', neg: false, has: this.parseEscape() };
		}
		return { t: 'set', neg: false, has: (x) => x === c };
	}

	private parseEscape(): (c: string) => boolean {
		const e = this.take();
		if (e === 'd') return isDigit;
		if (e === 'w') return isWord;
		if (e === 's') return isSpace;
		return (x) => x === e;
	}

	private parseClass(): Node {
		let neg = false;
		if (this.peek() === '^') {
			neg = true;
			this.i++;
		}
		const any: ((c: string) => boolean)[] = [];
		while (this.peek() !== ']') {
			const c = this.take();
			if (c === '\\') any.push(this.parseEscape());
			else if (this.peek() === '-' && this.src.sub(this.i + 1, this.i + 1) !== ']') {
				this.i++;
				const hi = this.take();
				any.push((x) => x >= c && x <= hi);
			} else any.push((x) => x === c);
		}
		this.i++;
		return { t: 'set', neg, has: (x) => any.some((f) => f(x)) };
	}
}
