import { UserInputService } from '@rbxts/services';
import { hex } from '../shared/play/make';
import { RANKS } from '../shared/play/rank';
import { act } from './net';
import type { State } from './state';
import { bar, box, button, C, clearKids, edge, label, root, U } from './ui';

/** The little that's always on screen: the ship's health, where to go, the cards, the radio, and what just happened. */

export const touch = UserInputService.TouchEnabled && !UserInputService.MouseEnabled;

/* ---------------- bottom left: the ship ---------------- */
const vit = box(root, new UDim2(0, 14, 1, -112), U(236, 98), C.bg, 0.35);
edge(vit, C.edge, 1);
const hull = bar(vit, U(8, 8), U(220, 18), '#d84a3a', 'HULL');
const shield = bar(vit, U(8, 29), U(220, 12), '#2f8fd0', 'SHIELD');
const fuel = bar(vit, U(8, 44), U(220, 12), '#c8963c', 'FUEL');
const speedT = label(vit, '', U(8, 60), U(220, 18), 15, C.cyan);
const where = label(vit, '', U(8, 78), U(220, 16), 12, C.dim);

/* ---------------- top: where to go, what's coming ---------------- */
const goal = box(root, new UDim2(0.5, 0, 0, 10), U(460, 46), C.bg, 0.4);
goal.AnchorPoint = new Vector2(0.5, 0);
edge(goal, C.edge, 1);
const goalT = label(goal, '', U(8, 4), new UDim2(1, -16, 0, 18), 14, C.amber);
goalT.TextXAlignment = Enum.TextXAlignment.Center;
goalT.TextTruncate = Enum.TextTruncate.AtEnd;
const goalD = label(goal, '', U(8, 23), new UDim2(1, -16, 0, 18), 12, C.text);
goalD.TextXAlignment = Enum.TextXAlignment.Center;
const alarm = label(root, '', new UDim2(0.5, -300, 0, 62), U(600, 26), 20, C.red, true);
alarm.TextXAlignment = Enum.TextXAlignment.Center;
alarm.TextStrokeTransparency = 0.3;

/* ---------------- top right: the rank to reach ---------------- */
const rk = box(root, new UDim2(1, -250, 0, 10), U(236, 46), C.bg, 0.4);
edge(rk, C.edge, 1);
const rkT = label(rk, '', U(8, 3), U(220, 16), 13, C.amber);
const rkB = bar(rk, U(8, 22), U(220, 16), C.amber, '');

/* ---------------- cards ---------------- */
const cards = box(root, new UDim2(0.5, -230, 1, -76), U(460, 62), C.bg, 1);
const slots: { f: TextButton; name: TextLabel; cost: TextLabel }[] = [];
export let onCard: (i: number) => void = () => {};
export function setOnCard(f: (i: number) => void): void {
	onCard = f;
}
for (let i = 0; i < 4; i++) {
	const f = button(cards, '', U(i * 116, 0), U(110, 46), () => onCard(i), C.edge);
	const name = label(f, '', U(6, 14), new UDim2(1, -12, 1, -14), 12, C.text);
	name.TextWrapped = true;
	const cost = label(f, '', U(6, 1), new UDim2(1, -12, 0, 14), 11, C.amber);
	slots.push({ f, name, cost });
}
const nrg = bar(cards, U(0, 50), U(458, 10), '#8a5ad8', '');

/* ---------------- the radio ---------------- */
const rad = box(root, new UDim2(0, 14, 1, -214), U(420, 92), C.bg, 0.25);
rad.Visible = false;
const radE = edge(rad, C.cyan, 2);
const radN = label(rad, '', U(12, 6), new UDim2(1, -90, 0, 18), 14, C.cyan, true);
const radT = label(rad, '', U(12, 26), new UDim2(1, -24, 1, -32), 13);
radT.TextWrapped = true;
radT.TextYAlignment = Enum.TextYAlignment.Top;
button(rad, touch ? 'NEXT' : 'NEXT [N]', new UDim2(1, -76, 0, 5), U(68, 20), () => act('skip'), C.dim, 11);

/* ---------------- toasts ---------------- */
const toasts: { t: TextLabel; at: number }[] = [];
export function toast(text: string, color: string): void {
	const t = label(root, text, touch ? U(14, 66) : new UDim2(1, -374, 0, 66), U(360, 20), 13, color);
	// On a phone the right-hand side is all buttons.
	t.TextXAlignment = touch ? Enum.TextXAlignment.Left : Enum.TextXAlignment.Right;
	t.TextStrokeTransparency = 0.35;
	t.TextWrapped = true;
	t.AutomaticSize = Enum.AutomaticSize.Y;
	toasts.push({ t, at: os.clock() });
	while (toasts.size() > 6) toasts.shift()!.t.Destroy();
}

