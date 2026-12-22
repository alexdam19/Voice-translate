import { Workspace } from '@rbxts/services';
import { hex, put, shade } from '../shared/play/make';
import { HULL_L, HULL_W, ROOF_Y, S } from '../shared/play/layout';
import { muzzleOf, nearestTo } from './guns';
import { ship, worldCF } from './pose';

/** Shots, blasts, beams, debris and warnings on the ground. They belong to the world, so they slide by with it. */

const M = Enum.Material;
const holder = new Instance('Folder');
holder.Name = 'Fx';
holder.Parent = Workspace;
const MOST = 260;

interface Fx {
	p: BasePart;
	t: number;
	life: number;
	step: (f: Fx, k: number, dt: number) => void;
}
let list: Fx[] = [];
const shots = new Map<number, Fx>();

function add(p: BasePart, life: number, step: (f: Fx, k: number, dt: number) => void): Fx | undefined {
	if (list.size() >= MOST) {
		p.Destroy();
		return undefined;
	}
	const f: Fx = { p, t: 0, life, step };
	list.push(f);
	return f;
}
const part = (sx: number, sy: number, sz: number, c: string | Color3, o: { ball?: boolean; rod?: boolean; mat?: Enum.Material; see?: number } = {}): BasePart =>
	put(holder, 0, -200, 30000, sx, sy, sz, c, { ghost: true, mat: o.mat ?? M.Neon, see: o.see, shape: o.ball ? Enum.PartType.Ball : o.rod ? Enum.PartType.Cylinder : undefined });

/** Studs for a world spot, at a height. */
const at = (x: number, y: number, h: number): Vector3 => worldCF(x, y).Position.add(new Vector3(0, h, 0));
/** Over the ship things happen on her roof. */
const floorAt = (x: number, y: number): number => {
	const p = worldCF(x, y).Position;
	return math.abs(p.X) < HULL_L / 2 && math.abs(p.Z) < HULL_W / 2 ? ROOF_Y : 0;
};

export function boom(x: number, y: number, r: number, color: string, h?: number): void {
	const y0 = h ?? floorAt(x, y) + 2, R = math.clamp(r * S, 4, 90), c = hex(color);
	add(part(1, 1, 1, c.Lerp(new Color3(1, 1, 1), 0.4), { ball: true }), 0.45, (f, k) => {
		const s = R * 1.6 * math.sqrt(k);
		f.p.Size = new Vector3(s, s, s);
		f.p.Transparency = k * k;
		f.p.CFrame = new CFrame(at(x, y, y0));
	});
	add(part(1, 1, 1, '#4a4440', { ball: true, mat: M.SmoothPlastic }), 1.3, (f, k) => {
		const s = R * (1 + k * 1.5);
		f.p.Size = new Vector3(s, s * 0.9, s);
		f.p.Transparency = 0.35 + k * 0.65;
		f.p.CFrame = new CFrame(at(x, y, y0 + k * R * 1.4));
	});
	if (R > 12) debris(x, y, y0, color, 5);
}

export function debris(x: number, y: number, h: number, color: string, n: number): void {
	for (let i = 0; i < n; i++) {
		const a = math.random() * math.pi * 2, v = 6 + math.random() * 10, up = 30 + math.random() * 40, s = 1 + math.random() * 2;
		add(part(s, s, s, shade(hex(color), -0.4), { mat: M.Slate }), 1.4, (f) => {
			const t = f.t;
			f.p.CFrame = new CFrame(at(x + math.cos(a) * v * t, y + math.sin(a) * v * t, math.max(0.5, h + up * t - 40 * t * t))).mul(CFrame.Angles(t * 7, a, t * 5));
		});
	}
}

