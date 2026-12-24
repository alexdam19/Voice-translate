import { hex, shade } from '../shared/play/make';
import { KINDS } from '../shared/play/kinds';
import { HULL_L, HULL_W, S } from '../shared/play/layout';
import { craterZone, DIVOT, LAKE_BLOBS, LOCATIONS, RIVERS, ROAD_LINKS } from '../shared/sim/shared/crater';
import { MAP_SIZE } from '../shared/sim/shared/constants';
import { NODE_INFO, type NodeType } from '../shared/sim/shared/mapgen';
import { OBS_COLOR, TERRAIN } from '../shared/sim/shared/map';
import { ZONES } from '../shared/sim/shared/zones';
import { hostile } from './bodies';
import { act } from './net';
import { ship, view } from './pose';
import { now } from './state';
import { box, C, edge, label, stroke, U } from './ui';
import { pieces } from './world';

/**
 * The maps in the cabin, drawn the way the old overhead game looked: square pixels of ground, blocky roofs, the ship in
 * the middle and everything hunting her around it. One is the ground close by, the other the whole Crater.
 */

const CHUNK = 32;
class Pen {
	private n = 0;
	private readonly all: Frame[] = [];
	constructor(private readonly f: Frame, private readonly z: number) {}
	start(): void {
		this.n = 0;
	}
	next(color: Color3): Frame {
		let k = this.all[this.n];
		if (!k) {
			k = box(this.f, new UDim2(), new UDim2());
			k.ZIndex = this.z;
			this.all.push(k);
		}
		this.n++;
		k.Visible = true;
		k.BackgroundColor3 = color;
		return k;
	}
	rect(x: number, y: number, w: number, h: number, color: Color3, turn = 0): Frame {
		const k = this.next(color);
		k.AnchorPoint = new Vector2(0.5, 0.5);
		k.Position = U(x, y);
		k.Size = U(w, h);
		k.Rotation = turn;
		return k;
	}
	line(x0: number, y0: number, x1: number, y1: number, w: number, color: Color3): void {
		stroke(this.next(color), x0, y0, x1, y1, w);
	}
	finish(): void {
		for (let i = this.n; i < this.all.size(); i++) this.all[i].Visible = false;
	}
}

/** The ground near the ship. `W` x `H` pixels showing `span` metres across. */
export class Tactical {
	readonly f: Frame;
	private readonly soil: Frame;
	private readonly cells: Frame[] = [];
	private readonly shades: string[] = [];
	private readonly roofs: Pen;
	private readonly marks: Pen;
	private readonly boat: Frame;
	private readonly note: TextLabel;
	private readonly nx: number;
	private readonly ny: number;
	private readonly px: number;
	private ox = -1;
	private oy = -1;
	private laid = 0;

	constructor(parent: Instance, pos: UDim2, private readonly W: number, private readonly H: number, private readonly span: number, click = false) {
		this.f = box(parent, pos, U(W, H), '#0d1a14');
		this.f.ClipsDescendants = true;
		edge(this.f);
		this.px = (W / span) * 8;
		this.nx = math.ceil(W / this.px) + 1;
		this.ny = math.ceil(H / this.px) + 1;
		this.soil = box(this.f, new UDim2(), U(this.nx * this.px, this.ny * this.px), '#0d1a14');
		for (let i = 0; i < this.nx * this.ny; i++) {
			const c = box(this.soil, U((i % this.nx) * this.px, i.idiv(this.nx) * this.px), U(math.ceil(this.px), math.ceil(this.px)), '#0d1a14');
			this.cells.push(c);
			this.shades.push('');
		}
		const roofs = box(this.f, new UDim2(), UDim2.fromScale(1, 1), C.bg, 1), marks = box(this.f, new UDim2(), UDim2.fromScale(1, 1), C.bg, 1);
		roofs.ZIndex = 2;
		marks.ZIndex = 3;
		this.roofs = new Pen(roofs, 2);
		this.marks = new Pen(marks, 3);
		this.boat = this.drawShip();
		const back = box(this.f, new UDim2(0, 0, 1, -22), new UDim2(1, 0, 0, 22), '#05080a', 0.25);
		back.ZIndex = 5;
		this.note = label(back, '', U(8, 0), new UDim2(1, -16, 1, 0), 13, C.cyan);
		this.note.ZIndex = 6;
		if (click) {
			const b = new Instance('TextButton');
			b.Size = UDim2.fromScale(1, 1);
			b.BackgroundTransparency = 1;
			b.Text = '';
			b.ZIndex = 7;
			b.Parent = this.f;
			b.InputBegan.Connect((i) => {
				if (i.UserInputType !== Enum.UserInputType.MouseButton1 && i.UserInputType !== Enum.UserInputType.Touch) return;
				// What's on the screen may be scaled: measure it there.
				const at = this.f.AbsolutePosition, big = this.f.AbsoluteSize, k = span / big.X;
				act('course', ship.x + (i.Position.X - at.X - big.X / 2) * k, ship.y + (i.Position.Y - at.Y - big.Y / 2) * k);
			});
		}
	}

