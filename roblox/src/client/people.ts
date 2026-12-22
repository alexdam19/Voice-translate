import { Players, Workspace } from '@rbxts/services';
import { CAT_COLOR, CELL, floorY, moduleXZ } from '../shared/play/layout';
import { hex, put, shade } from '../shared/play/make';
import { COMPANIONS, type Companion } from '../shared/play/rank';
import type { RoomInfo } from './guns';
import { MODULES } from '../shared/sim/game/defs';

/** The crew at their posts, the builder robots, and the companions trotting after whoever they belong to. */

const M = Enum.Material;
const holder = new Instance('Folder');
holder.Name = 'People';
holder.Parent = Workspace;

interface Bit {
	p: BasePart;
	at: CFrame;
	swing: number;
	pivot: Vector3;
}
interface Folk {
	bits: Bit[];
	pos: Vector3;
	goal: Vector3;
	face: number;
	wait: number;
	walk: number;
	speed: number;
	/** Where they wander: middle and reach (studs). */
	home: Vector3;
	hx: number;
	hz: number;
}
const folk = new Map<string, Folk>();
export interface CrewInfo {
	id: number;
	name: string;
	role: string;
	station: number;
}

const CLOTHES: Record<string, string> = { gunner: '#8a3a2a', engineer: '#c8963c', mechanic: '#7a4a32', medic: '#eceff1', driver: '#40707e', scavenger: '#8d6e63', quartermaster: '#5a4a7a', scientist: '#b388ff', marine: '#4a6a3a' };

function person(name: string, coat: string, seed: number): Bit[] {
	const f = new Instance('Folder');
	f.Name = name;
	f.Parent = holder;
	const skin = ['#e0b090', '#b07850', '#8a5a3a', '#f0c8a8', '#6a4430'][seed % 5], hair = ['#2a1a10', '#5a3a20', '#b08040', '#1a1a1a', '#8a3a20'][(seed * 3) % 5];
	const bits: Bit[] = [];
	const add = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string, swing = 0, mat: Enum.Material = M.Fabric): BasePart => {
		const p = put(f, 0, -200, 30000, sx, sy, sz, c, { ghost: true, mat });
		bits.push({ p, at: new CFrame(x, y, z), swing, pivot: new Vector3(x, y + sy / 2, z) });
		return p;
	};
	const torso = add(0, 3, 0, 1, 2, 2, coat);
	add(0, 4.6, 0, 1.15, 1.15, 1.15, skin, 0, M.SmoothPlastic);
	add(-0.1, 5.15, 0, 1.3, 0.4, 1.3, hair);
	for (const s of [-1, 1]) {
		add(0, 1, s * 0.5, 0.95, 2, 0.95, '#2f353d', s);
		add(0, 3, s * 1.45, 0.9, 2, 0.8, coat, -s);
	}
	if (name !== '') {
		const g = new Instance('BillboardGui');
		g.Size = UDim2.fromOffset(120, 16);
		g.StudsOffsetWorldSpace = new Vector3(0, 3.6, 0);
		g.MaxDistance = 40;
		const t = new Instance('TextLabel');
		t.Size = UDim2.fromScale(1, 1);
		t.BackgroundTransparency = 1;
		t.Text = name;
		t.TextColor3 = hex('#ffe9c4');
		t.TextStrokeTransparency = 0.5;
		t.Font = Enum.Font.Gotham;
		t.TextSize = 12;
		t.Parent = g;
		g.Parent = torso;
	}
	return bits;
}

function robot(): Bit[] {
	const f = new Instance('Folder');
	f.Name = 'Robot';
	f.Parent = holder;
	const bits: Bit[] = [];
	const add = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string, swing = 0, mat: Enum.Material = M.Metal): void => {
		const p = put(f, 0, -200, 30000, sx, sy, sz, c, { ghost: true, mat });
		bits.push({ p, at: new CFrame(x, y, z), swing, pivot: new Vector3(x, y + sy / 2, z) });
	};
	add(0, 2.6, 0, 1.6, 1.8, 2, '#ffab00');
	add(0.2, 4, 0, 1.2, 1, 1.4, '#37474f');
	add(0.82, 4.05, 0, 0.1, 0.4, 1, '#40d0e8', 0, M.Neon);
	for (const s of [-1, 1]) {
		add(0, 0.85, s * 0.6, 0.7, 1.7, 0.6, '#37474f', s);
		add(0.5, 2.6, s * 1.3, 1.6, 0.4, 0.4, '#8a939e', 0);
	}
	return bits;
}