/** A line between two world spots, at heights. */
export function beam(x0: number, y0: number, h0: number, x1: number, y1: number, h1: number, w: number, color: string, life = 0.16): void {
	add(part(1, 1, 1, color), life, (f, k) => {
		const a = at(x0, y0, h0), b = at(x1, y1, h1), d = b.sub(a);
		f.p.Size = new Vector3(w * (1 - k), w * (1 - k), math.max(0.1, d.Magnitude));
		f.p.CFrame = d.Magnitude > 0.1 ? CFrame.lookAt(a.add(d.mul(0.5)), b) : new CFrame(a);
		f.p.Transparency = k * 0.7;
	});
}

export function tracer(a: Vector3, b: Vector3, color: string): void {
	const d = b.sub(a);
	add(part(0.12, 0.12, math.max(0.1, d.Magnitude), color), 0.08, (f, k) => {
		f.p.CFrame = CFrame.lookAt(a.add(d.mul(0.5)), b);
		f.p.Transparency = k;
	});
}

function ring(x: number, y: number, r: number, color: string): void {
	add(part(1, 1, 1, color, { rod: true, see: 0.5 }), 0.7, (f, k) => {
		const s = r * 2 * S * math.sqrt(k);
		f.p.Size = new Vector3(0.6, s, s);
		f.p.Transparency = 0.45 + k * 0.55;
		f.p.CFrame = new CFrame(at(x, y, 1)).mul(CFrame.Angles(0, 0, math.pi / 2));
	});
}

type ShotMsg = [string, number, number, number, number, number, number, boolean, string, string, number, boolean, boolean];
function shot(m: ShotMsg): void {
	const [, id, x, y, vx, vy, life, arc, kind, color, size, , own] = m;
	const big = arc || kind === 'missile' || kind === 'shell';
	const v = math.sqrt(vx * vx + vy * vy);
	const w = math.clamp(size * 1.4, 0.5, 3.5);
	const p = part(w, w, big ? w * 2.4 : math.clamp(v * 0.14, 3, 12), color === '' ? '#ffd740' : color);
	// It leaves the barrel and comes down on the target's height.
	let h0 = 5;
	const s = worldCF(x, y).Position;
	if (own) {
		const g = nearestTo(s.X, s.Z);
		h0 = g ? muzzleOf(g).Y : ROOF_Y + 6;
		add(part(1, 1, 1, '#fff3c0', { ball: true }), 0.09, (f, k) => {
			const r = (g ? g.u * 0.35 : 3) * (1 - k * 0.5);
			f.p.Size = new Vector3(r, r, r);
			f.p.CFrame = new CFrame(g ? muzzleOf(g) : at(x, y, h0));
		});
		if (g) g.kick = 1;
	} else if (math.abs(s.X) < HULL_L / 2 && math.abs(s.Z) < HULL_W / 2) h0 = ROOF_Y + 4;
	const h1 = own ? 3 : 45, t1 = math.max(0.05, life), lift = arc ? math.clamp(v * t1 * S * 0.35, 15, 260) : 0;
	const place = (t: number): Vector3 => {
		const k = math.min(1, t / t1);
		return at(x + vx * t, y + vy * t, h0 + (h1 - h0) * k + lift * 4 * k * (1 - k));
	};
	const f = add(p, t1 + 0.4, (q) => {
		const a = place(q.t), b = place(q.t + 0.03);
		if (b.sub(a).Magnitude > 0.01) q.p.CFrame = CFrame.lookAt(a, b);
	});
	if (f) shots.set(id, f);
}

function mark(x: number, y: number, line: boolean, r: number, a: number, len: number, left: number, color: string, ours: boolean): void {
	if (left <= 0) return;
	const c = ours ? '#40d0e8' : color === '' ? '#ff1744' : color;
	const y0 = floorAt(x, y) + 0.6;
	add(line ? part(len * S, 0.3, r * 2 * S, c, { see: 0.6 }) : part(0.3, r * 2 * S, r * 2 * S, c, { rod: true, see: 0.6 }), left, (f, k) => {
		f.p.Transparency = 0.75 - k * 0.4 + math.sin(f.t * 16) * 0.08;
		const w = worldCF(x, y).add(new Vector3(0, y0, 0));
		f.p.CFrame = line ? w.mul(CFrame.Angles(0, -a, 0)).mul(new CFrame((len * S) / 2, 0, 0)) : w.mul(CFrame.Angles(0, 0, math.pi / 2));
	});
}