/* ---------------- big news ---------------- */
const news = box(root, new UDim2(0.5, -260, 0.2, 0), U(520, 96), C.bg, 0.15);
news.Visible = false;
news.ZIndex = 15;
const newsE = edge(news, C.amber, 3);
const newsA = label(news, '', U(12, 12), new UDim2(1, -24, 0, 30), 24, C.amber, true);
const newsB = label(news, '', U(12, 46), new UDim2(1, -24, 0, 42), 14);
newsA.TextXAlignment = Enum.TextXAlignment.Center;
newsB.TextXAlignment = Enum.TextXAlignment.Center;
newsB.TextWrapped = true;
let newsT = 0;
export function headline(a: string, b: string, color = C.amber): void {
	newsA.Text = a;
	newsB.Text = b;
	newsA.TextColor3 = hex(color);
	newsE.Color = hex(color);
	news.Visible = true;
	newsT = 6;
}

/* ---------------- pick one ---------------- */
let docked: number | undefined;
const pickF = box(root, UDim2.fromScale(0.5, 0.42), U(700, 190), C.bg, 0.08);
pickF.AnchorPoint = new Vector2(0.5, 0.5);
pickF.Visible = false;
pickF.ZIndex = 18;
edge(pickF, C.amber, 2);
export const asked = { id: 0, n: 0 };
export interface Offer {
	id: number;
	title: string;
	options: { name: string; what: string }[];
}
/** The offer on the table, and how it's laid out: big in the middle, or a strip along the foot of the helm's glass. */
let last: Offer | undefined;
function lay(): void {
	const at = docked !== undefined;
	news.Position = at ? new UDim2(0.5, -230, 0, 196) : new UDim2(0.5, -260, 0.2, 0);
	news.Size = at ? U(460, 78) : U(520, 96);
	pickF.AnchorPoint = new Vector2(0.5, at ? 1 : 0.5);
	pickF.Position = at ? new UDim2(0.5, 0, 1, touch ? -240 : -238) : UDim2.fromScale(0.5, 0.42);
	pickF.Size = at ? new UDim2(1, touch ? -870 : -(docked! * 2) - 60, 0, touch ? 118 : 96) : U(700, 190);
}
export function offer(o?: Offer): void {
	last = o;
	lay();
	const small = docked !== undefined;
	clearKids(pickF);
	pickF.Visible = o !== undefined;
	asked.id = o ? o.id : 0;
	asked.n = o ? o.options.size() : 0;
	if (!o) return;
	const t = label(pickF, o.title, U(0, small ? 3 : 8), new UDim2(1, 0, 0, small ? 18 : 24), small ? 13 : 18, C.amber, true);
	t.TextXAlignment = Enum.TextXAlignment.Center;
	const w = 1 / o.options.size();
	o.options.forEach((k, i) => {
		const b = button(pickF, '', new UDim2(w * i, small ? 6 : 10, 0, small ? 24 : 40), new UDim2(w, small ? -12 : -20, 1, small ? -30 : -52), () => act('pick', o.id, i), C.cyan);
		const n = label(b, `${touch ? '' : `[${i + 6}] `}${k.name}`, U(8, small ? 2 : 8), new UDim2(1, -16, 0, small ? 18 : 36), small ? 13 : 15, C.cyan);
		n.TextWrapped = true;
		const d = label(b, k.what, U(8, small ? 20 : 48), new UDim2(1, -16, 1, small ? -22 : -54), small ? 11 : 12);
		d.TextWrapped = true;
		d.TextYAlignment = Enum.TextYAlignment.Top;
	});
}

/* ---------------- what the keys do, where you are ---------------- */
const keys = label(root, '', new UDim2(1, -234, 1, -64), U(220, 54), 12, C.dim);
keys.TextWrapped = true;
keys.TextYAlignment = Enum.TextYAlignment.Bottom;
keys.TextXAlignment = Enum.TextXAlignment.Right;
keys.TextStrokeTransparency = 0.6;
export function setKeys(t: string): void {
	keys.Text = touch ? '' : t;
}

const far = (m: number): string => (m > 950 ? `${math.floor(m / 100) / 10} KM` : `${math.floor(m)} M`);

