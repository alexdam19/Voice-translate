import type { Body, Snap } from '../shared/play/wire';
import { S, toWorld } from '../shared/play/layout';

/** Where the Titan is this frame, a little in the past so there's always a snapshot either side to move between. */

const LATE = 0.16;
const snaps: Snap[] = [];
let clock = 0;
export const ship = { x: 0, y: 0, rot: 0, speed: 0, ok: false };
/** The two snapshots being moved between, and how far along (0-1). */
export const view: { from?: Snap; to?: Snap; frac: number } = { frac: 0 };

export const turn = (a: number, b: number, k: number): number => {
	const d = b - a;
	return a + math.atan2(math.sin(d), math.cos(d)) * k;
};

export function push(s: Snap): void {
	const last = snaps[snaps.size() - 1];
	// Towed home, or a new world: nothing to slide between.
	if (last && (math.abs(last.x - s.x) + math.abs(last.y - s.y) > 200 || s.t < last.t)) snaps.clear();
	snaps.push(s);
	if (snaps.size() > 12) snaps.shift();
	if (snaps.size() === 1) clock = s.t - LATE;
}

export function tick(dt: number): void {
	const n = snaps.size();
	if (n === 0) return;
	const want = snaps[n - 1].t - LATE;
	clock += dt;
	// Drift back into step rather than jumping.
	clock = math.abs(want - clock) > 0.6 ? want : clock + (want - clock) * math.min(1, dt * 1.5);
	let a = snaps[0], b = snaps[0];
	for (let i = 1; i < n; i++) {
		b = snaps[i];
		if (b.t >= clock) break;
		a = b;
	}
	view.from = a;
	view.to = b;
	const span = b.t - a.t;
	const frac = span > 0.001 ? math.clamp((clock - a.t) / span, 0, 1.2) : 1;
	view.frac = frac;
	ship.x = a.x + (b.x - a.x) * frac;
	ship.y = a.y + (b.y - a.y) * frac;
	ship.rot = turn(a.rot, b.rot, frac);
	ship.speed = a.speed + (b.speed - a.speed) * frac;
	ship.ok = true;
}

/** The world's frame, at a point in it: east is +X, south is +Z, turned under the ship. */
export function worldCF(wx: number, wy: number): CFrame {
	const dx = wx - ship.x, dy = wy - ship.y, c = math.cos(ship.rot), s = math.sin(ship.rot);
	return new CFrame((c * dx + s * dy) * S, 0, (c * dy - s * dx) * S).mul(CFrame.Angles(0, ship.rot, 0));
}

export const groundAt = (x: number, z: number): [number, number] => toWorld(x, z, ship.x, ship.y, ship.rot);

/** Everything alive in the last snapshot, by id. */
export const latest = (): Body[] => (view.to ? view.to.bodies : []);
