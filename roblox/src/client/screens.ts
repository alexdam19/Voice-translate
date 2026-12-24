import { Players, Workspace } from '@rbxts/services';
import { hex } from '../shared/play/make';
import { COMPANIONS, RANKS } from '../shared/play/rank';
import { MODULES, TITAN_DECK_INFO } from '../shared/sim/game/defs';
import { survey, Tactical, World } from './map';
import { now, type Base, type State } from './state';
import { bar, box, button, C, clearKids, edge, label, room, root, U, type Bar } from './ui';

/** The screens on the cabin's console and back wall, and the full-size map (M, or the chart table). */

const PPS = 50;
function glass(name: string): { g: SurfaceGui; w: number; h: number } | undefined {
	const p = Workspace.WaitForChild('Titan', 30)?.WaitForChild('Cabin', 10)?.WaitForChild(name, 10) as BasePart | undefined;
	if (!p) return undefined;
	const g = new Instance('SurfaceGui');
	g.Name = name;
	g.Adornee = p;
	g.Face = Enum.NormalId.Front;
	g.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud;
	g.PixelsPerStud = PPS;
	g.LightInfluence = 0;
	g.Brightness = 1.4;
	g.MaxDistance = 140;
	g.ResetOnSpawn = false;
	g.Parent = Players.LocalPlayer.WaitForChild('PlayerGui');
	return { g, w: p.Size.X * PPS, h: p.Size.Y * PPS };
}

let tac: Tactical | undefined, world: World | undefined;
let goal: TextLabel | undefined, goalText: TextLabel | undefined, towns: Frame | undefined;
const dials: Record<string, Bar> = {};
let big: TextLabel | undefined, note: TextLabel | undefined, rankF: Frame | undefined, aboard: Frame | undefined;
let rankAt = -1;

export function build(): void {
	const a = glass('Tactical');
	if (a) tac = new Tactical(a.g, new UDim2(), a.w, a.h, 330);
	const b = glass('World');
	if (b) {
		box(b.g, new UDim2(), UDim2.fromScale(1, 1), C.bg);
		world = new World(b.g, new UDim2(), b.h);
		goal = label(b.g, '', U(b.h + 20, 10), U(b.w - b.h - 34, 54), 24, C.amber, true);
		goal.TextWrapped = true;
		goalText = label(b.g, '', U(b.h + 20, 72), U(b.w - b.h - 34, b.h - 80), 20);
		goalText.TextWrapped = true;
		goalText.TextYAlignment = Enum.TextYAlignment.Top;
	}
	const c = glass('Gauges');
	if (c) {
		box(c.g, new UDim2(), UDim2.fromScale(1, 1), C.bg);
		big = label(c.g, '', U(14, 6), U(240, 70), 58, C.cyan, true);
		note = label(c.g, '', U(14, 78), U(c.w - 28, 24), 18, C.amber);
		const at: [string, string, string][] = [['hull', 'HULL', '#d84a3a'], ['fuel', 'FUEL', '#c8963c'], ['water', 'WATER', '#2f8fd0'], ['heat', 'HEAT', '#ff7a2a']];
		at.forEach(([k, n, col], i) => {
			dials[k] = bar(c.g, U(14 + (i % 2) * (c.w / 2 - 4), 110 + i.idiv(2) * 32), U(c.w / 2 - 24, 24), col, n);
		});
	}
	const d = glass('Rank');
	if (d) rankF = box(d.g, new UDim2(), UDim2.fromScale(1, 1), C.bg);
	const e = glass('Aboard');
	if (e) aboard = box(e.g, new UDim2(), UDim2.fromScale(1, 1), C.bg);
}

