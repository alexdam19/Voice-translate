import { Workspace } from '@rbxts/services';
import { ENEMIES, type Arch } from '../shared/sim/game/enemyDefs';
import { COLOSSI, type ColossusKind } from '../shared/sim/game/systems/colossus';
import { hex, put, shade } from '../shared/play/make';
import { KINDS } from '../shared/play/kinds';
import { HULL_L, HULL_W, KEEL, ROOF_Y, S } from '../shared/play/layout';
import { FLAG, type Body } from '../shared/play/wire';
import { ship, turn, view } from './pose';

/**
 * Everything alive out there: low-poly beasts, gangs, war machines and colossi, put together from parts by body plan
 * and walked, flapped or driven along. Models are built once a kind and reused.
 */

const M = Enum.Material;
export const alive = new Instance('Folder');
alive.Name = 'Alive';
alive.Parent = Workspace;

type Move = 'fix' | 'legA' | 'legB' | 'wingL' | 'wingR' | 'jaw' | 'tail' | 'spin' | 'seg';
interface Bit {
	p: BasePart;
	at: CFrame;
	move: Move;
	/** Turning point for things that swing. */
	pivot: Vector3;
	color: Color3;
	k: number;
}
interface Rig {
	key: string;
	bits: Bit[];
	/** Steps a second for the gait. */
	pace: number;
	bar?: { gui: BillboardGui; fill: Frame };
}

/** Making a model: sizes in body lengths (1 = the creature's size), X forward, Y up, feet at 0. */
class Kit {
	readonly bits: Bit[] = [];
	constructor(private readonly u: number, private readonly f: Instance, readonly base: Color3) {}
	add(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string | Color3, o: { mat?: Enum.Material; move?: Move; pivot?: Vector3; turn?: CFrame; ball?: boolean; rod?: boolean; k?: number; see?: number } = {}): void {
		const u = this.u;
		const p = put(this.f, 0, -200, 30000, sx * u, sy * u, sz * u, color, { ghost: true, mat: o.mat, see: o.see, shape: o.ball ? Enum.PartType.Ball : o.rod ? Enum.PartType.Cylinder : undefined });
		p.CastShadow = sx * sy * sz * u * u * u > 60;
		const at = new CFrame(x * u, y * u, z * u);
		const v = o.pivot ?? new Vector3(x, y + sy / 2, z);
		this.bits.push({ p, at: o.turn ? at.mul(o.turn) : at, move: o.move ?? 'fix', pivot: v.mul(u), color: p.Color, k: o.k ?? 0 });
	}
	eyes(x: number, y: number, z: number, r: number, c = '#ff1744'): void {
		for (const s of [-1, 1]) this.add(x, y, z * s, r, r, r, c, { mat: M.Neon });
	}
	legs(n: number, len: number, reach: number, w: number, thick: number, c: Color3): void {
		for (let i = 0; i < n; i++) {
			for (const s of [-1, 1]) {
				const x = n === 1 ? 0 : (0.5 - i / (n - 1)) * reach;
				this.add(x, len / 2, s * w, thick, len, thick, c, { move: (i + (s > 0 ? 1 : 0)) % 2 === 0 ? 'legA' : 'legB', pivot: new Vector3(x, len, s * w) });
			}
		}
	}
}

