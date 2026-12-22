import { Workspace } from '@rbxts/services';
import { MODULES } from '../shared/sim/game/defs';
import { WEAPONS } from '../shared/sim/shared/weapons';
import { CELL, floorY, moduleXZ } from '../shared/play/layout';
import { hex, put, shade } from '../shared/play/make';
import { ship, turn, view } from './pose';

/** The Titan's turrets, turning as the simulation (or whoever's on them) aims them. */

export interface RoomInfo {
	id: number;
	key: string;
	cx: number;
	cy: number;
	deck: number;
	lvl: number;
	built: boolean;
	gun?: string;
	rarity: number;
	name: string;
}
const M = Enum.Material;
const holder = new Instance('Folder');
holder.Name = 'Guns';
holder.Parent = Workspace;

export interface Gun {
	id: number;
	info: RoomInfo;
	f: Folder;
	/** Where it turns, and how big it is (studs across). */
	at: Vector3;
	u: number;
	head: { p: BasePart; at: CFrame; slide: boolean }[];
	muzzle: Vector3;
	sig: string;
	/** Aim relative to the bow, and up. */
	yaw: number;
	pitch: number;
	kick: number;
}
export const guns = new Map<number, Gun>();
const RARE = ['#90a4ae', '#69f0ae', '#40c4ff', '#b388ff', '#ffd740', '#ff5252', '#ff80ab'];

function raise(r: RoomInfo, sig: string): Gun {
	const d = MODULES[r.key], w = WEAPONS[r.gun!];
	const [x, z] = moduleXZ(r.key, r.cx, r.cy);
	const y = floorY(r.deck);
	const u = math.max(1.4, math.max(d.w, d.h) * (d.w >= 3 ? 0.78 : 1)) * CELL;
	const f = new Instance('Folder');
	f.Name = `Gun_${r.id}`;
	const heavy = w.size === 'heavy', c = hex(heavy ? '#4e555e' : '#59616b'), dark = hex('#22262d'), glow = hex(w.color ?? '#ffab40');
	put(f, x, y + u * 0.07, z, u * 0.14, u * 0.9, u * 0.9, dark, { shape: Enum.PartType.Cylinder, turn: CFrame.Angles(0, 0, math.pi / 2), mat: M.Metal });
	const g: Gun = { id: r.id, info: r, f, at: new Vector3(x, y + u * 0.32, z), u, head: [], muzzle: new Vector3(u * 0.95, u * 0.06, 0), sig, yaw: 0, pitch: 0, kick: 0 };
	const add = (px: number, py: number, pz: number, sx: number, sy: number, sz: number, col: Color3, slide = false, rod = false, mat: Enum.Material = M.Metal): void => {
		const p = put(f, x, y, z, sx * u, sy * u, sz * u, col, { mat, ghost: true, shape: rod ? Enum.PartType.Cylinder : undefined });
		p.CastShadow = heavy;
		g.head.push({ p, at: new CFrame(px * u, py * u, pz * u), slide });
	};
	add(-0.04, 0, 0, 0.56, 0.3, 0.5, c);
	add(-0.02, 0.17, 0, 0.4, 0.08, 0.36, shade(c, 0.12));
	add(0.26, 0.02, 0, 0.12, 0.24, 0.42, shade(c, -0.2));
	add(-0.34, 0.02, 0, 0.12, 0.2, 0.36, dark);
	add(-0.1, 0.14, 0.27, 0.3, 0.04, 0.02, hex(RARE[math.min(RARE.size() - 1, r.rarity)]), false, false, M.Neon);
	add(-0.1, 0.14, -0.27, 0.3, 0.04, 0.02, hex(RARE[math.min(RARE.size() - 1, r.rarity)]), false, false, M.Neon);
	if (w.family === 'missile') {
		for (const s of [-1, 1]) {
			add(0.1, 0.2, s * 0.2, 0.5, 0.24, 0.2, shade(c, -0.1), true);
			for (const k of [-0.06, 0.06]) add(0.36, 0.2 + k, s * 0.2, 0.03, 0.08, 0.12, glow, true, false, M.Neon);
		}
	} else if (w.arc) {
		add(0.4, 0.14, 0, 0.62, 0.2, 0.2, dark, true, true);
		add(0.68, 0.14, 0, 0.1, 0.25, 0.25, c, true, true);
	} else {
		const tubes = w.key === 'gatling' ? 4 : heavy || w.family === 'ballistic' ? 2 : 1;
		const len = heavy ? 0.95 : 0.66, thick = heavy ? 0.1 : tubes === 1 ? 0.12 : 0.07;
		for (let i = 0; i < tubes; i++) {
			const pz = tubes === 1 ? 0 : tubes === 2 ? (i - 0.5) * 0.2 : math.cos((i / 4) * math.pi * 2) * 0.08, py = tubes === 4 ? math.sin((i / 4) * math.pi * 2) * 0.08 : 0;
			add(0.3 + len / 2, 0.04 + py, pz, len, thick, thick, dark, true, true);
			add(0.3 + len, 0.04 + py, pz, 0.09, thick * 1.5, thick * 1.5, w.family === 'energy' || w.family === 'arcane' ? glow : c, true, true, w.family === 'energy' || w.family === 'arcane' ? M.Neon : M.Metal);
		}
	}
	f.Parent = holder;
	return g;
}

