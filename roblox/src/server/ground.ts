import { mapValues } from '../shared/compat/js';
import { STYLES } from '../shared/play/kinds';
import type { Game } from '../shared/sim/game/game';
import { OBS } from '../shared/sim/shared/map';
import { packGround, type Block, type Ground, type Lot } from '../shared/play/wire';

/**
 * The Crater, as the players need it: each 32 m chunk boiled down to sixteen squares of ground, the biggest things
 * standing on it, and its buildings. The simulation lays the land; players only ever draw it.
 */

const CH = 32;
/** How far out it's drawn, in chunks. */
export const REACH = 9;

/** The chunks round the ship, nearest first. */
const RING: [number, number][] = [];
for (let y = -REACH; y <= REACH; y++) for (let x = -REACH; x <= REACH; x++) if (x * x + y * y <= (REACH + 0.5) * (REACH + 0.5)) RING.push([x, y]);
RING.sort((a, b) => a[0] * a[0] + a[1] * a[1] < b[0] * b[0] + b[1] * b[1]);

/** How far one block of a kind may stretch: cliffs and walls run on, rocks and trees come in lumps. */
function lump(o: number): number {
	if (o === OBS.TREE) return 5;
	if (o === OBS.CLIFF || o === OBS.BASTION || o === OBS.STRUCT || o === OBS.WALL || o === OBS.RUIN || o === OBS.PILLAR) return CH;
	return 6;
}

const used = buffer.create(CH * CH);

function digest(g: Game, cx: number, cy: number): Ground {
	const c = g.map.chunk(cx, cy);
	const ter: number[] = [];
	const count = new Map<number, number>();
	for (let sy = 0; sy < 4; sy++) {
		for (let sx = 0; sx < 4; sx++) {
			count.clear();
			let best = 0, bn = 0;
			for (let k = 0; k < 16; k++) {
				const x = sx * 8 + (k % 4) * 2 + 1, y = sy * 8 + k.idiv(4) * 2 + 1;
				const t = buffer.readu8(c.ter, y * CH + x);
				const n = (count.get(t) ?? 0) + 1;
				count.set(t, n);
				if (n > bn) {
					bn = n;
					best = t;
				}
			}
			ter.push(best);
		}
	}
	buffer.fill(used, 0, 0);
	const lots: Lot[] = [];
	const wx = cx * CH, wy = cy * CH;
	for (const b of c.buildings) {
		const ruin = b.style === 'ruin';
		let h = 0;
		for (let y = math.max(b.y0, wy); y < math.min(b.y1, wy + CH); y++) {
			for (let x = math.max(b.x0, wx); x < math.min(b.x1, wx + CH); x++) {
				const i = (y - wy) * CH + (x - wx);
				h = math.max(h, buffer.readu8(c.oh, i));
				if (!ruin) buffer.writeu8(used, i, 1);
			}
		}
		if (ruin || b.x0.idiv(CH) !== cx || b.y0.idiv(CH) !== cy) continue;
		lots.push({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, h: math.clamp(h / 2, 3, 90), style: math.max(0, STYLES.indexOf(b.style)), v: b.v % 256 });
	}
	const blocks: Block[] = [];
	for (let i = 0; i < CH * CH; i++) {
		const o = buffer.readu8(c.obs, i);
		if (o === 0 || buffer.readu8(used, i) !== 0) continue;
		const h = buffer.readu8(c.oh, i), lim = lump(o), x = i % CH, y = i.idiv(CH);
		const same = (k: number): boolean => buffer.readu8(used, k) === 0 && buffer.readu8(c.obs, k) === o && math.abs(buffer.readu8(c.oh, k) - h) <= 6;
		let w = 1;
		while (w < lim && x + w < CH && same(i + w)) w++;
		let d = 1;
		while (d < lim && y + d < CH) {
			let all = true;
			for (let k = 0; k < w; k++) {
				if (same(i + d * CH + k)) continue;
				all = false;
				break;
			}
			if (!all) break;
			d++;
		}
		for (let r = 0; r < d; r++) for (let k = 0; k < w; k++) buffer.writeu8(used, i + r * CH + k, 1);
		blocks.push({ x, y, w, d, h: math.max(0.5, h / 2), obs: o });
	}
	if (blocks.size() > 26) {
		blocks.sort((a, b) => a.w * a.d * a.h > b.w * b.d * b.h);
		while (blocks.size() > 26) blocks.pop();
	}
	return { cx, cy, ter, zone: buffer.readu8(c.zone, (CH * CH) / 2 + CH / 2), blocks, lots };
}

const sent = new Map<number, Ground>();
const keyOf = (cx: number, cy: number): number => cy * 65536 + cx;

/** Lays out as much new ground as fits in `budget` seconds. Returns what to send, if anything. */
export function moreGround(g: Game, budget: number): buffer | undefined {
	const t0 = os.clock();
	const p = g.player;
	// Look a little ahead: at speed she outruns the edge otherwise.
	const lead = math.clamp(p.speed * 1.2, -60, 100);
	const px = math.floor((p.x + math.cos(p.rot) * lead) / CH), py = math.floor((p.y + math.sin(p.rot) * lead) / CH);
	const out: Ground[] = [];
	for (const [dx, dy] of RING) {
		const cx = px + dx, cy = py + dy, k = keyOf(cx, cy);
		if (cx < 0 || cy < 0 || cx >= g.map.size / CH || cy >= g.map.size / CH || sent.has(k)) continue;
		const c = digest(g, cx, cy);
		sent.set(k, c);
		out.push(c);
		if (os.clock() - t0 > budget || out.size() >= 24) break;
	}
	return out.size() > 0 ? packGround(out) : undefined;
}

/** Forgets what's far behind, so it's sent again if she comes back. */
export function forgetGround(g: Game): void {
	const px = g.player.x / CH, py = g.player.y / CH;
	for (const [k, c] of sent) if ((c.cx + 0.5 - px) ** 2 + (c.cy + 0.5 - py) ** 2 > (REACH + 3.5) ** 2) sent.delete(k);
}

/** Something changed the ground there (the gate's doors): send it again. */
export function redoGround(x0: number, y0: number, x1: number, y1: number): void {
	for (let cy = math.floor(y0 / CH); cy <= math.floor(y1 / CH); cy++) for (let cx = math.floor(x0 / CH); cx <= math.floor(x1 / CH); cx++) sent.delete(keyOf(cx, cy));
}

/** Everything in range, for someone who just joined. */
export function allGround(): buffer[] {
	const all = mapValues(sent);
	const out: buffer[] = [];
	for (let i = 0; i < all.size(); i += 40) {
		const part: Ground[] = [];
		for (let k = i; k < math.min(all.size(), i + 40); k++) part.push(all[k]);
		out.push(packGround(part));
	}
	return out;
}

export function resetGround(): void {
	sent.clear();
}
