import { hex, shade } from '../shared/play/make';
import { box, C, F, U } from './ui';

/** Drawing for the helm: brushed metal, screws, glass screens, and a canvas to draw a monitor's page on. */

/** The monitors' phosphor: bright, middling, faint, and the dark glass behind. */
export const P = { lit: '#8dffc4', mid: '#3fae7c', low: '#1c5a42', glass: '#04120d', amber: '#ffb84d', red: '#ff5a4a', cyan: '#5fe0f5', white: '#e6fff2' };

const rnd = (n: number): number => {
	const v = math.sin(n * 127.1) * 43758.5453;
	return v - math.floor(v);
};
export function round(f: GuiObject, r: number): void {
	const c = new Instance('UICorner');
	c.CornerRadius = new UDim(0, r);
	c.Parent = f;
}
/** From one colour to another across a box (degrees: 90 is top to bottom). */
export function fade(f: GuiObject, stops: [number, Color3][], turn = 90): void {
	const g = new Instance('UIGradient');
	g.Color = new ColorSequence(stops.map(([t, c]) => new ColorSequenceKeypoint(t, c)));
	g.Rotation = turn;
	g.Parent = f;
}

let plates = 0;
/** A plate of brushed gunmetal: fine uneven bands of grain, a lit top edge, a shaded foot, a few scratches. */
export function metal(parent: Instance, pos: UDim2, size: UDim2, color = '#39424c', z = 1): Frame {
	const f = box(parent, pos, size, '#ffffff');
	f.ZIndex = z;
	const base = hex(color), seed = ++plates * 31;
	const stops: [number, Color3][] = [];
	for (let i = 0; i < 16; i++) stops.push([i / 15, shade(base, 0.12 - (i / 15) * 0.38 + (rnd(seed + i) - 0.5) * 0.13)]);
	fade(f, stops, 90);
	const top = box(f, new UDim2(), new UDim2(1, 0, 0, 2), '#ffffff', 0.72), foot = box(f, new UDim2(0, 0, 1, -3), new UDim2(1, 0, 0, 3), '#000000', 0.45);
	top.ZIndex = 2;
	foot.ZIndex = 2;
	for (let i = 0; i < 5; i++) {
		const s = box(f, UDim2.fromScale(rnd(seed + i * 3 + 40) * 0.8, rnd(seed + i * 5 + 50)), new UDim2(0.04 + rnd(seed + i * 7) * 0.16, 0, 0, 1), i % 2 === 0 ? '#ffffff' : '#000000', 0.8);
		s.ZIndex = 2;
	}
	return f;
}
export function screw(parent: Instance, pos: UDim2, z = 3): void {
	const s = box(parent, pos, U(9, 9), '#59636e');
	s.ZIndex = z;
	round(s, 5);
	const e = new Instance('UIStroke');
	e.Color = hex('#12161a');
	e.Thickness = 1;
	e.Parent = s;
	const l = box(s, UDim2.fromScale(0.5, 0.5), U(7, 1), '#12161a');
	l.AnchorPoint = new Vector2(0.5, 0.5);
	l.Rotation = rnd(pos.X.Offset * 7 + pos.Y.Offset * 13 + pos.X.Scale * 5 + pos.Y.Scale * 3) * 180;
	l.ZIndex = z;
}
/** Yellow and black warning stripes. */
export function hazard(parent: Instance, pos: UDim2, size: UDim2, n: number, z = 3): void {
	const f = box(parent, pos, size, '#c99a2e');
	f.ClipsDescendants = true;
	f.ZIndex = z;
	for (let i = 0; i <= n; i++) {
		// (Roblox doesn't clip anything turned, so the slant is two steps.)
		const s = box(f, UDim2.fromScale(i / n, 0), new UDim2(0.5 / n, 0, 0.5, 0), '#15181b');
		box(f, new UDim2(i / n, -2, 0.5, 0), new UDim2(0.5 / n, 0, 0.5, 0), '#15181b').ZIndex = z;
		s.ZIndex = z;
	}
}