const PLANS: Record<Arch, (k: Kit, lite: boolean) => void> = {
	swarm: (k, lite) => {
		const c = k.base, d = shade(c, -0.35);
		k.add(0, 0.26, 0, 0.8, 0.34, 0.4, c, { mat: M.Slate });
		k.add(0.46, 0.3, 0, 0.32, 0.28, 0.3, d, { mat: M.Slate });
		if (!lite) k.eyes(0.62, 0.36, 0.09, 0.07);
		k.legs(2, 0.22, 0.6, 0.2, 0.1, d);
		if (!lite) k.add(-0.62, 0.28, 0, 0.5, 0.06, 0.06, d, { move: 'tail', pivot: new Vector3(-0.38, 0.28, 0) });
	},
	canine: (k, lite) => {
		const c = k.base, d = shade(c, -0.3);
		k.add(0, 0.52, 0, 0.8, 0.28, 0.26, c, { mat: M.Slate });
		k.add(0.3, 0.58, 0, 0.32, 0.36, 0.32, d, { mat: M.Slate });
		k.add(0.58, 0.68, 0, 0.26, 0.22, 0.2, c, { mat: M.Slate });
		k.add(0.74, 0.58, 0, 0.26, 0.08, 0.14, d, { move: 'jaw', pivot: new Vector3(0.6, 0.62, 0) });
		k.legs(2, 0.42, 0.66, 0.12, 0.09, d);
		if (lite) return;
		k.eyes(0.7, 0.74, 0.07, 0.05);
		for (let i = 0; i < 3; i++) k.add(0.2 - i * 0.2, 0.74, 0, 0.06, 0.18, 0.06, '#e8e0d0', { turn: CFrame.Angles(0, 0, 0.4) });
		k.add(-0.58, 0.56, 0, 0.44, 0.06, 0.06, d, { move: 'tail', pivot: new Vector3(-0.38, 0.56, 0) });
	},
	beast: (k, lite) => {
		const c = k.base, d = shade(c, -0.32);
		k.add(-0.05, 0.56, 0, 0.8, 0.44, 0.46, c, { mat: M.Slate });
		k.add(0.28, 0.66, 0, 0.42, 0.5, 0.54, d, { mat: M.Slate });
		k.add(0.62, 0.6, 0, 0.34, 0.3, 0.32, c, { mat: M.Slate });
		k.add(0.7, 0.44, 0, 0.34, 0.1, 0.28, d, { move: 'jaw', pivot: new Vector3(0.5, 0.5, 0) });
		k.legs(2, 0.42, 0.7, 0.22, 0.15, d);
		if (lite) return;
		k.eyes(0.78, 0.68, 0.11, 0.06);
		for (const s of [-1, 1]) k.add(0.78, 0.74, s * 0.15, 0.3, 0.07, 0.07, '#e8e0d0', { turn: CFrame.Angles(0, -s * 0.4, 0.5) });
		for (let i = 0; i < 4; i++) k.add(0.25 - i * 0.2, 0.92 - i * 0.04, 0, 0.1, 0.24, 0.1, '#cbbfa8', { turn: CFrame.Angles(0, 0, 0.5) });
	},
	humanoid: (k, lite) => {
		const c = k.base, d = shade(c, -0.4);
		k.add(0, 0.62, 0, 0.18, 0.34, 0.3, c, { mat: M.Fabric });
		k.add(0, 0.88, 0, 0.17, 0.18, 0.17, '#b08868');
		k.legs(1, 0.44, 0, 0.08, 0.13, d);
		k.add(0.2, 0.66, 0.14, 0.44, 0.06, 0.06, '#22262d', { mat: M.Metal });
		if (lite) return;
		k.add(0.03, 0.96, 0, 0.2, 0.08, 0.2, d, { mat: M.Metal });
		k.add(0.09, 0.89, 0, 0.04, 0.05, 0.15, '#ff5252', { mat: M.Neon });
		for (const s of [-1, 1]) k.add(0.08, 0.66, s * 0.19, 0.26, 0.09, 0.09, c, { mat: M.Fabric });
		k.add(-0.13, 0.64, 0, 0.12, 0.28, 0.24, '#5a4a3a', { mat: M.Fabric });
	},
	vehicle: (k, lite) => {
		const c = k.base, d = shade(c, -0.45);
		k.add(0, 0.24, 0, 0.96, 0.18, 0.46, c, { mat: M.CorrodedMetal });
		k.add(-0.1, 0.42, 0, 0.4, 0.2, 0.36, d, { mat: M.Metal });
		k.add(0.5, 0.2, 0, 0.12, 0.2, 0.52, '#8a939e', { mat: M.DiamondPlate, turn: CFrame.Angles(0, 0, 0.5) });
		for (const x of [-0.32, 0.32]) for (const s of [-1, 1]) k.add(x, 0.14, s * 0.27, 0.1, 0.28, 0.28, '#16181c', { rod: true, turn: CFrame.Angles(0, math.pi / 2, 0), move: 'spin' });
		if (lite) return;
		k.add(-0.05, 0.6, 0, 0.14, 0.14, 0.14, '#22262d', { mat: M.Metal });
		k.add(0.2, 0.62, 0, 0.46, 0.06, 0.06, '#22262d', { mat: M.Metal });
		k.eyes(0.52, 0.3, 0.16, 0.06, '#ffe082');
		for (const s of [-1, 1]) k.add(-0.46, 0.44, s * 0.16, 0.06, 0.36, 0.06, '#3a3f46', { mat: M.Metal });
	},
	worm: (k, lite) => {
		const c = k.base;
		const n = lite ? 4 : 7;
		for (let i = 0; i < n; i++) {
			const r = 0.26 - math.abs(i / n - 0.3) * 0.22;
			k.add(0.42 - (i / n) * 1.1, r * 0.9, 0, r * 1.8, r * 1.8, r * 1.8, i % 2 === 0 ? c : shade(c, -0.25), { ball: true, move: 'seg', k: i, mat: M.Slate });
		}
		k.add(0.58, 0.24, 0, 0.12, 0.3, 0.3, '#5a1020', { rod: true, move: 'seg', k: 0 });
		if (!lite) for (let i = 0; i < 4; i++) k.add(0.66, 0.24 + math.sin(i * 1.57) * 0.13, math.cos(i * 1.57) * 0.13, 0.16, 0.05, 0.05, '#e8e0d0', { move: 'seg', k: 0 });
	},
	flyer: (k, lite) => {
		const c = k.base, d = shade(c, -0.4);
		k.add(0, 0, 0, 0.6, 0.24, 0.3, c, { mat: M.Metal });
		k.add(0.26, -0.04, 0, 0.16, 0.14, 0.14, '#ff1744', { mat: M.Neon });
		k.add(0, 0.06, -0.42, 0.34, 0.05, 0.6, d, { move: 'wingL', pivot: new Vector3(0, 0.06, -0.12) });
		k.add(0, 0.06, 0.42, 0.34, 0.05, 0.6, d, { move: 'wingR', pivot: new Vector3(0, 0.06, 0.12) });
		if (!lite) k.add(0.24, -0.16, 0, 0.42, 0.06, 0.06, '#22262d', { mat: M.Metal });
	},
	dragon: (k, lite) => {
		const c = k.base, d = shade(c, -0.35);
		k.add(0, 0, 0, 0.5, 0.18, 0.2, c, { mat: M.Slate });
		k.add(0.32, 0.08, 0, 0.26, 0.1, 0.1, c, { mat: M.Slate, turn: CFrame.Angles(0, 0, 0.5) });
		k.add(0.5, 0.15, 0, 0.2, 0.12, 0.12, d, { mat: M.Slate });
		k.add(0.55, 0.09, 0, 0.18, 0.04, 0.1, d, { move: 'jaw', pivot: new Vector3(0.45, 0.11, 0) });
		k.add(0, 0.06, -0.45, 0.42, 0.03, 0.78, d, { move: 'wingL', pivot: new Vector3(0, 0.06, -0.08) });
		k.add(0, 0.06, 0.45, 0.42, 0.03, 0.78, d, { move: 'wingR', pivot: new Vector3(0, 0.06, 0.08) });
		k.add(-0.46, 0, 0, 0.5, 0.07, 0.07, c, { move: 'tail', pivot: new Vector3(-0.22, 0, 0), mat: M.Slate });
		if (!lite) k.eyes(0.58, 0.19, 0.05, 0.03, '#ffd740');
	},
	golem: (k, lite) => {
		const c = k.base, d = shade(c, -0.25);
		k.add(0, 0.62, 0, 0.36, 0.4, 0.56, c, { mat: M.Rock });
		k.add(0.08, 0.9, 0, 0.24, 0.2, 0.24, d, { mat: M.Rock });
		k.add(0.2, 0.62, 0, 0.06, 0.14, 0.14, '#ff9100', { mat: M.Neon });
		k.legs(1, 0.42, 0, 0.16, 0.2, d);
		for (const s of [-1, 1]) k.add(0.08, 0.5, s * 0.38, 0.2, 0.56, 0.18, d, { mat: M.Rock, move: s > 0 ? 'legA' : 'legB', pivot: new Vector3(0.05, 0.78, s * 0.36) });
		if (lite) return;
		k.eyes(0.2, 0.92, 0.06, 0.05, '#ffab40');
		for (const s of [-1, 1]) k.add(-0.06, 0.88, s * 0.26, 0.24, 0.2, 0.2, c, { mat: M.Rock, turn: CFrame.Angles(s * 0.4, 0, 0.3) });
	},
	bot: (k, lite) => {
		const c = k.base, d = shade(c, -0.45);
		k.add(0, 0.62, 0, 0.32, 0.32, 0.42, c, { mat: M.Metal });
		k.add(0.06, 0.86, 0, 0.22, 0.14, 0.22, d, { mat: M.Metal });
		k.add(0.17, 0.87, 0, 0.03, 0.05, 0.18, '#40d0e8', { mat: M.Neon });
		k.legs(1, 0.46, 0, 0.14, 0.12, d);
		for (const s of [-1, 1]) k.add(0.18, 0.6, s * 0.28, 0.42, 0.1, 0.1, d, { mat: M.Metal });
		if (!lite) k.add(-0.2, 0.7, 0, 0.12, 0.3, 0.3, d, { mat: M.CorrodedMetal });
	},
	fish: (k, lite) => {
		const c = k.base;
		k.add(0, 0.24, 0, 0.7, 0.34, 0.24, c, { ball: false, mat: M.Glacier });
		k.add(0.42, 0.2, 0, 0.24, 0.1, 0.2, shade(c, -0.4), { move: 'jaw', pivot: new Vector3(0.3, 0.24, 0) });
		k.add(-0.46, 0.26, 0, 0.26, 0.4, 0.05, shade(c, -0.3), { move: 'tail', pivot: new Vector3(-0.32, 0.26, 0) });
		if (!lite) k.eyes(0.34, 0.34, 0.12, 0.07, '#eeff41');
	},
	entity: (k, lite) => {
		const c = k.base;
		k.add(0, 0.1, 0, 0.5, 0.5, 0.5, c, { ball: true, mat: M.Neon, see: 0.25 });
		k.add(0, 0.1, 0, 0.8, 0.8, 0.8, c, { ball: true, mat: M.ForceField, see: 0.2 });
		if (!lite) for (let i = 0; i < 4; i++) k.add(math.cos(i * 1.57) * 0.5, 0.1, math.sin(i * 1.57) * 0.5, 0.1, 0.34, 0.1, shade(c, 0.4), { mat: M.Neon, move: 'spin' });
	},
	insect: (k, lite) => {
		const c = k.base, d = shade(c, -0.35);
		k.add(-0.22, 0.34, 0, 0.5, 0.3, 0.4, c, { mat: M.Slate });
		k.add(0.2, 0.32, 0, 0.36, 0.22, 0.3, d, { mat: M.Slate });
		k.legs(3, 0.32, 0.6, 0.34, 0.06, d);
		for (const s of [-1, 1]) k.add(0.5, 0.26, s * 0.2, 0.34, 0.12, 0.14, c, { mat: M.Slate, turn: CFrame.Angles(0, s * 0.35, 0) });
		if (lite) return;
		k.add(-0.5, 0.62, 0, 0.12, 0.5, 0.12, d, { turn: CFrame.Angles(0, 0, 0.3) });
		k.add(-0.34, 0.92, 0, 0.36, 0.1, 0.1, '#c6ff00', { mat: M.Neon, turn: CFrame.Angles(0, 0, -0.5) });
		k.eyes(0.38, 0.38, 0.08, 0.05);
	},
};

