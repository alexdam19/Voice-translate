import { MODULES } from '../shared/sim/game/defs';
import type { Tank } from '../shared/sim/game/tank';
import { CAT_COLOR, CELL, DECKS, floorY, LIFTS, moduleXZ, ROWS } from '../shared/play/layout';
import { ball, lamp, put, rod, sign } from '../shared/play/make';
import { rooms } from './hull';

/**
 * Every building the simulation has aboard, as a room you can walk into: it goes up as scaffolding while the builders
 * are at it, and fills out with each level. Guns are drawn by each player's own machine (they turn), see client/guns.ts.
 */

const M = Enum.Material;
interface Spot {
	f: Instance;
	/** Centre, floor, size along the hull (x) and across it (z). */
	x: number;
	y: number;
	z: number;
	sx: number;
	sz: number;
	lvl: number;
	/** Toward the hull's side: +1 starboard, -1 port. */
	side: number;
}

const built = new Map<number, { f: Folder; sig: string }>();

/** Runs along a room's length: n places across x, against the outer wall. */
function row(s: Spot, n: number, make: (x: number, z: number, i: number) => void, depth = 0.3): void {
	for (let i = 0; i < n; i++) make(s.x + ((i + 0.5) / n - 0.5) * (s.sx - 2), s.z + s.side * s.sz * depth, i);
}

function bunks(s: Spot, color: string): void {
	const n = math.max(2, math.floor(s.sx / 7));
	row(s, n, (x, z) => {
		for (const h of [1.2, 4.2]) {
			put(s.f, x, s.y + h, z, 5.4, 0.5, 3, '#5b626b', { mat: M.Metal });
			put(s.f, x, s.y + h + 0.45, z, 5.2, 0.4, 2.8, color, { mat: M.Fabric });
			put(s.f, x - 2, s.y + h + 0.8, z, 1.1, 0.4, 2, '#f0ead8', { mat: M.Fabric });
		}
		for (const k of [-2.7, 2.7]) put(s.f, x + k, s.y + 2.8, z, 0.3, 5.6, 0.3, '#3a4048', { mat: M.Metal });
	});
	if (s.lvl >= 2) {
		put(s.f, s.x, s.y + 1.3, s.z - s.side * s.sz * 0.22, 3.4, 0.3, 2.6, '#8d5a2b', { mat: M.Wood });
		rod(s.f, s.x, s.y + 2, s.z - s.side * s.sz * 0.22, 0.3, 1, '#ffd740', 'y', { mat: M.Neon, ghost: true });
	}
}

function crates(s: Spot, n: number, a: string, b: string): void {
	for (let i = 0; i < n; i++) {
		const col = i % 4, r = math.floor(i / 4) % 3, up = math.floor(i / 12);
		put(s.f, s.x + (col - 1.5) * 3.4, s.y + 1.6 + up * 3.1, s.z + s.side * (s.sz / 2 - 2.4 - r * 3.3), 3, 3, 3, i % 3 === 0 ? b : a, { mat: i % 2 === 0 ? M.WoodPlanks : M.Metal });
	}
}

function engine(s: Spot, color: string, glow: string): void {
	const r = math.min(s.sz * 0.3, 4);
	rod(s.f, s.x, s.y + r + 0.6, s.z, r, s.sx * 0.8, color, 'x', { mat: M.Metal });
	for (let i = -1; i <= 1; i++) rod(s.f, s.x + i * s.sx * 0.24, s.y + r + 0.6, s.z, r + 0.35, 0.8, '#c8963c', 'x', { mat: M.Metal });
	const g = rod(s.f, s.x - s.sx * 0.41, s.y + r + 0.6, s.z, r * 0.7, 0.4, glow, 'x', { mat: M.Neon, ghost: true });
	lamp(g, glow, 22, 1.4);
	for (const k of [-0.3, 0.3]) rod(s.f, s.x + s.sx * k, s.y + r * 2 + 1.6, s.z, 0.5, 3, '#7a4a32', 'y', { mat: M.CorrodedMetal });
}