export function sync(rooms: RoomInfo[]): void {
	const seen = new Set<number>();
	for (const r of rooms) {
		if (r.gun === undefined || !r.built || !WEAPONS[r.gun] || !MODULES[r.key]) continue;
		seen.add(r.id);
		const sig = `${r.gun}|${r.rarity}|${r.cx}|${r.cy}|${r.deck}`, was = guns.get(r.id);
		if (was && was.sig === sig) {
			was.info = r;
			continue;
		}
		was?.f.Destroy();
		guns.set(r.id, raise(r, sig));
	}
	for (const [id, g] of guns) {
		if (seen.has(id)) continue;
		g.f.Destroy();
		guns.delete(id);
	}
}

/** The gun you're on points where you look, without waiting for the server. */
export const mine: { id: number; yaw: number; pitch: number } = { id: 0, yaw: 0, pitch: 0 };

const parts: BasePart[] = [], frames: CFrame[] = [];
export function tick(dt: number): void {
	const a = view.from, b = view.to, frac = view.frac;
	if (!a || !b) return;
	const old = new Map<number, number>();
	for (const k of a.guns) old.set(k.id, k.aim);
	parts.clear();
	frames.clear();
	for (const k of b.guns) {
		const g = guns.get(k.id);
		if (!g) continue;
		if (mine.id === k.id) {
			g.yaw = mine.yaw;
			g.pitch = mine.pitch;
		} else {
			g.yaw = turn(old.get(k.id) ?? k.aim, k.aim, math.min(1, frac)) - ship.rot;
			g.pitch = WEAPONS[g.info.gun!]?.arc ? 0.6 : -0.12;
		}
		g.kick = math.max(g.kick - dt * 5, k.recoil);
		const cf = new CFrame(g.at).mul(CFrame.Angles(0, -g.yaw, 0)).mul(CFrame.Angles(0, 0, g.pitch));
		for (const h of g.head) {
			parts.push(h.p);
			frames.push(cf.mul(h.slide ? new CFrame(-g.kick * g.u * 0.12, 0, 0).mul(h.at) : h.at));
		}
	}
	Workspace.BulkMoveTo(parts, frames, Enum.BulkMoveMode.FireCFrameChanged);
}

export const muzzleOf = (g: Gun): Vector3 => new CFrame(g.at).mul(CFrame.Angles(0, -g.yaw, 0)).mul(CFrame.Angles(0, 0, g.pitch)).mul(g.muzzle);

/** The gun nearest a spot on the ship: where a shot from about there should be seen leaving. */
export function nearestTo(x: number, z: number): Gun | undefined {
	let best: Gun | undefined, bd = 900;
	for (const [, g] of guns) {
		const d = (g.at.X - x) ** 2 + (g.at.Z - z) ** 2;
		if (d < bd) {
			bd = d;
			best = g;
		}
	}
	return best;
}