/** Dark glass set in a frame: a soft glow in the middle, scan lines and a glare. Draw on `inner`. */
export function crt(parent: Instance, pos: UDim2, size: UDim2, tall: number, z = 3): { f: Frame; inner: Frame } {
	const f = box(parent, pos, size, '#0b0e11');
	f.ZIndex = z;
	round(f, 10);
	const e = new Instance('UIStroke');
	e.Color = hex('#0a0c0e');
	e.Thickness = 3;
	e.Parent = f;
	const inner = box(f, U(5, 5), new UDim2(1, -10, 1, -10), '#ffffff');
	inner.ClipsDescendants = true;
	inner.ZIndex = z;
	round(inner, 7);
	fade(inner, [[0, hex('#04110c')], [0.45, hex('#0a2a1e')], [1, hex('#030c09')]], 90);
	const lines = box(inner, new UDim2(), UDim2.fromScale(1, 1), '#000000', 1);
	lines.ZIndex = 20;
	for (let y = 0; y < tall; y += 4) box(lines, U(0, y), new UDim2(1, 0, 0, 1), '#000000', 0.72).ZIndex = 20;
	const glare = box(inner, new UDim2(), UDim2.fromScale(1, 0.4), '#ffffff', 0);
	glare.ZIndex = 21;
	round(glare, 7);
	const g = new Instance('UIGradient');
	g.Transparency = new NumberSequence([new NumberSequenceKeypoint(0, 0.9), new NumberSequenceKeypoint(0.45, 0.965), new NumberSequenceKeypoint(1, 1)]);
	g.Rotation = 68;
	g.Parent = glare;
	return { f, inner };
}