function core(s: Spot, glow: string, metal: string): void {
	const c = rod(s.f, s.x, s.y + 4, s.z, 2.4 + s.lvl * 0.2, 7, glow, 'y', { mat: M.Neon, see: 0.15 });
	lamp(c, glow, 28, 1.6);
	rod(s.f, s.x, s.y + 0.7, s.z, 4.4, 1.4, metal, 'y', { mat: M.Metal });
	rod(s.f, s.x, s.y + 7.8, s.z, 4, 1, metal, 'y', { mat: M.Metal });
	for (let i = 0; i < 6; i++) {
		const a = (i / 6) * math.pi * 2;
		rod(s.f, s.x + math.cos(a) * 3.7, s.y + 4, s.z + math.sin(a) * 3.7, 0.25, 7, '#c8963c', 'y', { mat: M.Metal });
	}
}

function vehicle(f: Instance, x: number, y: number, z: number, color: string, tank: boolean): void {
	put(f, x, y + 2, z, 10, 2, 5.4, color, { mat: M.Metal });
	put(f, x - 0.6, y + 3.7, z, 4.6, 1.8, 3.6, tank ? color : '#22262d', { mat: M.Metal });
	if (tank) rod(f, x + 5, y + 3.9, z, 0.35, 6, '#2a2e35', 'x', { mat: M.Metal });
	for (const s of [-1, 1]) {
		if (tank) put(f, x, y + 1.1, z + s * 2.9, 10.6, 2.2, 1.4, '#1c1f24', { mat: M.CorrodedMetal });
		else for (const k of [-3.2, 3.2]) rod(f, x + k, y + 1.2, z + s * 2.9, 1.3, 1.1, '#1c1f24', 'z');
	}
}

function desk(s: Spot, x: number, z: number, glow: string): void {
	put(s.f, x, s.y + 1.4, z, 5, 2.8, 2.2, '#2f353d', { mat: M.Metal });
	put(s.f, x, s.y + 4, z, 4, 2, 0.25, glow, { mat: M.Neon, see: 0.2, ghost: true });
}

