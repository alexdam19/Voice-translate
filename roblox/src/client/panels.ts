import { MODULES, RECIPES } from '../shared/sim/game/defs';
import { getItem } from '../shared/sim/shared/items';
import { WEAPONS } from '../shared/sim/shared/weapons';
import { hex } from '../shared/play/make';
import { COMPANIONS, companionSlots, RANKS } from '../shared/play/rank';
import { act, ask } from './net';
import { now } from './state';
import { box, button, C, clearKids, edge, label, root, scroll, U } from './ui';

/** The two consoles at the back of the cabin: the shipyard (build, upgrade, engine, craft, dock) and the crew. */

interface Yard {
	build: { key: string; why?: string; pay: boolean; have: number; lim: number }[];
	ups: { id: number; key: string; lvl: number; why?: string; cost: Record<string, number>; pay: boolean; weapon?: string }[];
	parts: { key: string; name: string; per: string; lvl: number; cost: Record<string, number>; why?: string }[];
	dock: boolean;
	builders: number;
	hull?: Record<string, number>;
	trades: { give: Record<string, number>; get: Record<string, number> }[];
	cores: { key: string; item: string; has: boolean; done: boolean; reward: string }[];
}
interface CrewView {
	rank: number;
	mine: string[];
	slots: number;
	open: string[];
	crew: { id: number; name: string; role: string; does: string; level: number; station: number; hurt: number; draft?: string[] }[];
	recruits: { name: string; role: string; does: string; level: number; cost: Record<string, number>; pay: boolean }[];
	robots: { n: number; coming: number; cap: number; cost: Record<string, number>; why?: string };
	war: number;
	cap: number;
	out: number;
	escorts: { key: string; name: string; cost: number; desc: string }[];
	squads: { key: string; name: string; n: number; order?: string; status: string; can: boolean }[];
}

const costText = (c: Record<string, number> | undefined): string => {
	if (!c) return '';
	const out: string[] = [];
	for (const [k, n] of pairs(c)) out.push(`${n} ${getItem(k).name}${(now.s?.items[k] ?? 0) < n ? ` (${now.s?.items[k] ?? 0})` : ''}`);
	return out.size() > 0 ? out.join(', ') : 'Free';
};

const shell = box(root, UDim2.fromScale(0.5, 0.5), UDim2.fromScale(0.72, 0.78), C.bg, 0.04);
shell.AnchorPoint = new Vector2(0.5, 0.5);
shell.Visible = false;
shell.ZIndex = 20;
edge(shell, C.cyan);
const lim = new Instance('UISizeConstraint');
lim.MaxSize = new Vector2(980, 720);
lim.Parent = shell;
const title = label(shell, '', U(16, 8), new UDim2(1, -120, 0, 26), 20, C.amber, true);
const tabs = box(shell, U(12, 42), new UDim2(1, -24, 0, 30), C.bg, 1);
const list = scroll(shell, U(12, 80), new UDim2(1, -24, 1, -92));
// Clicking works in first person while this is up.
const modal = new Instance('TextButton');
modal.Modal = true;
modal.Text = '';
modal.BackgroundTransparency = 1;
modal.Size = U(0, 0);
modal.Parent = shell;

let which: 'yard' | 'crew' = 'yard';
let tab = 'BUILD';
let busy = false;
export const isOpen = (): boolean => shell.Visible;
export function close(): void {
	shell.Visible = false;
}
button(shell, 'CLOSE', new UDim2(1, -92, 0, 8), U(80, 26), close, C.red);

function row(name: string, what: string, extra: string, color = C.text): Frame {
	const f = box(list, new UDim2(), new UDim2(1, -10, 0, 80), C.panel, 0.1);
	edge(f, C.edge, 1);
	box(f, new UDim2(), new UDim2(0, 4, 1, 0), color);
	const t = label(f, name, U(14, 5), new UDim2(1, -230, 0, 18), 15, color);
	t.TextTruncate = Enum.TextTruncate.AtEnd;
	const d = label(f, what, U(14, 25), new UDim2(1, -230, 0, 28), 12, C.dim);
	d.TextWrapped = true;
	d.TextYAlignment = Enum.TextYAlignment.Top;
	d.TextTruncate = Enum.TextTruncate.AtEnd;
	label(f, extra, U(14, 58), new UDim2(1, -230, 0, 16), 12, C.amber).TextTruncate = Enum.TextTruncate.AtEnd;
	return f;
}
function does(f: Frame, text: string, go: () => void, color = C.cyan, slot = 0): void {
	button(f, text, new UDim2(1, -108 - slot * 106, 0.5, -16), U(100, 32), () => {
		go();
		task.delay(0.25, refresh);
	}, color);
}
function blocked(f: Frame, why: string): void {
	const t = label(f, why, new UDim2(1, -212, 0, 4), new UDim2(0, 204, 1, -8), 12, C.dim);
	t.TextWrapped = true;
	t.TextXAlignment = Enum.TextXAlignment.Right;
}
function head(text: string): void {
	label(list, text, new UDim2(), new UDim2(1, -10, 0, 24), 14, C.cyan, true);
}