function tankPlan(k: Kit, foe: boolean): void {
	const c = k.base, d = shade(c, -0.4);
	k.add(0, 0.17, 0, 0.96, 0.2, 0.4, c, { mat: M.CorrodedMetal });
	k.add(-0.05, 0.31, 0, 0.66, 0.12, 0.34, d, { mat: M.Metal });
	k.add(0.5, 0.15, 0, 0.12, 0.22, 0.44, '#8a939e', { mat: M.DiamondPlate, turn: CFrame.Angles(0, 0, 0.45) });
	for (const s of [-1, 1]) k.add(0, 0.08, s * 0.24, 0.98, 0.16, 0.1, '#16181c', { mat: M.CorrodedMetal });
	k.add(0.12, 0.42, 0, 0.22, 0.12, 0.2, c, { mat: M.Metal });
	k.add(0.34, 0.43, 0, 0.34, 0.04, 0.04, '#22262d', { mat: M.Metal });
	k.add(-0.22, 0.46, 0, 0.14, 0.2, 0.18, d, { mat: M.Metal });
	k.add(-0.14, 0.5, 0, 0.02, 0.05, 0.16, foe ? '#ff1744' : '#40d0e8', { mat: M.Neon });
	k.add(-0.34, 0.5, 0.1, 0.05, 0.3, 0.05, '#3a3f46', { mat: M.Metal });
}

