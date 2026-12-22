import { COMPOUND, FORWARD, inCompound, inFront } from '../shared/sim/shared/compound';
import { requestClearance } from '../shared/sim/game/systems/compound';
import { hypot } from './near';
import * as run from './run';

/**
 * The autopilot. A course set on the map takes her out through the Mega Hangar's gate (asking for it to be opened
 * and waiting till it is), along the roads where they go her way, and stops her there.
 */
interface Pt { x: number; y: number }
/** The far edge of the works in front of the gate, from the Hangar. */
const FRONT_Y = FORWARD.y1;
/** The legs still to come once the gate is open. */
let beyond: Pt[] | undefined, at: Pt | undefined, askT = 0;

/** Does the straight line from a to b cross the box? */
function crosses(a: Pt, b: Pt, x0: number, y0: number, x1: number, y1: number): boolean {
	let t0 = 0, t1 = 1;
	for (const [p, d, lo, hi] of [[a.x, b.x - a.x, x0, x1], [a.y, b.y - a.y, y0, y1]]) {
		if (math.abs(d) < 1e-6) {
			if (p < lo || p > hi) return false;
			continue;
		}
		const u = (lo - p) / d, v = (hi - p) / d;
		t0 = math.max(t0, math.min(u, v));
		t1 = math.min(t1, math.max(u, v));
	}
	return t0 < t1;
}

/** From a to b round the outside of the Mega Hangar: nothing gets through its wall. */
function around(a: Pt, b: Pt): Pt[] {
	const h = run.g.gen.hangar;
	if (!h) return [b];
	const box = (m: number): [number, number, number, number] => [h.x + COMPOUND.x0 - m, h.y + COMPOUND.y0 - m, h.x + COMPOUND.x1 + m, h.y + FRONT_Y + m];
	const [x0, y0, x1, y1] = box(90), [cx0, cy0, cx1, cy1] = box(230);
	const pts: Pt[] = [a, { x: cx0, y: cy0 }, { x: cx1, y: cy0 }, { x: cx1, y: cy1 }, { x: cx0, y: cy1 }, b];
	// The shortest way over the box's corners.
	const best = [0, math.huge, math.huge, math.huge, math.huge, math.huge], from = [0, 0, 0, 0, 0, 0];
	for (let k = 0; k < 5; k++) {
		for (let i = 0; i < 6; i++) {
			for (let j = 1; j < 6; j++) {
				const d = best[i] + hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
				if (d < best[j] && !crosses(pts[i], pts[j], x0, y0, x1, y1)) {
					best[j] = d;
					from[j] = i;
				}
			}
		}
	}
	if (best[5] === math.huge) {
		// Among the works in front of the gate: down the lane first.
		const lane = { x: h.x, y: h.y + FRONT_Y + 120 };
		return inFront(a.x - h.x, a.y - h.y, 95) ? [lane, ...around(lane, b)] : [b];
	}
	const out: Pt[] = [];
	for (let i = 5; i !== 0; i = from[i]) out.unshift(pts[i]);
	return out;
}

/** The way from a to b: by road unless that's far out of her way. */
function route(a: Pt, b: Pt): Pt[] {
	const h = run.g.gen.hangar;
	const straight = hypot(b.x - a.x, b.y - a.y);
	const rr = straight > 1200 ? run.g.gen.roadRoute?.(a.x, a.y, b.x, b.y) : undefined;
	if (rr && rr.size() > 1) {
		const z = rr[rr.size() - 1];
		const legs = hypot(rr[0].x - a.x, rr[0].y - a.y) + hypot(z.x - b.x, z.y - b.y);
		let len = legs;
		for (let i = 1; i < rr.size(); i++) len += hypot(rr[i].x - rr[i - 1].x, rr[i].y - rr[i - 1].y);
		if (len < straight * 1.5 && legs < straight * 0.45) {
			// The roads run right up to the Hangar's door: pick them up outside its wall.
			const out = h ? rr.filter((q) => !inCompound(q.x - h.x, q.y - h.y, 700)) : [];
			if (out.size() > 0) return [...around(a, out[0]), ...out.filter((_, i) => i > 0), ...around(out[out.size() - 1], b)];
		}
	}
	return around(a, b);
}

export function plot(x: number, y: number): void {
	const g = run.g, p = g.player, h = g.gen.hangar, to = { x, y };
	beyond = undefined;
	at = undefined;
	p.goal = to;
	g.helm.lever = 0;
	g.helm.brake = 0;
	g.helm.brakeSet = false;
	const within = h !== undefined && inCompound(p.x - h.x, p.y - h.y);
	if (h && within !== inCompound(x - h.x, y - h.y)) {
		const inner = { x: h.x, y: h.y + COMPOUND.y1 - 120 }, outer = { x: h.x, y: h.y + FRONT_Y + 120 };
		p.path = within ? [inner] : [...route(p, outer), inner];
		beyond = within ? [outer, ...route(outer, to)] : [to];
		if (!within) p.path.pop();
		if (!within) beyond.unshift(inner);
		askT = 0;
	} else p.path = route(p, to);
}

export function clearCourse(): void {
	beyond = undefined;
	run.g.player.path = [];
	run.g.player.goal = undefined;
}

/** Each step: the gate, corners cut short, and arriving. */
export function autopilot(dt: number): void {
	const g = run.g, p = g.player, to = p.goal;
	if (!to) {
		beyond = undefined;
		return;
	}
	// She takes a long way to stop, and at speed a long way to turn: brake in good time, and steer for the next point early.
	const stop = (p.speed * p.speed) / 3.4 + 30;
	const far = (q: Pt): number => hypot(q.x - p.x, q.y - p.y);
	const halt = (): void => {
		p.path = [];
		g.helm.lever = 0;
		g.helm.brake = 1;
		g.helm.brakeSet = true;
	};
	if (beyond) {
		if (p.path.size() > 0) at = p.path[p.path.size() - 1];
		askT -= dt;
		if (g.compound.gate.applied > 0) {
			p.path = [...p.path, ...beyond];
			beyond = undefined;
			g.helm.brake = 0;
			g.helm.brakeSet = false;
		} else if (at && far(at) < math.max(700, stop)) {
			if (askT <= 0) {
				askT = 12;
				requestClearance(g, 'player');
			}
			// Waits for the doors.
			if (p.path.size() <= 1 && far(at) < stop) halt();
		}
		return;
	}
	// The doors shut again before she got there: ask once more.
	const h = g.gen.hangar;
	askT -= dt;
	if (h && askT <= 0 && g.compound.gate.applied === 0 && inCompound(p.x - h.x, p.y - h.y) && !inCompound(to.x - h.x, to.y - h.y)) {
		askT = 12;
		requestClearance(g, 'player');
	}
	while (p.path.size() > 1) {
		const a = p.path[0], b = p.path[1];
		// Within reach of the turn, or already past it.
		const past = (p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y) > 0 && far(a) < 400;
		// A point inside her turning circle would have her going round it for ever.
		const off = math.abs(math.atan2(math.sin(math.atan2(a.y - p.y, a.x - p.x) - p.rot), math.cos(math.atan2(a.y - p.y, a.x - p.x) - p.rot)));
		const round = off > 1 && far(a) < 350 && p.speed > 8;
		if (far(a) < math.max(60, math.abs(p.speed) * 3) || past || round) p.path.remove(0);
		else break;
	}
	if (p.path.size() <= 1 && far(to) < math.max(stop, 60)) {
		clearCourse();
		halt();
		run.toast('Autopilot: we have arrived, Captain.', '#69f0ae');
	}
}