const FURNISH: Record<string, (s: Spot) => void> = {
	bridge: (s) => {
		const t = rod(s.f, s.x, s.y + 1.5, s.z, 5, 3, '#22262d', 'y', { mat: M.Metal });
		lamp(t, '#40d0e8', 30, 1.2);
		rod(s.f, s.x, s.y + 3.1, s.z, 4.6, 0.2, '#40d0e8', 'y', { mat: M.Neon, see: 0.3, ghost: true });
		for (let i = 0; i < 5 + s.lvl; i++) {
			const a = i * 2.4;
			put(s.f, s.x + math.cos(a) * (1 + (i % 4)), s.y + 3.7, s.z + math.sin(a) * (1 + (i % 4)), 0.8, 0.6 + (i % 3) * 0.7, 0.8, '#80f0ff', { mat: M.Neon, see: 0.4, ghost: true });
		}
		row(s, 4, (x, z) => desk(s, x, z, '#40d0e8'), 0.42);
	},
	quarters: (s) => bunks(s, '#3b6ea5'),
	barracks: (s) => {
		bunks(s, '#5a6e3a');
		row(s, 5, (x, z) => rod(s.f, x, s.y + 2.4, z, 0.2, 4.4, '#22262d', 'y', { mat: M.Metal }), -0.4);
	},
	hydroponics: (s) => {
		row(s, 3, (x, z) => {
			for (const h of [0.8, 3.4]) {
				put(s.f, x, s.y + h, z, 3.8, 0.9, 9, '#e0e4e8', { mat: M.SmoothPlastic });
				put(s.f, x, s.y + h + 0.9, z, 3.4, 1, 8.4, h > 2 ? '#7cb342' : '#558b2f', { mat: M.Grass });
			}
		}, 0.05);
		const l = put(s.f, s.x, s.y + 8.4, s.z, s.sx - 2, 0.3, 2, '#e07bff', { mat: M.Neon, ghost: true });
		lamp(l, '#d580ff', 24, 1.2);
	},
	medbay: (s) => {
		row(s, 2, (x, z) => {
			put(s.f, x, s.y + 1.5, z, 3, 0.8, 6.4, '#f5f7fa', { mat: M.Fabric });
			put(s.f, x, s.y + 0.6, z, 2.4, 1.2, 5.6, '#90a4ae', { mat: M.Metal });
		}, 0.15);
		put(s.f, s.x, s.y + 6, s.z + s.side * (s.sz / 2 - 1), 4, 1.2, 0.3, '#ff1744', { mat: M.Neon, ghost: true });
		put(s.f, s.x, s.y + 6, s.z + s.side * (s.sz / 2 - 1), 1.2, 4, 0.3, '#ff1744', { mat: M.Neon, ghost: true });
	},
	mess_hall: (s) => {
		row(s, 3, (x, z) => {
			put(s.f, x, s.y + 2.4, z, 3, 0.4, 12, '#8d5a2b', { mat: M.Wood });
			for (const k of [-2.4, 2.4]) put(s.f, x + k, s.y + 1.3, z, 1.2, 0.4, 12, '#6d4c41', { mat: M.Wood });
		}, 0.02);
		put(s.f, s.x, s.y + 1.8, s.z + s.side * (s.sz / 2 - 2), s.sx - 4, 3.6, 2.4, '#b0bec5', { mat: M.Metal });
	},
	training_grounds: (s) => {
		put(s.f, s.x, s.y + 0.3, s.z, s.sx - 3, 0.4, s.sz - 3, '#b03a2e', { mat: M.Fabric });
		row(s, 4, (x, z) => {
			rod(s.f, x, s.y + 2.4, z, 0.9, 4, '#8d6e63', 'y', { mat: M.Fabric });
			ball(s.f, x, s.y + 5, z, 0.8, '#d7b98c', { mat: M.Fabric });
		});
	},
	cargo: (s) => crates(s, 5 + s.lvl * 4, '#a1754a', '#4a6a8a'),
	vault: (s) => {
		put(s.f, s.x, s.y + 3, s.z, 6, 6, 6, '#8a939e', { mat: M.Metal });
		rod(s.f, s.x, s.y + 3, s.z - s.side * 3.1, 1.6, 0.5, '#ffd740', 'z', { mat: M.Metal });
	},
	reactor: (s) => core(s, '#ff9100', '#4a5058'),
	fission: (s) => core(s, '#76ff03', '#3a4a3a'),
	shield: (s) => core(s, '#40c4ff', '#37474f'),
	engine: (s) => engine(s, '#5d646d', '#ff6d00'),
	ion_engine: (s) => engine(s, '#37474f', '#18ffff'),
	refinery: (s) => {
		row(s, 3, (x, z, i) => {
			rod(s.f, x, s.y + 4, z, 2.6, 8, i === 1 ? '#c8963c' : '#7a828c', 'y', { mat: M.Metal });
			const g = put(s.f, x, s.y + 2.4, z - s.side * 2.7, 1.6, 1.2, 0.3, '#ff7a2a', { mat: M.Neon, ghost: true });
			if (i === 1) lamp(g, '#ff7a2a', 22, 1.3);
		}, 0.2);
	},
	workshop: (s) => {
		row(s, 3, (x, z, i) => {
			put(s.f, x, s.y + 1.5, z, 5.4, 3, 3, '#6d4c41', { mat: M.WoodPlanks });
			put(s.f, x, s.y + 3.4, z, 2, 0.8, 1, ['#d32f2f', '#ffab00', '#40d0e8'][i], { mat: M.Metal });
		});
		put(s.f, s.x, s.y + 6, s.z + s.side * (s.sz / 2 - 0.9), s.sx - 4, 3, 0.3, '#455a64', { mat: M.Metal });
	},
	forge: (s) => {
		put(s.f, s.x, s.y + 3, s.z + s.side * s.sz * 0.25, 9, 6, 6, '#4e342e', { mat: M.Brick });
		const g = put(s.f, s.x, s.y + 2.4, s.z + s.side * s.sz * 0.25 - s.side * 3.1, 4, 3, 0.3, '#ff3d00', { mat: M.Neon, ghost: true });
		lamp(g, '#ff5a1a', 28, 2);
		put(s.f, s.x, s.y + 1.4, s.z - s.side * 3, 3, 1.2, 1.4, '#37474f', { mat: M.Metal });
	},
	science_lab: (s) => {
		row(s, 3, (x, z) => desk(s, x, z, '#b388ff'));
		const g = ball(s.f, s.x, s.y + 4.4, s.z - s.side * 2, 1.6, '#b388ff', { mat: M.Neon, see: 0.3, ghost: true });
		lamp(g, '#b388ff', 22, 1.3);
		rod(s.f, s.x, s.y + 1.2, s.z - s.side * 2, 2, 2.4, '#2f353d', 'y', { mat: M.Metal });
	},
	arcane_sanctum: (s) => {
		for (let i = 0; i < 6; i++) {
			const a = (i / 6) * math.pi * 2;
			put(s.f, s.x + math.cos(a) * 6, s.y + 2.6, s.z + math.sin(a) * 6, 1, 5, 1, '#7c4dff', { mat: M.Neon, see: 0.2, turn: CFrame.Angles(0.2, a, 0.15) });
		}
		const g = put(s.f, s.x, s.y + 4.6, s.z, 2.2, 5, 2.2, '#e040fb', { mat: M.Neon, turn: CFrame.Angles(0, 0.8, 0), ghost: true });
		lamp(g, '#e040fb', 30, 1.6);
	},
	ammo_depot: (s) => row(s, 3, (x, z) => {
		for (let k = 0; k < 3; k++) rod(s.f, x, s.y + 1 + k * 1.7, z, 0.8, 5, '#c8963c', 'z', { mat: M.Metal });
	}, 0.1),
	repair_bay: (s) => {
		row(s, 2, (x, z) => desk(s, x, z, '#ffab40'));
		rod(s.f, s.x, s.y + 7.6, s.z, 0.4, s.sx - 3, '#ffab00', 'x', { mat: M.Metal });
		rod(s.f, s.x, s.y + 6, s.z, 0.15, 3, '#22262d', 'y');
	},
	garage: (s) => {
		for (let i = 0; i < math.min(3, 1 + s.lvl); i++) vehicle(s.f, s.x + (i - 1) * 11 + 4, s.y, s.z + (i % 2 === 0 ? 5 : -6), '#c0772a', false);
	},
	tank_bay: (s) => {
		for (let i = 0; i < math.min(3, 1 + s.lvl); i++) vehicle(s.f, s.x + (i - 1) * 11 + 4, s.y, s.z + (i % 2 === 0 ? 5 : -6), '#5a6a3a', true);
	},
	mech_bay: (s) => {
		for (const k of [-1.8, 1.8]) put(s.f, s.x, s.y + 2.4, s.z + k, 2, 4.8, 1.6, '#546e7a', { mat: M.Metal });
		put(s.f, s.x, s.y + 6.6, s.z, 4, 4, 6, '#78909c', { mat: M.Metal });
		put(s.f, s.x + 2.1, s.y + 7.2, s.z, 0.3, 1, 3, '#ff1744', { mat: M.Neon, ghost: true });
		for (const k of [-4, 4]) rod(s.f, s.x + 2, s.y + 6.4, s.z + k, 0.8, 6, '#37474f', 'x', { mat: M.Metal });
	},
	fuel_drill: (s) => {
		rod(s.f, s.x, s.y + 4, s.z, 1.4, 8, '#8a939e', 'y', { mat: M.Metal });
		for (let i = 0; i < 4; i++) put(s.f, s.x + (i % 2 === 0 ? 3.4 : -3.4), s.y + 4.4, s.z + (i < 2 ? 3.4 : -3.4), 0.7, 8.8, 0.7, '#ffab00', { mat: M.Metal });
		rod(s.f, s.x, s.y + 0.5, s.z, 3, 0.6, '#15181c');
	},
	fuel_refinery: (s) => row(s, 2, (x, z) => {
		rod(s.f, x, s.y + 3.6, z, 3.6, 7.2, '#a0522d', 'y', { mat: M.CorrodedMetal });
		rod(s.f, x, s.y + 7.4, z, 0.7, 2, '#ffd740', 'y', { mat: M.Metal });
	}, 0.1),
};
for (const k of ['drill_mk2', 'drill_mk3']) FURNISH[k] = FURNISH.fuel_drill;