function colossusPlan(k: Kit, kind: ColossusKind): void {
	const d = COLOSSI[kind], L = d.L * S, W = d.W * S, c = k.base, dk = shade(c, -0.4);
	if (kind === 'leviathan') {
		for (let i = 0; i < 12; i++) k.add((0.5 - i / 11) * L, W * 0.4, 0, W * (1 - math.abs(i / 11 - 0.35) * 0.8), W * (1 - math.abs(i / 11 - 0.35) * 0.8), W, i % 2 === 0 ? c : dk, { ball: true, mat: M.Slate, move: 'seg', k: i });
		return;
	}
	const h = W * 0.5;
	k.add(0, h, 0, L * 0.8, h * 0.8, W * 0.62, c, { mat: kind === 'behemoth' ? M.CorrodedMetal : M.Slate });
	k.add(-L * 0.1, h * 1.6, 0, L * 0.45, h * 0.5, W * 0.45, dk, { mat: kind === 'behemoth' ? M.Metal : M.Slate });
	k.add(L * 0.42, h * 0.95, 0, L * 0.2, h * 0.6, W * 0.4, dk, { mat: M.Metal });
	k.add(L * 0.5, h * 1.1, 0, L * 0.05, h * 0.1, W * 0.3, '#ff1744', { mat: M.Neon });
	if (kind === 'behemoth') {
		for (const s of [-1, 1]) k.add(0, h * 0.35, s * W * 0.38, L * 0.96, h * 0.7, W * 0.2, '#16181c', { mat: M.CorrodedMetal });
		k.add(L * 0.14, h * 2, 0, L * 0.18, h * 0.35, W * 0.3, c, { mat: M.Metal });
		for (const s of [-1, 1]) k.add(L * 0.34, h * 2, s * W * 0.07, L * 0.3, h * 0.12, W * 0.05, '#22262d', { mat: M.Metal });
	} else for (const x of [-0.32, 0, 0.32]) for (const s of [-1, 1]) k.add(x * L, h * 0.5, s * W * 0.42, W * 0.12, h * 1.1, W * 0.12, dk, { mat: M.Slate, move: (x > 0 ? 1 : 0) + (s > 0 ? 1 : 0) === 1 ? 'legA' : 'legB', pivot: new Vector3(x * L, h * 1.1, s * W * 0.42) });
}