function ranks(): void {
	const s = now.s;
	head(s ? `RATING ${s.score}. EVERY ROOM, TURRET AND LEVEL ADDS TO IT` : '');
	RANKS.forEach((r, i) => {
		const got = s !== undefined && s.rank >= i, c = r.companion !== undefined ? COMPANIONS[r.companion] : undefined;
		const more = companionSlots(i) > companionSlots(i - 1) && i > 0 ? '  +1 COMPANION OUT AT ONCE' : '';
		const f = row(`${i + 1}. ${r.name.upper()}${got ? '  (REACHED)' : ''}`, c ? `${c.name}: ${c.what}` : '', `${next(r.crate)[0] !== undefined ? `Crate: ${costText(r.crate)}` : ''}${more}`, got ? C.green : s && s.rank + 1 === i ? C.amber : C.dim);
		if (!got) blocked(f, `RATING ${r.need}`);
	});
}

function yard(y: Yard): void {
	if (tab === 'RANKS') return ranks();
	if (tab === 'BUILD') {
		head(`BUILDERS FREE: ${y.builders}`);
		const at = (k: string): number => MODULES[k].unlock ?? 0;
		y.build.sort((a, b) => (a.why === undefined) !== (b.why === undefined) ? a.why === undefined : at(a.key) !== at(b.key) ? at(a.key) < at(b.key) : MODULES[a.key].name < MODULES[b.key].name);
		for (const b of y.build) {
			const d = MODULES[b.key];
			const f = row(`${d.name}   ${b.have}/${b.lim}`, d.desc, costText(d.cost), b.why === undefined ? C.green : C.dim);
			if (b.why === undefined) does(f, 'BUILD', () => act('build', b.key), C.green);
			else blocked(f, b.why);
		}
	} else if (tab === 'UPGRADE') {
		y.ups.sort((a, b) => (a.why === undefined) !== (b.why === undefined) ? a.why === undefined : MODULES[a.key].required === true);
		for (const u of y.ups) {
			const d = MODULES[u.key];
			const f = row(`${d.name}  LEVEL ${u.lvl}${u.weapon !== undefined ? `   ${WEAPONS[u.weapon].name}` : ''}`, u.key === 'bridge' ? 'The heart of the Titan. Each level opens decks and raises every building limit.' : d.desc, u.why === undefined || u.pay === false ? costText(u.cost) : '', u.why === undefined ? C.green : C.dim);
			if (u.why === undefined) does(f, 'UPGRADE', () => act('upgrade', u.id), C.green);
			else blocked(f, u.why);
		}
	} else if (tab === 'ENGINE') {
		for (const p of y.parts) {
			const f = row(`${p.name}  MK ${p.lvl}`, p.per, costText(p.cost), p.why === undefined ? C.green : C.dim);
			if (p.why === undefined) does(f, 'FIT', () => act('part', p.key), C.green);
			else blocked(f, p.why);
		}
	} else if (tab === 'CRAFT') {
		for (const r of RECIPES) {
			let can = true;
			for (const [k, n] of pairs(r.cost)) if ((now.s?.items[k as string] ?? 0) < n) can = false;
			const lock = (r.unlock ?? 0) > (now.s?.level ?? 1);
			const f = row(`${r.n} ${getItem(r.out).name}`, getItem(r.out).desc, costText(r.cost as Record<string, number>), can && !lock ? C.green : C.dim);
			if (lock) blocked(f, `Commander level ${r.unlock}`);
			else if (can) {
				does(f, 'MAKE 1', () => act('craft', r.id, 1), C.green);
				does(f, 'MAKE 10', () => act('craft', r.id, 10), C.green, 1);
			}
		}
	} else {
		if (!y.dock) head('ONLY AT THE MEGA HANGAR OR A SETTLEMENT. SET A COURSE ON THE MAP');
		const hull = row('EXPAND THE HULL', 'The next Command Bridge level: more decks, higher building limits.', costText(y.hull), y.dock ? C.green : C.dim);
		if (y.dock && y.hull) does(hull, 'EXPAND', () => act('dock', 'hull'), C.green);
		for (const c of y.cores) {
			const f = row(getItem(c.item).name, c.reward, c.done ? 'Installed' : c.has ? 'In the hold' : 'Held by a stronghold boss', c.done ? C.green : c.has ? C.amber : C.dim);
			if (c.has && !c.done && y.dock) does(f, 'INSTALL', () => act('dock', 'core', c.key), C.amber);
		}
		if (y.dock) {
			does(row('LIGHT THE ARK ENGINE', 'With every core in place: starts the last stand.', '', C.amber), 'IGNITE', () => act('dock', 'ignite'), C.red);
			does(row('HIRE 10 TROOPS', 'They man the guns and nests.', '', C.green), 'HIRE', () => act('dock', 'troops'), C.green);
			does(row('HIRE AN OFFICER', 'Joins the crew at once.', '', C.green), 'HIRE', () => act('dock', 'officer'), C.green);
			y.trades.forEach((t, i) => does(row(`TRADE FOR ${costText(t.get)}`, '', `Give ${costText(t.give)}`, C.green), 'TRADE', () => act('dock', 'trade', i), C.green));
		}
	}
}