/** Things that stand on the roof (guns are drawn elsewhere). */
const ROOFTOP: Record<string, (s: Spot) => void> = {
	armor: (s) => put(s.f, s.x, s.y + 2.4, s.z, 6.6, 4.8, 6.6, '#6b727b', { mat: M.DiamondPlate }),
	heavy_armor: (s) => put(s.f, s.x, s.y + 3.2, s.z, s.sx - 0.6, 6.4, s.sz - 0.6, '#4a5058', { mat: M.DiamondPlate }),
	radar: (s) => {
		rod(s.f, s.x, s.y + 6, s.z, 0.6, 12, '#7a828c', 'y', { mat: M.Metal });
		const d = ball(s.f, s.x, s.y + 13, s.z, 3, '#cfd8dc', { mat: M.Metal });
		d.Name = 'Dish';
	},
	tesla: (s) => {
		rod(s.f, s.x, s.y + 4, s.z, 1, 8, '#8d6e63', 'y', { mat: M.Metal });
		for (let i = 0; i < 4; i++) rod(s.f, s.x, s.y + 2 + i * 1.6, s.z, 1.6, 0.4, '#e28c40', 'y', { mat: M.Metal });
		const g = ball(s.f, s.x, s.y + 9.2, s.z, 1.5, '#80d8ff', { mat: M.Neon });
		lamp(g, '#80d8ff', 18, 1.4);
	},
	shield: (s) => core(s, '#40c4ff', '#37474f'),
	drone_bay: (s) => {
		rod(s.f, s.x, s.y + 0.6, s.z, s.sz * 0.42, 1.2, '#37474f', 'y', { mat: M.Metal });
		rod(s.f, s.x, s.y + 1.3, s.z, s.sz * 0.3, 0.2, '#69f0ae', 'y', { mat: M.Neon, ghost: true });
	},
	jet_hangar: (s) => {
		put(s.f, s.x, s.y + 0.4, s.z, s.sx - 1, 0.8, s.sz - 1, '#37474f', { mat: M.DiamondPlate });
		for (const k of [-s.sz / 2 + 1, s.sz / 2 - 1]) put(s.f, s.x, s.y + 0.9, s.z + k, s.sx - 2, 0.2, 0.5, '#40d0e8', { mat: M.Neon, ghost: true });
	},
};