/** Body plans for the kinds the zone rosters don't describe. */
const PLAN: Record<string, Arch> = {
	swarmer: 'swarm', rat: 'swarm', leaper: 'canine', cy_hound: 'canine', bat: 'flyer', drone: 'flyer', gunship: 'flyer', spitter: 'insect', boss_queen: 'insect', stalker: 'beast', titan_beast: 'beast',
	raider: 'humanoid', bomber: 'humanoid', rocketeer: 'humanoid', necromancer: 'humanoid', skeleton: 'humanoid', skel_archer: 'humanoid', boss_lich: 'humanoid', brute: 'golem', bone_golem: 'golem', guardian: 'golem',
	boss_abomination: 'golem', z_brute: 'golem', z_bloater: 'golem', z_walker: 'humanoid', z_runner: 'humanoid', phantom: 'entity', wraith: 'entity', mil_bot: 'bot', cy_trooper: 'bot', cy_sniper: 'bot', cy_enforcer: 'bot',
	mech: 'bot', titan_walker: 'bot', boss_goliath: 'bot', boss_overmind: 'bot', mil_artillery: 'vehicle', buggy: 'vehicle', boss_warlord: 'vehicle', titan_worm: 'worm', boss_devourer: 'worm',
};

/** How big something is drawn (studs across): the small ones larger than life, or they'd be specks from up here. */
const bulk = (r: number): number => r * 2 * S * (1 + 2.2 / (1 + r));

const PACE: Partial<Record<Arch, number>> = { swarm: 16, canine: 12, insect: 14, humanoid: 8, bot: 7, golem: 3.4, beast: 8, flyer: 13, dragon: 5 };