function pal(c: Companion): Bit[] {
	const f = new Instance('Folder');
	f.Name = c.name;
	f.Parent = holder;
	const bits: Bit[] = [], u = c.size;
	const add = (x: number, y: number, z: number, sx: number, sy: number, sz: number, col: string | Color3, swing = 0, mat: Enum.Material = M.SmoothPlastic): void => {
		const p = put(f, 0, -200, 30000, sx * u, sy * u, sz * u, col, { ghost: true, mat });
		bits.push({ p, at: new CFrame(x * u, y * u, z * u), swing, pivot: new Vector3(x, y + sy / 2, z).mul(u) });
	};
	const dark = shade(hex(c.color), -0.3);
	if (c.body === 'flyer') {
		add(0, 0, 0, 0.7, 0.5, 0.5, c.color);
		for (const s of [-1, 1]) add(-0.05, 0.1, s * 0.6, 0.5, 0.06, 0.8, dark, s * 3);
		add(-0.5, 0.02, 0, 0.4, 0.08, 0.3, dark);
		for (const s of [-1, 1]) add(0.36, 0.08, s * 0.14, 0.06, 0.12, 0.12, c.accent, 0, M.Neon);
	} else if (c.body === 'walker') {
		add(0, 0.55, 0, 1, 0.45, 0.45, c.color);
		add(0.6, 0.85, 0, 0.45, 0.45, 0.5, c.color);
		for (const s of [-1, 1]) {
			add(0.5, 1.14, s * 0.16, 0.12, 0.24, 0.12, dark);
			add(0.34, 0.2, s * 0.15, 0.16, 0.42, 0.14, dark, s);
			add(-0.34, 0.2, s * 0.15, 0.16, 0.42, 0.14, dark, -s);
			add(0.84, 0.9, s * 0.12, 0.05, 0.1, 0.1, c.accent, 0, M.Neon);
		}
		add(-0.66, 0.78, 0, 0.4, 0.1, 0.1, dark);
		add(0.4, 0.66, 0, 0.12, 0.4, 0.5, c.accent);
	} else if (c.body === 'treads') {
		add(0, 0.45, 0, 0.9, 0.5, 0.7, c.color, 0, M.Metal);
		add(0.2, 0.9, 0, 0.5, 0.4, 0.5, dark, 0, M.Metal);
		for (const s of [-1, 1]) {
			add(0, 0.2, s * 0.42, 1, 0.36, 0.2, '#22262d', 0, M.CorrodedMetal);
			add(0.46, 0.94, s * 0.12, 0.05, 0.13, 0.13, c.accent, 0, M.Neon);
		}
		add(0.62, 0.5, 0, 0.5, 0.12, 0.12, c.accent, 0, M.Metal);
	} else {
		add(0, 0.62, 0, 0.55, 0.65, 0.6, c.color);
		add(0.06, 1.12, 0, 0.42, 0.38, 0.44, dark);
		for (const s of [-1, 1]) {
			add(0, 0.16, s * 0.18, 0.24, 0.34, 0.2, dark, s);
			add(0.08, 0.6, s * 0.4, 0.2, 0.5, 0.18, dark, -s);
			add(0.28, 1.16, s * 0.1, 0.05, 0.1, 0.1, c.accent, 0, M.Neon);
		}
		add(0.29, 0.66, 0, 0.05, 0.24, 0.24, c.accent, 0, M.Neon);
	}
	return bits;
}

const rnd = math.random;
function wander(f: Folk): void {
	f.goal = f.home.add(new Vector3((rnd() * 2 - 1) * f.hx, 0, (rnd() * 2 - 1) * f.hz));
	f.wait = 2 + rnd() * 7;
}
function join(key: string, bits: Bit[], home: Vector3, hx: number, hz: number, speed = 5): void {
	const f: Folk = { bits, pos: home, goal: home, face: rnd() * 6, wait: rnd() * 4, walk: rnd() * 6, speed, home, hx, hz };
	folk.set(key, f);
}
function away(key: string): void {
	const f = folk.get(key);
	if (!f) return;
	(f.bits[0]?.p.Parent as Folder | undefined)?.Destroy();
	folk.delete(key);
}