/** Sandbags round a soldiers' nest. */
function nest(s: Spot, color: string): void {
	for (const [dx, dz, w, d] of [[0, 1, 1, 0], [0, -1, 1, 0], [1, 0, 0, 1], [-1, 0, 0, 1]] as [number, number, number, number][]) {
		put(s.f, s.x + dx * (s.sx / 2 - 1), s.y + 1.4, s.z + dz * (s.sz / 2 - 1), w * (s.sx - 2) + 1.6, 2.8, d * (s.sz - 8) + 1.6, '#a08a62', { mat: M.Sand });
	}
	const p = put(s.f, s.x, s.y + 5.5, s.z, 0.3, 7, 0.3, '#4a5058', { mat: M.Metal });
	put(s.f, p.Position.X + 1.4, s.y + 8, s.z, 2.6, 1.6, 0.15, color, { mat: M.Fabric, ghost: true });
}

function raise(m: { id: number; key: string; cx: number; cy: number; deck: number; lvl: number; built: boolean; weapon?: unknown }): Folder {
	const d = MODULES[m.key];
	const f = new Instance('Folder');
	f.Name = `${m.key}_${m.id}`;
	const [x, z] = moduleXZ(m.key, m.cx, m.cy);
	const s: Spot = { f, x, y: floorY(m.deck), z, sx: d.h * CELL, sz: d.w * CELL, lvl: m.lvl, side: z >= 0 ? 1 : -1 };
	const color = CAT_COLOR[d.cat] ?? '#90a4ae';
	if (!m.built) {
		// Scaffolding until the builders are done.
		for (const a of [-1, 1]) for (const b of [-1, 1]) put(f, x + a * (s.sx / 2 - 0.6), s.y + 3.5, z + b * (s.sz / 2 - 0.6), 0.5, 7, 0.5, '#ffab00', { mat: M.Metal, ghost: true });
		for (const b of [-1, 1]) put(f, x, s.y + 6.8, z + b * (s.sz / 2 - 0.6), s.sx, 0.4, 0.5, '#ffab00', { mat: M.Metal, ghost: true });
		const p = put(f, x, s.y + 4.2, z - s.side * (s.sz / 2 - 0.4), math.min(s.sx - 1, 12), 2, 0.3, '#15181c', { ghost: true });
		sign(p, `BUILDING: ${d.name.upper()}`, '#ffab00', s.side > 0 ? Enum.NormalId.Front : Enum.NormalId.Back);
		return f;
	}
	if (m.deck === 0) {
		if (d.nest) nest(s, { rifle: '#9ccc65', grenade: '#ffab40', rocket: '#ff5252', flame: '#ff6d00' }[d.nest] ?? '#9ccc65');
		else ROOFTOP[m.key]?.(s);
		return f;
	}
	put(f, x, s.y + 0.1, z, s.sx - 0.6, 0.2, s.sz - 0.6, '#30363e', { mat: M.Metal, shadow: false });
	put(f, x, s.y + 4.4, z + s.side * (s.sz / 2 - 0.4), s.sx - 0.6, 8.6, 0.6, '#3c434c', { mat: M.Metal });
	for (const a of [-1, 1]) put(f, x + a * (s.sx / 2 - 0.4), s.y + 2, z + s.side * s.sz * 0.12, 0.5, 4, s.sz * 0.7, '#3c434c', { mat: M.Metal });
	for (const a of [-1, 1]) put(f, x + a * (s.sx / 2 - 0.4), s.y + 4.4, z - s.side * (s.sz / 2 - 0.5), 0.9, 8.6, 0.9, '#565d66', { mat: M.Metal });
	const top = put(f, x, s.y + 8.2, z - s.side * (s.sz / 2 - 0.5), s.sx - 1, 1.5, 0.5, '#15181c', { ghost: true });
	sign(top, `${d.name.upper()}  L${m.lvl}`, color, s.side > 0 ? Enum.NormalId.Front : Enum.NormalId.Back);
	put(f, x, s.y + 7.2, z - s.side * (s.sz / 2 - 0.5), s.sx - 1, 0.25, 0.6, m.lvl >= 3 ? '#ffd740' : color, { mat: M.Neon, ghost: true });
	(FURNISH[m.key] ?? ((q: Spot) => row(q, 2, (px, pz) => desk(q, px, pz, color))))(s);
	return f;
}