/* ---------------- the big map ---------------- */
const full = box(root, UDim2.fromScale(0.5, 0.5), U(940, 640), C.bg, 0.03);
full.AnchorPoint = new Vector2(0.5, 0.5);
full.Visible = false;
full.ZIndex = 22;
edge(full, C.cyan);
const fit = new Instance('UIScale');
fit.Parent = full;
const modal = new Instance('TextButton');
modal.Modal = true;
modal.Text = '';
modal.BackgroundTransparency = 1;
modal.Size = U(0, 0);
modal.Parent = full;
const mapTitle = label(full, 'CHART TABLE', U(16, 8), U(300, 26), 20, C.amber, true);
let near: Tactical | undefined, far: World | undefined;
let showing: 'near' | 'far' = 'far';
let clearCourse: () => void = () => {};
export function setClear(f: () => void): void {
	clearCourse = f;
}
button(full, 'THE CRATER', U(330, 8), U(120, 26), () => pick('far'));
button(full, 'NEARBY', U(458, 8), U(120, 26), () => pick('near'));
button(full, 'CLEAR COURSE', U(586, 8), U(130, 26), () => clearCourse(), C.amber);
button(full, 'CLOSE', U(848, 8), U(80, 26), () => close(), C.red);
towns = box(full, U(640, 44), U(288, 584), C.panel, 0.2);
edge(towns, C.edge, 1);

function pick(w: 'near' | 'far'): void {
	showing = w;
	if (w === 'near' && !near) near = new Tactical(full, U(12, 44), 916, 584, 620, true);
	if (w === 'far' && !far) far = new World(full, U(12, 44), 584, true);
	if (near) near.f.Visible = w === 'near';
	if (far) far.f.Visible = w === 'far';
	towns!.Visible = w === 'far';
	mapTitle.Text = 'CHART TABLE';
	list();
}
export const mapOpen = (): boolean => full.Visible && !lent;
let closed: () => void = () => {};
/** Told when the map's own CLOSE is pressed. */
export function setClosed(f: () => void): void {
	closed = f;
}
/** The map on somebody else's glass (`w` x `h` across), or put away again. */
let lent = false;
export function embed(into?: Frame, w = 0, h = 0): void {
	if (!into && !lent) return;
	lent = into !== undefined;
	full.Parent = into ?? root;
	full.Visible = lent;
	if (!lent) return;
	fit.Scale = math.min(1.4, w / 940, h / 640);
	pick(showing);
}
export function close(): void {
	const was = lent;
	full.Visible = false;
	if (was) closed();
}
export function open(): void {
	if (full.Visible) return close();
	if (lent) return;
	const v = room();
	fit.Scale = math.min(1, (v.X - 20) / 940, (v.Y - 20) / 640);
	full.Visible = true;
	pick(showing);
}
export let course: (x: number, y: number) => void = () => {};
export function setCourse(f: (x: number, y: number) => void): void {
	course = f;
}

/** Everywhere there is to go, nearest first. */
function list(): void {
	if (!towns || !full.Visible) return;
	clearKids(towns);
	const s = now.s, p = now.places;
	if (!s || !p) return;
	label(towns, 'SET A COURSE', U(10, 6), U(268, 20), 15, C.amber, true);
	let y = 32;
	const add = (name: string, x: number, wy: number, col: string): void => {
		if (y > 545) return;
		const km = math.floor(math.sqrt((x - s.x) ** 2 + (wy - s.y) ** 2) / 100) / 10;
		const b = button(towns!, `${name}   ${km} km`, U(10, y), U(268, 30), () => course(x, wy), col, 12);
		b.TextXAlignment = Enum.TextXAlignment.Center;
		y += 36;
	};
	if (s.mission.x !== undefined && s.mission.y !== undefined) add(`MISSION: ${s.mission.title}`, s.mission.x, s.mission.y, C.amber);
	const all = [...p.places];
	const d = (q: { x: number; y: number }): number => (q.x - s.x) ** 2 + (q.y - s.y) ** 2;
	all.sort((a, b) => d(a) < d(b));
	for (const q of all) add(q.name, q.x, q.y, q.kind === 'settlement' || q.kind === 'hangar' ? C.green : C.red);
}

/* ---------------- keeping them current ---------------- */