	/** The Titan from above: tracks, hull, cabin, guns. */
	private drawShip(): Frame {
		const m = this.W / this.span, L = (HULL_L / S) * m, B = (HULL_W / S) * m;
		const b = box(this.f, UDim2.fromScale(0.5, 0.5), U(L, B), '#4a525c');
		b.AnchorPoint = new Vector2(0.5, 0.5);
		b.ZIndex = 4;
		const add = (x: number, y: number, w: number, h: number, c: string): void => {
			const k = box(b, UDim2.fromScale(x, y), UDim2.fromScale(w, h), c);
			k.ZIndex = 4;
		};
		for (let i = 0; i < 4; i++) for (const y of [-0.12, 0.98]) add(0.05 + i * 0.235, y, 0.19, 0.14, '#15181c');
		add(0, 0.04, 1, 0.05, '#ffab40');
		add(0, 0.91, 1, 0.05, '#ffab40');
		add(0.04, 0.42, 0.92, 0.16, '#5a636e');
		add(0.71, 0.26, 0.2, 0.48, '#2c333c');
		add(0.87, 0.3, 0.035, 0.4, '#9fd8ff');
		add(0.42, 0.34, 0.16, 0.32, '#6e7884');
		add(0.56, 0.44, 0.17, 0.04, '#1c1f24');
		add(0.56, 0.53, 0.17, 0.04, '#1c1f24');
		add(0.98, 0.1, 0.05, 0.8, '#7d8793');
		for (const y of [0.2, 0.68]) add(-0.03, y, 0.05, 0.12, '#ff7a2a');
		return b;
	}

	private lay(ox: number, oy: number): void {
		for (let j = 0; j < this.ny; j++) {
			for (let i = 0; i < this.nx; i++) {
				const wx = ox + i, wy = oy + j, cx = wx.idiv(4), cy = wy.idiv(4), p = pieces.get(cy * 65536 + cx);
				const n = j * this.nx + i;
				const c = p ? TERRAIN[p.g.ter[(wy % 4) * 4 + (wx % 4)]]?.color ?? '#6a5540' : '#0d1a14';
				// A checker of light and dark, like dithered ground.
				const key = `${c}${(wx + wy) % 2}`;
				if (this.shades[n] === key) continue;
				this.shades[n] = key;
				this.cells[n].BackgroundColor3 = shade(hex(c), (wx + wy) % 2 === 0 ? -0.06 : 0.02);
			}
		}
	}