/** Free floor on each open deck, taped out in bays: somewhere to put the next thing. */
const bays = new Map<string, Folder>();
const BAY = 4;
function markBays(t: Tank): void {
	for (let deck = 1; deck <= DECKS; deck++) {
		const open = t.deckOpen(deck);
		for (let i = 0; i < 9; i++) {
			for (const side of [-1, 1]) {
				const r0 = 1 + i * BAY, c0 = side > 0 ? 11 : 1, c1 = c0 + 5;
				let free = true;
				for (const m of t.modules) {
					const d = MODULES[m.key];
					if (d && m.deck === deck && m.cx <= c1 && m.cx + d.w > c0 && m.cy < r0 + BAY && m.cy + d.h > r0) free = false;
				}
				const x = (ROWS / 2 - r0 - BAY / 2) * CELL, z = side * 5.2 * CELL;
				for (const l of LIFTS) if (math.abs(l.x - x) < 22 && math.sign(l.z) === side) free = false;
				const key = `${deck}|${i}|${side}`, sig = `${key}|${open}`, was = bays.get(key);
				if (was && was.Name === sig && free) continue;
				was?.Destroy();
				bays.delete(key);
				if (!free) continue;
				const f = new Instance('Folder');
				f.Name = sig;
				const y = floorY(deck), sx = BAY * CELL - 3, sz = 6 * CELL - 4, col = open ? '#ffab40' : '#4a525c';
				for (const s of [-1, 1]) {
					put(f, x + (s * sx) / 2, y + 0.06, z, 0.4, 0.1, sz, col, { ghost: true });
					put(f, x, y + 0.06, z + (s * sz) / 2, sx, 0.1, 0.4, col, { ghost: true });
				}
				// Odds and ends against the hull, never the same twice.
				const k = (deck * 7 + i * 3 + (side > 0 ? 1 : 0)) % 5, wz = z + side * (sz / 2 - 2.4);
				if (k === 0) for (let q = 0; q < 3; q++) rod(f, x - 6 + q * 3.4, y + 1.9, wz, 1.4, 3.8, q === 1 ? '#a0522d' : '#4a6a8a', 'y', { mat: M.Metal });
				else if (k === 1) for (let q = 0; q < 4; q++) put(f, x - 7 + q * 3.2, y + 1.5 + (q === 2 ? 3 : 0), wz, 3, 3, 3, q % 2 === 0 ? '#a1754a' : '#8d6e4a', { mat: M.WoodPlanks });
				else if (k === 2) for (let q = 0; q < 6; q++) put(f, x - 9 + q * 3.2, y + 3.4, wz + side, 3, 6.8, 1.6, q % 3 === 0 ? '#5a6a7a' : '#4a5866', { mat: M.Metal });
				else if (k === 3) {
					put(f, x, y + 1.4, wz, 14, 0.5, 3, '#8d5a2b', { mat: M.Wood });
					for (const q of [-6, 6]) put(f, x + q, y + 0.7, wz, 0.5, 1.4, 2.6, '#2a2e35', { mat: M.Metal });
				} else rod(f, x, y + 2.2, wz, 2.2, 12, '#7a828c', 'x', { mat: M.CorrodedMetal });
				if (i % 2 === 0) {
					const p = put(f, x, y + 7.4, z - (side * sz) / 2, 12, 1.4, 0.3, '#15181c', { ghost: true });
					sign(p, open ? 'EMPTY BAY' : 'SEALED DECK', open ? '#ffab40' : '#7f939b', side > 0 ? Enum.NormalId.Front : Enum.NormalId.Back);
				}
				f.Parent = rooms;
				bays.set(key, f);
			}
		}
	}
}

/** Brings the rooms up to date with what's aboard. */
export function syncRooms(t: Tank): void {
	markBays(t);
	const seen = new Set<number>();
	for (const m of t.modules) {
		seen.add(m.id);
		if (!MODULES[m.key]) continue;
		const sig = `${m.key}|${m.cx}|${m.cy}|${m.deck}|${m.lvl}|${m.built}`;
		const was = built.get(m.id);
		if (was && was.sig === sig) continue;
		was?.f.Destroy();
		const f = raise(m);
		f.Parent = rooms;
		built.set(m.id, { f, sig });
	}
	for (const [id, b] of built) {
		if (seen.has(id)) continue;
		b.f.Destroy();
		built.delete(id);
	}
}