export function state(s: State): void {
	if (goal) goal.Text = s.mission.title.upper();
	if (goalText) goalText.Text = s.course && s.cue ? `${s.cue.text}\n\n${s.mission.text}` : s.mission.text;
	if (big) big.Text = `${math.floor(math.abs(s.speed) * 3.6)}`;
	if (note) note.Text = `KM/H   LEVER ${math.floor(s.lever * 100)}%   ${s.helm !== '' ? `HELM: ${s.helm}` : s.course ? 'AUTOPILOT' : 'NOBODY AT THE HELM'}`;
	dials.hull?.set(s.hp / math.max(1, s.maxHp), 'HULL');
	dials.fuel?.set(s.fuel, 'FUEL');
	dials.water?.set(s.water, 'WATER');
	dials.heat?.set(s.heat, s.over ? 'OVERHEAT' : 'HEAT');
	if (rankF && rankAt !== s.score) {
		rankAt = s.score;
		clearKids(rankF);
		label(rankF, `RANK ${s.rank + 1}: ${RANKS[s.rank].name.upper()}`, U(20, 12), U(860, 40), 34, C.amber, true);
		const b = bar(rankF, U(20, 62), U(860, 34), C.amber, '');
		b.set(s.need !== undefined ? (s.score - s.from) / math.max(1, s.need - s.from) : 1, s.need !== undefined ? `RATING ${s.score} OF ${s.need}` : `RATING ${s.score}`);
		RANKS.forEach((r, i) => {
			const c = r.companion !== undefined ? COMPANIONS[r.companion] : undefined, x = 20 + (i % 5) * 174, y = 112 + i.idiv(5) * 142, got = i <= s.rank;
			const f = box(rankF, U(x, y), U(164, 132), got ? '#17303a' : '#10161c');
			edge(f, got ? C.cyan : '#2a3238');
			const face = box(f, U(57, 12), U(50, 50), got && c ? c.color : '#20282e');
			if (got && c) for (const k of [10, 30]) box(face, U(k, 16), U(10, 10), c.accent);
			const n = label(f, got && c ? c.name.upper() : '?', U(4, 66), U(156, 24), 20, got ? '#ffffff' : C.dim, true);
			n.TextXAlignment = Enum.TextXAlignment.Center;
			const q = label(f, r.name, U(4, 94), U(156, 30), 15, got ? C.cyan : C.dim);
			q.TextXAlignment = Enum.TextXAlignment.Center;
			q.TextWrapped = true;
		});
	}
}

/** The Titan in section on the back wall: every deck and what's in it. */
export function base(b: Base): void {
	if (!aboard) return;
	clearKids(aboard);
	label(aboard, 'ABOARD', U(20, 6), U(400, 34), 28, C.cyan, true);
	const W = 700, X = 180, H = 40;
	for (let d = 0; d <= 7; d++) {
		const y = 48 + d * (H + 3), open = b.open[d];
		label(aboard, d === 0 ? 'ROOF' : TITAN_DECK_INFO[d].name.upper(), U(10, y), U(166, H), 14, open ? C.text : C.dim).TextWrapped = true;
		const f = box(aboard, U(X, y), U(W, H), open ? '#16242e' : '#0d1216');
		edge(f, open ? C.edge : '#1c242a', 1);
		if (!open) label(f, 'SEALED: UPGRADE THE COMMAND BRIDGE', U(12, 0), U(W - 20, H), 16, C.dim);
		for (const r of b.rooms) {
			if (r.deck !== d) continue;
			const m = MODULES[r.key];
			if (!m) continue;
			const k = box(f, UDim2.fromScale(1 - (r.cy + m.h) / 38, 0.06 + (r.cx / 18) * 0.88), UDim2.fromScale(m.h / 38 - 0.004, (m.w / 18) * 0.88 - 0.03), r.gun !== undefined ? '#ff7043' : r.lvl >= 3 ? '#ffd740' : '#40d0e8', r.built ? 0 : 0.6);
			k.BackgroundColor3 = k.BackgroundColor3.Lerp(hex('#000000'), 0.15);
		}
	}
}

let slow = 0, quick = 0;
export function tick(dt: number): void {
	quick += dt;
	if (quick < 0.1) return;
	const d = quick;
	quick = 0;
	if (full.Visible) {
		if (showing === 'near') near?.draw(d);
		else far?.draw();
	}
	// The console's own maps, while you're up here to see them.
	const cam = Workspace.CurrentCamera;
	if (cam && cam.CFrame.Position.sub(new Vector3(100, 95, 0)).Magnitude < 70 && !full.Visible) {
		tac?.draw(d);
		slow += d;
		if (slow > 0.5) {
			slow = 0;
			world?.draw();
		}
	}
}
export const ready = (): void => {
	survey();
	list();
};