export function receive(all: unknown[]): void {
	for (const raw of all) {
		const m = raw as [string, number, number, number, number, number, number, number, number, number];
		const k = m[0];
		if (k === 'shot') shot(raw as ShotMsg);
		else if (k === 'gone') {
			for (const id of (raw as [string, number[]])[1]) {
				const f = shots.get(id);
				if (f) f.t = 99;
				shots.delete(id);
			}
		} else if (k === 'boom') boom(m[1], m[2], m[3], m[4] as unknown as string);
		else if (k === 'spark') {
			const [x, y, c] = [m[1], m[2], m[3] as unknown as string];
			add(part(1.6, 1.6, 1.6, c, { ball: true }), 0.18, (f, q) => {
				f.p.Transparency = q;
				f.p.CFrame = new CFrame(at(x, y, floorAt(x, y) + 4));
			});
		} else if (k === 'debris') debris(m[1], m[2], m[3] * S, m[4] as unknown as string, 4);
		else if (k === 'beam') {
			const over = (x: number, y: number): number => (floorAt(x, y) > 0 ? ROOF_Y + 6 : 4);
			beam(m[1], m[2], over(m[1], m[2]), m[3], m[4], over(m[3], m[4]), math.clamp(m[5] * S, 0.5, 9), m[6] as unknown as string, 0.2);
		} else if (k === 'ring') ring(m[1], m[2], m[3], m[4] as unknown as string);
		else if (k === 'nuke') {
			const [x, y, r] = [m[1], m[2], m[3]];
			boom(x, y, r * 0.8, '#ffe082');
			ring(x, y, r, '#ff9100');
			for (let i = 1; i < 5; i++) task.delay(i * 0.16, () => boom(x, y, r * 0.35, '#ff9100', i * 34));
		} else if (k === 'strike') beam(m[1], m[2], 420, m[1], m[2], floorAt(m[1], m[2]), 3, m[3] as unknown as string, 0.3);
		else if (k === 'mark') {
			const q = raw as [string, number, number, boolean, number, number, number, number, string, boolean];
			mark(q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8], q[9]);
		}
	}
}

/* ---------------- dust off the crawlers, smoke from the stacks ---------------- */

let puff = 0;
export function tick(dt: number): void {
	const keep: Fx[] = [];
	for (const f of list) {
		f.t += dt;
		if (f.t >= f.life) {
			f.p.Destroy();
			continue;
		}
		f.step(f, f.t / f.life, dt);
		keep.push(f);
	}
	list = keep;
	puff += dt * math.clamp(math.abs(ship.speed) / 6, 0.4, 7);
	if (puff < 1 || !ship.ok) return;
	puff = 0;
	for (const s of [-1, 1]) {
		const x0 = -HULL_L / 2 + 24, z0 = s * 34;
		const drift = math.clamp(ship.speed, -10, 30) * S;
		add(part(6, 6, 6, '#3a3634', { ball: true, mat: M.SmoothPlastic, see: 0.5 }), 2.4, (f, k) => {
			const r = 6 + k * 20;
			f.p.Size = new Vector3(r, r, r);
			f.p.Transparency = 0.5 + k * 0.5;
			f.p.CFrame = new CFrame(x0 - drift * f.t, ROOF_Y + 26 + f.t * 16, z0);
		});
		if (math.abs(ship.speed) > 2) add(part(8, 8, 8, '#a08a6a', { ball: true, mat: M.SmoothPlastic, see: 0.6 }), 1.8, (f, k) => {
			const r = 9 + k * 24;
			f.p.Size = new Vector3(r, r * 0.6, r);
			f.p.Transparency = 0.6 + k * 0.4;
			f.p.CFrame = new CFrame(-HULL_L / 2 - drift * f.t, 4, s * (HULL_W / 2 + 6));
		});
	}
}