/** Officers stand by their stations; hands fill the rest of the rooms; robots roam the Main Deck. */
export function sync(rooms: RoomInfo[], crew: CrewInfo[], robots: number): void {
	const want = new Set<string>();
	const inside = rooms.filter((r) => r.deck > 0 && r.built && MODULES[r.key] !== undefined);
	const spot = (r: RoomInfo): [Vector3, number, number] => {
		const d = MODULES[r.key], [x, z] = moduleXZ(r.key, r.cx, r.cy);
		// The clear strip at the front of the room, toward the Spine.
		return [new Vector3(x, floorY(r.deck) + 0.2, z - math.sign(z) * d.w * CELL * 0.28), (d.h * CELL) / 2 - 3, d.w * CELL * 0.14];
	};
	crew.forEach((c, i) => {
		const r = rooms.find((k) => k.id === c.station && k.deck > 0) ?? inside[i % math.max(1, inside.size())];
		if (!r) return;
		const key = `c${c.id}@${r.id}`;
		want.add(key);
		if (folk.has(key)) return;
		const [at, hx, hz] = spot(r);
		join(key, person(c.name, CLOTHES[c.role] ?? '#5a6a7a', c.id), at, hx, hz);
	});
	inside.forEach((r, i) => {
		const key = `h${r.id}`;
		if (i >= 26) return;
		want.add(key);
		if (folk.has(key)) return;
		const [at, hx, hz] = spot(r);
		join(key, person('', shade(hex(CAT_COLOR[MODULES[r.key].cat] ?? '#90a4ae'), -0.45).ToHex() as string, r.id * 7), at, hx, hz, 4);
	});
	for (let i = 0; i < math.min(8, robots); i++) {
		const key = `r${i}`;
		want.add(key);
		if (!folk.has(key)) join(key, robot(), new Vector3((i % 4) * 40 - 60, floorY(i % 2 === 0 ? 4 : 3) + 0.1, 0), 40, 5, 8);
	}
	for (const [key] of folk) if (key.sub(1, 1) !== 'p' && !want.has(key)) away(key);
}

const parts: BasePart[] = [], frames: CFrame[] = [];

function pals(): void {
	const want = new Set<string>();
	for (const p of Players.GetPlayers()) {
		const list = p.GetAttribute('Companions');
		const root = p.Character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
		if (!typeIs(list, 'string') || list === '' || !root) continue;
		list.split(',').forEach((k, i) => {
			const c = COMPANIONS[k];
			if (!c) return;
			const key = `p${p.UserId}:${k}`;
			want.add(key);
			if (!folk.has(key)) join(key, pal(c), root.Position, 0, 0, 22);
			const f = folk.get(key)!;
			const fly = c.body === 'flyer', side = i % 2 === 0 ? 1 : -1;
			const back = root.CFrame.mul(new Vector3(side * (3.4 + i * 0.8), fly ? 3 : -2.9, 3 + i));
			// Beside you, not in your lap, and never through a floor.
			f.goal = back;
			if (f.pos.sub(back).Magnitude > 60 || math.abs(f.pos.Y - back.Y) > 8) f.pos = back;
			f.wait = 0;
		});
	}
	for (const [key] of folk) if (key.sub(1, 1) === 'p' && !want.has(key)) away(key);
}

export function tick(dt: number, now: number): void {
	pals();
	const eye = Workspace.CurrentCamera ? Workspace.CurrentCamera.CFrame.Position : new Vector3();
	parts.clear();
	frames.clear();
	for (const [key, f] of folk) {
		const d = f.goal.sub(f.pos), pet = key.sub(1, 1) === 'p';
		const flat = new Vector3(d.X, 0, d.Z), far = flat.Magnitude;
		let going = 0;
		if (far > (pet ? 1.2 : 0.4)) {
			const v = math.min(far / math.max(dt, 0.001), pet ? math.max(6, far * 4) : f.speed);
			f.pos = f.pos.add(flat.Unit.mul(v * dt));
			going = v;
			const want = math.atan2(d.Z, d.X), e = want - f.face;
			f.face += math.atan2(math.sin(e), math.cos(e)) * math.min(1, dt * 8);
		} else if (!pet) {
			f.wait -= dt;
			if (f.wait <= 0) wander(f);
		}
		f.pos = new Vector3(f.pos.X, pet ? f.pos.Y + d.Y * math.min(1, dt * 8) : f.pos.Y, f.pos.Z);
		f.walk += dt * going * 1.1;
		// People you can't see aren't worth moving.
		if (math.abs(f.pos.Y - eye.Y) > 16 && !pet) continue;
		const cf = new CFrame(f.pos.add(new Vector3(0, pet ? math.sin(now * 3 + f.walk) * 0.12 + 0.12 : 0, 0))).mul(CFrame.Angles(0, -f.face, 0));
		for (const b of f.bits) {
			let at = b.at;
			if (b.swing !== 0) {
				const flap = math.abs(b.swing) > 2;
				const w = flap ? CFrame.Angles(math.sin(now * 14) * 0.7 * math.sign(b.swing), 0, 0) : CFrame.Angles(0, 0, math.sin(f.walk) * 0.7 * b.swing * math.min(1, going / 3));
				const v = flap ? new Vector3(b.pivot.X, b.pivot.Y, 0) : b.pivot;
				at = new CFrame(v).mul(w).mul(new CFrame(v.mul(-1))).mul(at);
			}
			parts.push(b.p);
			frames.push(cf.mul(at));
		}
	}
	Workspace.BulkMoveTo(parts, frames, Enum.BulkMoveMode.FireCFrameChanged);
}