	draw(dt: number): void {
		const m = this.W / this.span, L = ship.x - this.W / 2 / m, T = ship.y - this.H / 2 / m;
		const ox = math.floor(L / 8), oy = math.floor(T / 8);
		this.laid += dt;
		if (ox !== this.ox || oy !== this.oy || this.laid > 1) {
			this.ox = ox;
			this.oy = oy;
			this.laid = 0;
			this.lay(ox, oy);
		}
		this.soil.Position = U((ox * 8 - L) * m, (oy * 8 - T) * m);
		this.boat.Rotation = math.deg(ship.rot);
		const X = (x: number): number => (x - L) * m, Y = (y: number): number => (y - T) * m;
		const see = (x: number, y: number, r: number): boolean => x > L - r && y > T - r && x < L + this.W / m + r && y < T + this.H / m + r;
		const r = this.roofs;
		r.start();
		let n = 0;
		for (const [, p] of pieces) {
			if (!see(p.cx * CHUNK + 16, p.cy * CHUNK + 16, 30)) continue;
			for (const l of p.g.lots) {
				const x = X((l.x0 + l.x1) / 2), y = Y((l.y0 + l.y1) / 2), w = (l.x1 - l.x0) * m, h = (l.y1 - l.y0) * m;
				r.rect(x + 2, y + 2, w, h, hex('#14110f'));
				r.rect(x, y, w, h, hex(['#7a4a3a', '#5a6a5a', '#8a7a5a', '#5a5f68'][l.v % 4]));
				r.rect(x, y, w * 0.6, math.max(1, h * 0.12), hex('#2a2622'));
			}
			for (const b of p.g.blocks) {
				if (n > 260 || b.w * b.d < 5) continue;
				n++;
				r.rect(X(p.cx * CHUNK + b.x + b.w / 2), Y(p.cy * CHUNK + b.y + b.d / 2), b.w * m, b.d * m, hex(OBS_COLOR[b.obs] ?? '#6a6460'));
			}
		}
		r.finish();
		const k = this.marks;
		k.start();
		const s = now.s;
		if (s && s.course) {
			let px = ship.x, py = ship.y;
			for (const [x, y] of s.pts) {
				if (see(px, py, 300) || see(x, y, 300)) k.line(X(px), Y(py), X(x), Y(y), 3, hex(C.cyan));
				px = x;
				py = y;
			}
			if (see(s.course[0], s.course[1], 10)) k.rect(X(s.course[0]), Y(s.course[1]), 12, 12, hex(C.cyan), 45);
		}
		if (now.places) {
			for (const q of now.places.nodes) if (q.n > 0 && see(q.x, q.y, 5)) {
				k.rect(X(q.x), Y(q.y), 9, 9, hex('#0a0f14'), 45);
				k.rect(X(q.x), Y(q.y), 6, 6, hex(NODE_INFO[q.kind as NodeType]?.color ?? '#ffffff'), 45);
			}
			for (const q of now.places.sites) if (q.up && see(q.x, q.y, 5)) {
				k.rect(X(q.x), Y(q.y), 10, 10, hex('#0a0f14'));
				k.rect(X(q.x), Y(q.y), 6, 6, hex('#ffd740'));
			}
		}
		const to = view.to;
		if (to) {
			for (const e of to.bodies) {
				const x = to.x + e.x, y = to.y + e.y, kind = KINDS[e.kind] ?? '';
				if (!see(x, y, e.r)) continue;
				const foe = hostile(e.kind), w = math.clamp(e.r * 2 * m, 4, 60), big = e.r > 12;
				const col = kind === 'weak' ? '#ffd740' : foe ? (bit32.band(e.flags, 34) !== 0 ? '#ff80ab' : '#ff3d3d') : '#69f0ae';
				k.rect(X(x), Y(y), w + 2, (big ? w * 0.5 : w) + 2, hex('#1a0505'), math.deg(e.face));
				k.rect(X(x), Y(y), w, big ? w * 0.5 : w, hex(col), math.deg(e.face));
			}
		}
		k.finish();
		this.note.Text = s ? `${s.zone.upper()}   ${math.round(math.abs(ship.speed) * 3.6)} KM/H   ${s.near} CONTACTS${s.wave.phase === 'surge' ? '   HORDE ON US' : ''}` : '';
	}
}

/** The whole Crater, 140 km across. */
let grid: number[] | undefined;
const CELLS = 56;
/** Worked out once, a few rows a frame. */
export function survey(): void {
	if (grid) return;
	const g: number[] = [];
	for (let y = 0; y < CELLS; y++) {
		for (let x = 0; x < CELLS; x++) g.push(craterZone(((x + 0.5) / CELLS) * MAP_SIZE, ((y + 0.5) / CELLS) * MAP_SIZE));
		if (y % 4 === 3) task.wait();
	}
	grid = g;
}

const PLACE: Record<string, string> = { start: '#40c4ff', settlement: '#69f0ae', raider: '#ff5252', poi: '#ffd740' };

export class World {
	readonly f: Frame;
	private readonly marks: Pen;
	private readonly here: Frame;
	private inked = false;
	constructor(parent: Instance, pos: UDim2, private readonly W: number, click = false) {
		this.f = box(parent, pos, U(W, W), '#070b10');
		this.f.ClipsDescendants = true;
		edge(this.f);
		const m = box(this.f, new UDim2(), UDim2.fromScale(1, 1), C.bg, 1);
		m.ZIndex = 5;
		this.marks = new Pen(m, 5);
		this.here = box(this.f, new UDim2(), U(16, 8), '#ffffff');
		this.here.AnchorPoint = new Vector2(0.5, 0.5);
		this.here.ZIndex = 7;
		edge(this.here, '#0a0f14', 1);
		const nose = box(this.here, new UDim2(1, -5, 0, 0), new UDim2(0, 5, 1, 0), C.cyan);
		nose.ZIndex = 8;
		if (click) {
			const b = new Instance('TextButton');
			b.Size = UDim2.fromScale(1, 1);
			b.BackgroundTransparency = 1;
			b.Text = '';
			b.ZIndex = 9;
			b.Parent = this.f;
			b.InputBegan.Connect((i) => {
				if (i.UserInputType !== Enum.UserInputType.MouseButton1 && i.UserInputType !== Enum.UserInputType.Touch) return;
				let x = ((i.Position.X - this.f.AbsolutePosition.X) / this.f.AbsoluteSize.X) * MAP_SIZE, y = ((i.Position.Y - this.f.AbsolutePosition.Y) / this.f.AbsoluteSize.Y) * MAP_SIZE;
				// A click on a town means the town.
				for (const l of LOCATIONS) if (math.sqrt((l.x - x) ** 2 + (l.y - y) ** 2) < (14 / W) * MAP_SIZE) [x, y] = [l.x, l.y];
				act('course', x, y);
			});
		}
	}