function build(key: string, kind: string, r: number, lite: boolean): Rig {
	const f = new Instance('Folder');
	f.Name = kind;
	f.Parent = alive;
	let pace = 8;
	let kit: Kit;
	const d = ENEMIES[kind];
	if (d) {
		const arch: Arch = d.arch ?? PLAN[kind] ?? (d.flying ? 'flyer' : r > 2.4 ? 'golem' : 'beast');
		kit = new Kit(math.max(4, bulk(r) * (arch === 'swarm' || arch === 'canine' ? 1.25 : 1.1)), f, hex(d.color));
		PLANS[arch](kit, lite);
		// The biggest walk slower.
		pace = (PACE[arch] ?? 8) / math.max(1, math.sqrt(r));
	} else {
		const i = kind.find(':')[0], cls = i !== undefined ? kind.sub(1, i - 1) : kind, sub = i !== undefined ? kind.sub(i + 1) : '';
		if (cls === 'tank') {
			kit = new Kit(r * 2 * S, f, hex(sub === 'outrider' || sub === 'rival' ? '#5a6a7a' : '#7a4a32'));
			tankPlan(kit, sub !== 'outrider' && sub !== 'rival');
		} else if (cls === 'colossus') {
			kit = new Kit(1, f, hex(COLOSSI[sub as ColossusKind].color));
			colossusPlan(kit, sub as ColossusKind);
			pace = 1.6;
		} else if (cls === 'weak') {
			kit = new Kit(r * 2 * S, f, hex('#ff5252'));
			kit.add(0, 0.9, 0, 0.8, 0.8, 0.8, '#ff5252', { ball: true, mat: M.Neon, see: 0.25 });
			kit.add(0, 0.9, 0, 1.1, 1.1, 1.1, '#ffd740', { ball: true, mat: M.ForceField, see: 0.3 });
		} else if (sub === 'minitank' || sub === 'buggy' || cls === 'car') {
			kit = new Kit(12, f, hex('#5a7a4a'));
			if (sub === 'minitank') tankPlan(kit, false);
			else PLANS.vehicle(kit, lite);
		} else if (sub === 'jet' || sub === 'drone' || cls === 'gunship') {
			kit = new Kit(sub === 'drone' ? 5 : 22, f, hex('#78909c'));
			PLANS.flyer(kit, lite);
			pace = sub === 'drone' ? 30 : 0;
		} else if (sub === 'dragon') {
			kit = new Kit(40, f, hex('#c62828'));
			PLANS.dragon(kit, lite);
			pace = 5;
		} else if (sub === 'mech' || cls === 'walker') {
			kit = new Kit(17, f, hex('#607d8b'));
			PLANS.bot(kit, lite);
			pace = 5;
		} else if (sub === 'mine') {
			kit = new Kit(3, f, hex('#37474f'));
			kit.add(0, 0.1, 0, 0.2, 1, 1, '#37474f', { rod: true, turn: CFrame.Angles(0, 0, math.pi / 2) });
			kit.add(0, 0.25, 0, 0.2, 0.2, 0.2, '#ff1744', { mat: M.Neon });
		} else {
			kit = new Kit(sub === 'heavy' ? 7.4 : 5.8, f, hex(sub === 'heavy' ? '#3e5a6a' : cls === 'guard' ? '#c8963c' : '#4a6a3a'));
			PLANS.humanoid(kit, lite);
		}
	}
	return { key, bits: kit.bits, pace };
}

const pool = new Map<string, Rig[]>();
interface Live {
	rig: Rig;
	seen: number;
	/** How far up the hull a climber has got (0-1), and how long since its last bite. */
	climb: number;
	walk: number;
	hit: boolean;
	cf: CFrame;
	h: number;
	body: Body;
}
export const live = new Map<number, Live>();
let stamp = 0;

function take(kind: string, r: number, lite: boolean): Rig {
	const key = `${kind}|${math.floor(r * 4)}|${lite}`;
	return pool.get(key)?.pop() ?? build(key, kind, r, lite);
}
/** Out of sight, but never below Workspace.FallenPartsDestroyHeight (-300), where Roblox may delete parts. */
const AWAY = new CFrame(0, -200, 30000);

function drop(rig: Rig, parts: BasePart[], frames: CFrame[]): void {
	for (const b of rig.bits) {
		parts.push(b.p);
		frames.push(AWAY);
		b.p.Color = b.color;
	}
	if (rig.bar) rig.bar.gui.Enabled = false;
	const l = pool.get(rig.key) ?? [];
	pool.set(rig.key, l);
	if (l.size() < 24) l.push(rig);
	else for (const b of rig.bits) b.p.Destroy();
}