function crew(v: CrewView): void {
	if (tab === 'COMPANIONS') {
		head(`YOU CAN HAVE ${v.slots} OUT AT ONCE. RAISE THE TITAN'S RANK FOR MORE`);
		RANKS.forEach((r, i) => {
			const c = r.companion !== undefined ? COMPANIONS[r.companion] : undefined;
			if (!c) return;
			const open = v.open.includes(c.key), out = v.mine.includes(c.key);
			const f = row(c.name, c.what, open ? (out ? 'With you now' : 'Resting') : '', open ? c.accent : C.dim);
			if (open) does(f, out ? 'SEND HOME' : 'BRING ALONG', () => act('companion', c.key), out ? C.red : C.green);
			else blocked(f, `Joins at rank ${i + 1}: ${r.name}`);
		});
	} else if (tab === 'CREW') {
		for (const c of v.crew) {
			const f = row(`${c.name}  ${c.role.upper()}  LEVEL ${c.level}`, c.does, c.hurt > 0 ? 'In the medbay' : c.draft ? 'Ready for a new perk:' : '', c.hurt > 0 ? C.red : c.draft ? C.amber : C.green);
			c.draft?.forEach((p, i) => {
				if (i < 3) does(f, p, () => act('perk', c.id, i), C.amber, i);
			});
		}
	} else if (tab === 'RECRUIT') {
		does(row('LOOK FOR NEW FACES', 'Rolls a fresh set of recruits.', '', C.cyan), 'REFRESH', () => act('recruits'));
		v.recruits.forEach((c, i) => {
			const f = row(`${c.name}  ${c.role.upper()}  LEVEL ${c.level}`, c.does, costText(c.cost), c.pay ? C.green : C.dim);
			if (c.pay) does(f, 'HIRE', () => act('hire', i), C.green);
		});
		const r = v.robots, f = row(`BUILDER ROBOT   ${r.n}/${r.cap}`, 'Each one is another builder at work.', costText(r.cost), r.why === undefined ? C.green : C.dim);
		if (r.why === undefined) does(f, 'BUILD', () => act('robot'), C.green);
		else blocked(f, r.why);
	} else {
		head(`WAR XP ${v.war}. ESCORTS OUT ${v.out}/${v.cap}`);
		for (const e of v.escorts) {
			const f = row(e.name, e.desc, `${e.cost} War XP, earned with every kill`, v.war >= e.cost ? C.green : C.dim);
			if (v.war >= e.cost) does(f, 'CALL IN', () => act('escort', e.key), C.green);
		}
		if (v.squads.size() > 0) head('SQUADS');
		for (const q of v.squads) {
			const f = row(`${q.name}  x${q.n}`, q.status, `Orders: ${q.order ?? 'follow'}`, C.green);
			does(f, 'FOLLOW', () => act('squad', q.key, 'follow'));
			does(f, 'GUARD HERE', () => act('squad', q.key, 'guard'), C.cyan, 1);
			if (q.can) does(f, 'SCAVENGE', () => act('squad', q.key, 'scavenge'), C.amber, 2);
		}
	}
}

const TABS = { yard: ['BUILD', 'UPGRADE', 'ENGINE', 'CRAFT', 'DOCK', 'RANKS'], crew: ['COMPANIONS', 'CREW', 'RECRUIT', 'SUPPORT'] };

export function refresh(): void {
	if (!shell.Visible || busy) return;
	busy = true;
	const w = which, t = tab;
	const v = ask<Yard | CrewView>(w === 'yard' ? 'yard' : 'crew');
	busy = false;
	if (!shell.Visible) return;
	if (w !== which || t !== tab) return refresh();
	const y = list.CanvasPosition;
	clearKids(list);
	if (!v) head('NO ANSWER FROM THE YARD. TRY AGAIN');
	else if (w === 'yard') yard(v as Yard);
	else crew(v as CrewView);
	list.CanvasPosition = y;
}

function drawTabs(): void {
	clearKids(tabs);
	const all = TABS[which], w = 1 / all.size();
	all.forEach((t, i) => button(tabs, t, new UDim2(w * i, 2, 0, 0), new UDim2(w, -4, 1, 0), () => {
		tab = t;
		list.CanvasPosition = new Vector2();
		drawTabs();
		task.spawn(refresh);
	}, t === tab ? C.amber : C.cyan));
}

export function open(w: 'yard' | 'crew', t?: string): void {
	if (shell.Visible && which === w && t === undefined) return close();
	which = w;
	tab = t ?? TABS[w][0];
	title.Text = w === 'yard' ? 'SHIPYARD' : 'CREW AND COMPANIONS';
	title.TextColor3 = hex(C.amber);
	shell.Visible = true;
	drawTabs();
	task.spawn(refresh);
}
