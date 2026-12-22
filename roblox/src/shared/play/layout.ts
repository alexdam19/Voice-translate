import { MODULES } from '../sim/game/defs';

/**
 * Where things are, in studs. The Titan never moves: she sits at the origin, bow toward +X, starboard toward +Z, and
 * the wasteland is drawn moving round her. That keeps walking about inside steady at any speed.
 */

/** Studs to a metre: a 1.8 m person is a Roblox character. */
export const S = 3;
/** Deck cells are 2.5 m; the hull is 18 cells wide and 38 long (row 0 at the bow). */
export const CELL = 2.5 * S;
export const COLS = 18;
export const ROWS = 38;
export const DECKS = 7;
export const DECK_H = 11;
export const KEEL = 8;

export const HULL_L = ROWS * CELL + 15;
export const HULL_W = COLS * CELL;

/** Height of a deck's floor (0: the roof, 1-7 the stories under it, top to bottom). */
export const floorY = (deck: number): number => KEEL + (DECKS - deck) * DECK_H;
export const ROOF_Y = floorY(0);

/** Centre of a module on its deck: [x, z]. */
export function moduleXZ(key: string, cx: number, cy: number): [number, number] {
	const d = MODULES[key];
	// The bow battery stands a little forward of its cells, clear of the cabin.
	const fore = key === 'main_gun' && cy < 5 ? 4 * S : 0;
	return [(ROWS / 2 - (cy + d.h / 2)) * CELL + fore, (cx + d.w / 2 - COLS / 2) * CELL];
}

/** The captain's cabin, on a tower on the roof at the bow, high enough to see over the main battery (the simulation keeps these roof cells clear: see tools/patches.mjs). */
export const CAB = { x0: 22.5 * S, x1: 40 * S, z: 10 * S, y: ROOF_Y + 12, h: 15 };

/** The lifts: they run past every deck. */
export const LIFTS: { name: string; x: number; z: number }[] = [
	{ name: 'Lift A', cx: 6, cy: 6 }, { name: 'Lift B', cx: 10, cy: 18 }, { name: 'Lift C', cx: 6, cy: 28 },
].map((l) => ({ name: l.name, x: (ROWS / 2 - (l.cy + 1)) * CELL, z: (l.cx + 1 - COLS / 2) * CELL }));

/** The room a deck's module takes, for signs and lighting. */
export const CAT_COLOR: Record<string, string> = {
	command: '#40d0e8', weapon: '#ff7043', defense: '#90a4ae', army: '#9ccc65', crew: '#fff176', resource: '#ffb74d', power: '#ff5252', special: '#b388ff', utility: '#80cbc4',
};

/** World metres to the ship's frame (studs). */
export function toShip(wx: number, wy: number, sx: number, sy: number, rot: number): [number, number] {
	const dx = wx - sx, dy = wy - sy, c = math.cos(rot), s = math.sin(rot);
	return [(c * dx + s * dy) * S, (c * dy - s * dx) * S];
}

/** And back. */
export function toWorld(x: number, z: number, sx: number, sy: number, rot: number): [number, number] {
	const c = math.cos(rot), s = math.sin(rot);
	return [sx + (c * x - s * z) / S, sy + (s * x + c * z) / S];
}

export interface Station {
	key: string;
	label: string;
	action: string;
	/** Where you stand (or sit), and which way it faces: radians, 0 = the bow, + to starboard. */
	x: number;
	z: number;
	face: number;
}

/** What there is to use in the cabin. */
export const STATIONS: Station[] = [
	{ key: 'helm', label: 'Helm', action: 'Take the helm', x: 103, z: 0, face: 0 },
	{ key: 'gun1', label: 'Gunnery 1', action: 'Man a gun', x: 76, z: 24, face: math.pi / 2 },
	{ key: 'gun2', label: 'Gunnery 2', action: 'Man a gun', x: 90, z: 24, face: math.pi / 2 },
	{ key: 'gun3', label: 'Gunnery 3', action: 'Man a gun', x: 76, z: -24, face: -math.pi / 2 },
	{ key: 'gun4', label: 'Gunnery 4', action: 'Man a gun', x: 104, z: -24, face: -math.pi / 2 },
	{ key: 'map', label: 'Chart table', action: 'Open the map', x: 106, z: 17, face: 0 },
	{ key: 'yard', label: 'Shipyard console', action: 'Build and upgrade', x: 73, z: 13, face: math.pi },
	{ key: 'crew', label: 'Crew and companions', action: 'Recruit', x: 73, z: -13, face: math.pi },
];

export const isGunStation = (k: string): boolean => k.sub(1, 3) === 'gun';