function bar(rig: Rig, name: string): void {
	const g = new Instance('BillboardGui');
	g.Size = UDim2.fromOffset(120, 24);
	g.StudsOffsetWorldSpace = new Vector3(0, rig.bits[0].p.Size.Y + 6, 0);
	g.AlwaysOnTop = true;
	g.MaxDistance = 1500;
	const t = new Instance('TextLabel');
	t.Size = new UDim2(1, 0, 0, 14);
	t.BackgroundTransparency = 1;
	t.Text = name;
	t.TextColor3 = hex('#ff8a80');
	t.TextStrokeTransparency = 0.3;
	t.Font = Enum.Font.GothamBold;
	t.TextSize = 12;
	t.Parent = g;
	const b = new Instance('Frame');
	b.Size = new UDim2(1, 0, 0, 6);
	b.Position = UDim2.fromOffset(0, 16);
	b.BackgroundColor3 = hex('#200808');
	b.BorderSizePixel = 0;
	b.Parent = g;
	const fill = new Instance('Frame');
	fill.Size = UDim2.fromScale(1, 1);
	fill.BackgroundColor3 = hex('#ff1744');
	fill.BorderSizePixel = 0;
	fill.Parent = b;
	g.Adornee = rig.bits[0].p;
	g.Parent = rig.bits[0].p;
	rig.bar = { gui: g, fill };
}

/** Where something's name is, for the crosshair and the map. */
export const nameOf = (kind: number): string => {
	const k = KINDS[kind] ?? '';
	return ENEMIES[k]?.name ?? (k === 'weak' ? 'Weak point' : '');
};
export const hostile = (kind: number): boolean => {
	const k = KINDS[kind] ?? '';
	return ENEMIES[k] !== undefined || k === 'weak' || k === 'tank:raider' || k === 'tank:outpost' || k.sub(1, 8) === 'colossus';
};

const parts: BasePart[] = [], frames: CFrame[] = [];
const HX = HULL_L / 2 + 1, HZ = HULL_W / 2 + 1;