export function show(s: State): void {
	hull.set(s.hp / math.max(1, s.maxHp), `HULL ${math.floor(s.hp)}/${math.floor(s.maxHp)}`);
	shield.f.Visible = s.maxShield > 0;
	shield.set(s.shield / math.max(1, s.maxShield), 'SHIELD');
	fuel.set(s.fuel, `FUEL ${math.floor(s.fuel * 100)}%`);
	speedT.Text = `${math.floor(math.abs(s.speed) * 3.6)} KM/H${s.lever !== 0 ? `  LEVER ${math.floor(s.lever * 100)}%` : ''}${s.od > 0 ? `  OD ${s.od}` : ''}${s.over ? '  OVERHEAT' : ''}`;
	where.Text = `${s.zone}${s.fires > 0 ? `   ${s.fires} FIRES` : ''}`;
	goalT.Text = s.mission.title.upper();
	const d = s.mission.x !== undefined && s.mission.y !== undefined ? math.sqrt((s.mission.x - s.x) ** 2 + (s.mission.y - s.y) ** 2) : undefined;
	goalD.Text = s.course && s.cue ? `${s.cue.text}   ${far(s.cue.left)} LEFT` : s.gate !== undefined ? (s.gate === 'exit' ? 'Drive at the gate, or ask for clearance from the helm (G)' : 'Ask for clearance at the gate (G)') : d !== undefined ? `${far(d)} away. Set a course on the map${touch ? '' : ' (M)'}` : '';
	alarm.Text = s.dead ? `HULL LOST. BACK ON THE ROAD IN ${math.ceil(s.back)}` : s.wave.phase === 'surge' ? (s.wave.dead ? 'DEAD WAVE. OUTRUN IT' : `HORDE ${s.wave.n}. MAN THE GUNS`) : s.wave.phase === 'warning' ? `HORDE INCOMING IN ${math.ceil(s.wave.t)}` : s.storm === 'active' ? 'STORM' : '';
	rkT.Text = `RANK ${s.rank + 1}  ${RANKS[s.rank].name.upper()}`;
	rkB.set(s.need !== undefined ? (s.score - s.from) / math.max(1, s.need - s.from) : 1, s.next ? `${s.score}/${s.need}  NEXT: ${s.next.pal.upper()}` : 'TOP RANK');
	for (let i = 0; i < slots.size(); i++) {
		const c = s.hand[i], k = slots[i];
		k.f.Visible = c !== undefined;
		if (!c) continue;
		k.name.Text = c.name;
		k.cost.Text = `${touch ? '' : `[${i + 1}]  `}${c.cost} ENERGY`;
		k.name.TextColor3 = hex(s.energy >= c.cost ? C.text : C.dim);
	}
	nrg.set(s.energy / math.max(1, s.maxE), '');
	const r = s.radio;
	rad.Visible = r !== undefined && docked === undefined;
	if (r) {
		radN.Text = r.who.upper();
		radN.TextColor3 = hex(r.color);
		radE.Color = hex(r.color);
		radT.Text = r.text;
	}
}

/** At the helm the cockpit shows all this instead; only the toasts and big news stay, starting `x` in from the left. */
/** Whether a page is over the glass: then only the newest word shows, at its foot. */
export const busy = { on: false };
export function dock(x?: number): void {
	docked = x;
	for (const f of [vit, goal, alarm, rk, cards, keys]) f.Visible = x === undefined;
	if (x !== undefined) rad.Visible = false;
	offer(last);
}

export function tick(dt: number): void {
	const t = os.clock();
	for (let i = toasts.size() - 1; i >= 0; i--) {
		if (t - toasts[i].at < 7) continue;
		toasts[i].t.Destroy();
		toasts.remove(i);
	}
	let y = 66;
	const skip = docked !== undefined ? toasts.size() - (busy.on ? 1 : 3) : 0;
	for (const [i, k] of ipairs(toasts)) {
		// Three at most over the helm's glass.
		k.t.Visible = i > skip;
		if (i <= skip) continue;
		k.t.TextXAlignment = touch || docked !== undefined ? Enum.TextXAlignment.Left : Enum.TextXAlignment.Right;
		k.t.ZIndex = 9;
		k.t.BackgroundColor3 = hex(C.bg);
		k.t.BackgroundTransparency = docked !== undefined ? 0.35 + k.t.TextTransparency * 0.65 : 1;
		k.t.Position = docked !== undefined ? (busy.on ? new UDim2(0.5, -180, 1, -222) : U(docked, y)) : touch ? U(14, y) : new UDim2(1, -374, 0, y);
		k.t.TextTransparency = math.clamp((t - k.at - 5.5) / 1.5, 0, 1);
		y += math.max(20, k.t.AbsoluteSize.Y) + 3;
	}
	if (newsT > 0) {
		newsT -= dt;
		if (newsT <= 0) news.Visible = false;
	}
}