export type Side = 'left' | 'right' | 'center';
/** A page's worth of boxes, discs and words, used again every time it's drawn. */
export class Canvas {
	private readonly boxes: Frame[] = [];
	private readonly discs: Frame[] = [];
	private readonly words: TextLabel[] = [];
	private nb = 0;
	private nd = 0;
	private nw = 0;
	readonly f: Frame;
	constructor(parent: Instance, pos: UDim2, size: UDim2, z = 4) {
		this.f = box(parent, pos, size, '#000000', 1);
		this.f.ZIndex = z;
	}
	start(): void {
		this.nb = 0;
		this.nd = 0;
		this.nw = 0;
	}
	finish(): void {
		for (let i = this.nb; i < this.boxes.size(); i++) this.boxes[i].Visible = false;
		for (let i = this.nd; i < this.discs.size(); i++) this.discs[i].Visible = false;
		for (let i = this.nw; i < this.words.size(); i++) this.words[i].Visible = false;
	}
	rect(x: number, y: number, w: number, h: number, color: string, see = 0, turn = 0): Frame {
		let k = this.boxes[this.nb];
		if (!k) {
			k = box(this.f, new UDim2(), new UDim2());
			k.ZIndex = 5;
			this.boxes.push(k);
		}
		this.nb++;
		k.Visible = true;
		k.AnchorPoint = turn === 0 ? new Vector2() : new Vector2(0.5, 0.5);
		k.Position = U(x, y);
		k.Size = U(w, h);
		k.Rotation = turn;
		k.BackgroundColor3 = hex(color);
		k.BackgroundTransparency = see;
		return k;
	}
	/** A round face with a rim. */
	disc(x: number, y: number, r: number, color: string, rim: string, see = 0): void {
		let k = this.discs[this.nd];
		if (!k) {
			k = box(this.f, new UDim2(), new UDim2());
			k.ZIndex = 4;
			k.AnchorPoint = new Vector2(0.5, 0.5);
			const c = new Instance('UICorner');
			c.CornerRadius = new UDim(0.5, 0);
			c.Parent = k;
			const s = new Instance('UIStroke');
			s.Thickness = 1;
			s.Parent = k;
			this.discs.push(k);
		}
		this.nd++;
		k.Visible = true;
		k.Position = U(x, y);
		k.Size = U(r * 2, r * 2);
		k.BackgroundColor3 = hex(color);
		k.BackgroundTransparency = see;
		(k.FindFirstChildOfClass('UIStroke') as UIStroke).Color = hex(rim);
	}
	line(x0: number, y0: number, x1: number, y1: number, w: number, color: string, see = 0): void {
		const dx = x1 - x0, dy = y1 - y0;
		// (A turn of exactly 0 would hang it by its corner.)
		this.rect((x0 + x1) / 2, (y0 + y1) / 2, math.sqrt(dx * dx + dy * dy) + w * 0.5, w, color, see, math.deg(math.atan2(dy, dx)) + 0.001);
	}
	text(s: string, x: number, y: number, px: number, color: string = P.lit, side: Side = 'left', title = false): void {
		let k = this.words[this.nw];
		if (!k) {
			k = new Instance('TextLabel');
			k.BackgroundTransparency = 1;
			k.BorderSizePixel = 0;
			k.TextYAlignment = Enum.TextYAlignment.Top;
			k.ZIndex = 6;
			k.Parent = this.f;
			this.words.push(k);
		}
		this.nw++;
		k.Visible = true;
		k.Text = s;
		k.TextSize = px;
		k.Font = title ? F.title : F.body;
		k.TextColor3 = hex(color);
		k.Size = U(400, px + 2);
		k.Position = U(side === 'left' ? x : side === 'right' ? x - 400 : x - 200, y);
		k.TextXAlignment = side === 'left' ? Enum.TextXAlignment.Left : side === 'right' ? Enum.TextXAlignment.Right : Enum.TextXAlignment.Center;
	}
	/** A bar in cells, like the ammo counters of old. */
	cells(x: number, y: number, w: number, h: number, v: number, color: string, n = 10): void {
		const c = w / n, on = math.ceil(math.clamp(v, 0, 1) * n - 0.02);
		for (let i = 0; i < n; i++) this.rect(math.floor(x + i * c), y, math.max(1, math.floor(c) - 2), h, i < on ? color : P.low, i < on ? 0 : 0.6);
	}
	/** Name on the left, value on the right, a bar of cells under them. */
	row(name: string, value: string, v: number, color: string, x: number, y: number, w: number, px = 12, n = 12): void {
		this.text(name, x, y, px, P.mid);
		this.text(value, x + w, y, px, color, 'right');
		this.cells(x, y + px + 3, w, math.max(4, px * 0.45), v, color, n);
	}
	/** A round gauge: the needle swings from lower left to lower right; from `red` on it's red. */
	dial(x: number, y: number, r: number, v: number, name: string, value: string, red = 2): void {
		this.disc(x, y, r, '#061a13', P.mid);
		for (let i = 0; i <= 10; i++) {
			const a = math.rad(135 + i * 27), k = i % 5 === 0 ? 0.72 : 0.82, c = math.cos(a), s = math.sin(a);
			this.line(x + c * r * k, y + s * r * k, x + c * r * 0.94, y + s * r * 0.94, i % 5 === 0 ? 2 : 1, i / 10 >= red ? P.red : P.mid);
		}
		const a = math.rad(135 + math.clamp(v, 0, 1.04) * 270), hot = v >= red;
		this.line(x - math.cos(a) * r * 0.14, y - math.sin(a) * r * 0.14, x + math.cos(a) * r * 0.76, y + math.sin(a) * r * 0.76, 2, hot ? P.red : P.amber);
		this.rect(x - 2, y - 2, 5, 5, P.white);
		const px = math.max(10, math.floor(r * 0.3));
		this.text(value, x, y + r * 0.34, px, hot ? P.red : P.white, 'center');
		this.text(name, x, y + r * 1.06, math.max(10, math.floor(r * 0.26)), P.mid, 'center');
	}
	/** A line through a run of numbers. */
	graph(x: number, y: number, w: number, h: number, all: number[], lo: number, hi: number, color: string): void {
		for (let i = 0; i <= 2; i++) this.rect(x, y + (h / 2) * i, w, 1, P.low, 0.4);
		const n = all.size();
		if (n < 2) return;
		const Y = (v: number): number => y + h - math.clamp((v - lo) / math.max(0.001, hi - lo), 0, 1) * h;
		for (let i = 1; i < n; i++) this.line(x + ((i - 1) / (n - 1)) * w, Y(all[i - 1]), x + (i / (n - 1)) * w, Y(all[i]), 2, color);
	}
}

/** Green when it's well, through amber, to red. */
export const health = (v: number): string => (v > 0.8 ? P.lit : v > 0.6 ? '#c6f05a' : v > 0.35 ? P.amber : v > 0.1 ? '#ff8a3a' : P.red);
export const pct = (v: number): string => `${math.floor(math.clamp(v, 0, 9.99) * 100 + 0.5)}%`;
export const EDGE = C.edge;