	private ink(g: number[]): void {
		this.inked = true;
		const W = this.W, c = W / CELLS, done: boolean[] = [];
		// Runs of one zone become one rectangle; every other row a touch darker, so it still reads as pixels.
		for (let y = 0; y < CELLS; y++) {
			for (let x = 0; x < CELLS; x++) {
				const i = y * CELLS + x;
				if (done[i]) continue;
				let w = 1;
				while (x + w < CELLS && w < 12 && g[i + w] === g[i]) w++;
				for (let k = 0; k < w; k++) done[i + k] = true;
				const z = ZONES[g[i]];
				if (!z || z.key === 'edge') continue;
				box(this.f, U(math.floor(x * c), math.floor(y * c)), U(math.ceil(w * c), math.ceil(c)), '#000000').BackgroundColor3 = shade(hex(z.color), y % 2 === 0 ? -0.42 : -0.48);
			}
		}
		const line = (x0: number, y0: number, x1: number, y1: number, w: number, col: string, z: number): void => {
			const k = box(this.f, new UDim2(), new UDim2(), col);
			k.ZIndex = z;
			stroke(k, x0 * W, y0 * W, x1 * W, y1 * W, w);
		};
		for (const [x, y, rx, ry] of LAKE_BLOBS) {
			const k = box(this.f, UDim2.fromScale(x - rx, y - ry), UDim2.fromScale(rx * 2, ry * 2), '#153a4a');
			k.ZIndex = 2;
			const r = new Instance('UICorner');
			r.CornerRadius = new UDim(0.4, 0);
			r.Parent = k;
		}
		for (const r of RIVERS) for (let i = 1; i < r.size(); i++) line(r[i - 1][0], r[i - 1][1], r[i][0], r[i][1], 2, '#2f6f8a', 2);
		const pit = box(this.f, UDim2.fromScale(DIVOT.x / MAP_SIZE - 0.13, DIVOT.y / MAP_SIZE - 0.13), UDim2.fromScale(0.26, 0.26), '#14201a', 0.35);
		pit.ZIndex = 2;
		const round = new Instance('UICorner');
		round.CornerRadius = new UDim(0.5, 0);
		round.Parent = pit;
		edge(pit, '#6a6a5a', 3);
		for (const r of ROAD_LINKS) {
			let was: [number, number] | undefined;
			for (const q of r) {
				const l = typeIs(q, 'string') ? LOCATIONS.find((k) => k.id === q) : undefined;
				const at: [number, number] | undefined = typeIs(q, 'string') ? (l ? [l.x / MAP_SIZE, l.y / MAP_SIZE] : undefined) : q;
				if (was && at) line(was[0], was[1], at[0], at[1], 2, '#c8b48a', 3);
				was = at;
			}
		}
		for (const l of LOCATIONS) {
			const col = PLACE[l.type] ?? '#ffffff', x = (l.x / MAP_SIZE) * W, y = (l.y / MAP_SIZE) * W;
			const k = box(this.f, U(x - 5, y - 5), U(10, 10), col);
			k.ZIndex = 4;
			edge(k, '#0a0f14', 2);
			if (W < 400) continue;
			const t = label(this.f, l.name.upper(), U(x - 80, y + 6), U(160, 14), 11, '#ffffff');
			t.TextXAlignment = Enum.TextXAlignment.Center;
			t.TextStrokeTransparency = 0.2;
			t.ZIndex = 6;
		}
	}

	draw(): void {
		if (!grid) return;
		if (!this.inked) this.ink(grid);
		const W = this.W, m = W / MAP_SIZE, s = now.s, k = this.marks;
		this.here.Position = U(ship.x * m, ship.y * m);
		this.here.Rotation = math.deg(ship.rot);
		k.start();
		if (s) {
			let px = ship.x, py = ship.y;
			for (const [x, y] of s.pts) {
				k.line(px * m, py * m, x * m, y * m, 3, hex(C.cyan));
				px = x;
				py = y;
			}
			if (s.course) k.rect(s.course[0] * m, s.course[1] * m, 10, 10, hex(C.cyan), 45);
			if (s.mission.x !== undefined && s.mission.y !== undefined) {
				const p = 14 + math.sin(os.clock() * 5) * 3;
				k.rect(s.mission.x * m, s.mission.y * m, p, 3, hex(C.amber));
				k.rect(s.mission.x * m, s.mission.y * m, 3, p, hex(C.amber));
			}
		}
		k.finish();
	}
}