export function tick(dt: number, now: number): void {
	const a = view.from, b = view.to, frac = view.frac;
	if (!a || !b) return;
	stamp++;
	parts.clear();
	frames.clear();
	const old = new Map<number, Body>();
	if (a !== b) for (const k of a.bodies) old.set(k.id, k);
	const c = math.cos(ship.rot), s = math.sin(ship.rot);
	let n = 0;
	for (const e of b.bodies) {
		n++;
		const o = old.get(e.id) ?? e;
		const wx = (a === b ? b.x : a.x) + o.x, wy = (a === b ? b.y : a.y) + o.y;
		const x1 = b.x + e.x, y1 = b.y + e.y;
		const dx = wx + (x1 - wx) * frac - ship.x, dy = wy + (y1 - wy) * frac - ship.y;
		let x = (c * dx + s * dy) * S, z = (c * dy - s * dx) * S;
		let y = (o.z + (e.z - o.z) * frac) * S;
		const dist = math.sqrt(x * x + z * z), kind = KINDS[e.kind] ?? 'guard';
		const flag = (f: number): boolean => bit32.band(e.flags, f) !== 0;
		let l = live.get(e.id);
		const lite = n > 70 || dist > 620;
		if (!l || l.body.kind !== e.kind) {
			if (l) drop(l.rig, parts, frames);
			l = { rig: take(kind, e.r, lite), seen: 0, climb: 0, walk: e.id % 7, hit: false, cf: AWAY, h: 0, body: e };
			live.set(e.id, l);
		}
		const moved = math.sqrt((e.x + b.x - o.x - a.x) ** 2 + (e.y + b.y - o.y - a.y) ** 2) / math.max(0.05, b.t - a.t);
		l.seen = stamp;
		l.body = e;
		let face = turn(o.face, e.face, frac) - ship.rot;
		if (flag(FLAG.LATCHED)) {
			// Up the side: nose to the plate, hand over hand, and over the rail.
			l.climb = math.min(1, l.climb + dt / 7);
			const side = math.abs(x) / HX > math.abs(z) / HZ;
			if (l.climb < 1) {
				if (side) {
					x = math.sign(x) * HX;
					z = math.clamp(z, -HZ + 6, HZ - 6);
					face = x > 0 ? math.pi : 0;
				} else {
					z = math.sign(z) * HZ;
					x = math.clamp(x, -HX + 10, HX - 10);
					face = z > 0 ? -math.pi / 2 : math.pi / 2;
				}
				y = KEEL + l.climb * (ROOF_Y - KEEL);
			} else {
				x = math.clamp(x, -HX + 7, HX - 7);
				z = side ? math.clamp(z, -HZ + 7, HZ - 7) : math.sign(z) * (HZ - 7);
				y = ROOF_Y;
			}
		} else l.climb = math.max(0, l.climb - dt);
		if (flag(FLAG.BURROWED)) y = -bulk(e.r) * 0.8;
		const climbing = l.climb > 0 && l.climb < 1 && flag(FLAG.LATCHED);
		l.walk += dt * l.rig.pace * (climbing ? 0.7 : flag(FLAG.FLYING) ? 1 : math.clamp(moved / 3, 0, 1.4));
		let cf = new CFrame(x, y, z).mul(CFrame.Angles(0, -face, 0));
		if (climbing) cf = cf.mul(CFrame.Angles(0, 0, 1.25));
		else if (flag(FLAG.STUNNED)) cf = cf.mul(CFrame.Angles(0.25, 0, 0));
		l.cf = cf;
		l.h = y;
		const sw = math.sin(l.walk), hit = flag(FLAG.HIT), bite = flag(FLAG.ATTACK) || flag(FLAG.LATCHED);
		for (const q of l.rig.bits) {
			let at = q.at;
			const v = q.pivot;
			if (q.move !== 'fix') {
				if (q.move === 'seg') at = new CFrame(0, math.max(0, math.sin(now * 3 - q.k * 0.8)) * q.p.Size.Y * 0.3, math.sin(now * 2.4 - q.k * 0.7) * q.p.Size.Z * 0.35).mul(at);
				else {
					const w = q.move === 'legA' ? CFrame.Angles(0, 0, sw * 0.6) : q.move === 'legB' ? CFrame.Angles(0, 0, -sw * 0.6)
						: q.move === 'wingL' ? CFrame.Angles(sw * 0.7, 0, 0) : q.move === 'wingR' ? CFrame.Angles(-sw * 0.7, 0, 0)
						: q.move === 'jaw' ? CFrame.Angles(0, 0, bite ? -0.45 + math.sin(now * 18) * 0.35 : -0.08)
						: q.move === 'tail' ? CFrame.Angles(0, math.sin(now * 5 + l.walk) * 0.4, 0) : undefined;
					if (w) at = new CFrame(v).mul(w).mul(new CFrame(v.mul(-1))).mul(at);
				}
			}
			parts.push(q.p);
			frames.push(cf.mul(at));
			if (hit !== l.hit) q.p.Color = hit ? q.color.Lerp(new Color3(1, 1, 1), 0.75) : q.color;
		}
		l.hit = hit;
		const big = (flag(FLAG.BOSS) || flag(FLAG.ELITE)) && kind.sub(1, 8) !== 'colossus' && hostile(e.kind);
		if (big && !l.rig.bar) bar(l.rig, nameOf(e.kind).upper());
		if (l.rig.bar) {
			l.rig.bar.gui.Enabled = big && dist < 1100;
			l.rig.bar.fill.Size = UDim2.fromScale(e.hp, 1);
		}
	}
	for (const [id, l] of live) {
		if (l.seen === stamp) continue;
		drop(l.rig, parts, frames);
		live.delete(id);
	}
	Workspace.BulkMoveTo(parts, frames, Enum.BulkMoveMode.FireCFrameChanged);
}

/** The first hostile thing along a ray (from the camera), if any: its id and where it was hit. */
export function along(at: Vector3, dir: Vector3, range: number, slack = 1): { id: number; pos: Vector3; body: Body } | undefined {
	let best = range, got: { id: number; pos: Vector3; body: Body } | undefined;
	for (const [id, l] of live) {
		if (!hostile(l.body.kind) || KINDS[l.body.kind].sub(1, 8) === 'colossus' || l.body.hp <= 0) continue;
		const r = math.max(2, bulk(l.body.r) / 2) * slack;
		const c = l.cf.Position.add(new Vector3(0, r * 0.7, 0)).sub(at);
		const t = c.Dot(dir);
		if (t < 0 || t > best + r) continue;
		if (c.sub(dir.mul(t)).Magnitude > r) continue;
		best = t;
		got = { id, pos: at.add(dir.mul(t)), body: l.body };
	}
	return got;
}
