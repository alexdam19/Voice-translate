import { StarterGui } from '@rbxts/services';
import { hex } from '../shared/play/make';
import { KINDS } from '../shared/play/kinds';
import { hostile } from './bodies';
import * as hud from './hud';
import { Tactical } from './map';
import { act } from './net';
import * as panels from './panels';
import { Canvas, crt, hazard, health, metal, P, pct, round, screw } from './paint';
import { ship, view } from './pose';
import * as screens from './screens';
import { now, type State, type Vitals } from './state';
import { box, button, C, edge, label, room, root, U } from './ui';

/**
 * What the captain sees at the helm: a worn field computer round the windscreen. Two monitors either side (click one
 * for its next page), tabs that put a big page on the glass, a row of switches, and along the foot the ship's status
 * bar with a face in the middle, after the old corridor shooters. It stays up until you leave the helm.
 */

const TOP = 46, WING = 248, BAR = 134, ROW = 40;
/** How far in the glass starts, for whoever else puts something on it. */
export const GLASS = { x: WING, y: TOP, foot: BAR + ROW };

const deck = box(root, new UDim2(), UDim2.fromScale(1, 1), C.bg, 1);
deck.Visible = false;
deck.ZIndex = 6;

/* ---------------- the windscreen ---------------- */

const glass = box(deck, U(WING, TOP), new UDim2(1, -WING * 2, 1, -(TOP + BAR + ROW)), '#000000', 1);
glass.ZIndex = 1;
{
	// Soft shade round the edges of the glass, as if from the depth of the frame.
	const shades: [UDim2, UDim2, number][] = [[new UDim2(), new UDim2(1, 0, 0, 44), 90], [new UDim2(0, 0, 1, -34), new UDim2(1, 0, 0, 34), 270], [new UDim2(), new UDim2(0, 40, 1, 0), 0], [new UDim2(1, -40, 0, 0), new UDim2(0, 40, 1, 0), 180]];
	for (const [pos, size, turn] of shades) {
		const f = box(glass, pos, size, '#04080a', 0);
		const g = new Instance('UIGradient');
		g.Transparency = new NumberSequence(0.42, 1);
		g.Rotation = turn;
		g.Parent = f;
	}
	const rim = box(glass, U(-2, -2), new UDim2(1, 4, 1, 4), '#000000', 1);
	rim.ZIndex = 9;
	round(rim, 20);
	const a = edge(rim, '#1a2026', 12);
	a.Transparency = 0;
	const trim = box(glass, U(3, 3), new UDim2(1, -6, 1, -6), '#000000', 1);
	trim.ZIndex = 9;
	round(trim, 16);
	edge(trim, C.edge, 2);
}
const marks = new Canvas(glass, new UDim2(), UDim2.fromScale(1, 1), 3);
const red = box(glass, new UDim2(), UDim2.fromScale(1, 1), '#ff2a1a', 1);
red.ZIndex = 2;
const alarm = label(glass, '', new UDim2(0, 0, 0, 14), new UDim2(1, 0, 0, 24), 20, C.red, true);
alarm.TextXAlignment = Enum.TextXAlignment.Center;
alarm.TextStrokeTransparency = 0.3;
alarm.ZIndex = 8;

/** The radio: one strip at the foot of the glass. */
const rad = box(glass, new UDim2(0, 16, 1, -58), new UDim2(1, -32, 0, 46), '#04120d', 0.2);
rad.ZIndex = 8;
round(rad, 6);
const radE = edge(rad, C.edge, 1);
const radN = label(rad, '', U(10, 4), U(300, 14), 12, C.cyan, true);
const radT = label(rad, '', U(10, 18), new UDim2(1, -96, 0, 26), 12, P.white);
radT.TextWrapped = true;
radT.TextYAlignment = Enum.TextYAlignment.Top;
radT.TextTruncate = Enum.TextTruncate.AtEnd;
button(rad, hud.touch ? 'NEXT' : 'NEXT [N]', new UDim2(1, -80, 0.5, -11), U(70, 22), () => act('skip'), C.dim, 11);

/* ---------------- the frame ---------------- */

const head = metal(deck, new UDim2(), new UDim2(1, 0, 0, TOP), '#3a434d', 3);
const left = metal(deck, U(0, TOP), new UDim2(0, WING, 1, -(TOP + BAR + ROW)), '#343d46', 3);
const right = metal(deck, new UDim2(1, -WING, 0, TOP), new UDim2(0, WING, 1, -(TOP + BAR + ROW)), '#343d46', 3);
const row = metal(deck, new UDim2(0, 0, 1, -(BAR + ROW)), new UDim2(1, 0, 0, ROW), '#2b333b', 4);
const foot = metal(deck, new UDim2(0, 0, 1, -BAR), new UDim2(1, 0, 0, BAR), '#3d4650', 4);
for (const f of [left, right]) {
	for (const y of [0, 0.5, 1]) for (const x of [0, 1]) screw(f, new UDim2(x, x === 0 ? 3 : -12, y, y === 0 ? 3 : y === 1 ? -12 : -4));
}
for (const x of [0, 1]) screw(head, new UDim2(x, x === 0 ? 5 : -14, 0.5, -4));
hazard(foot, new UDim2(), new UDim2(1, 0, 0, 4), 90);

/** A panel sunk into the metal. */
function well(parent: Instance, pos: UDim2, size: UDim2, z = 4): Frame {
	const f = box(parent, pos, size, '#0c1013');
	f.ZIndex = z;
	round(f, 7);
	edge(f, '#14191d', 3);
	const lit = box(f, new UDim2(0, 6, 1, 2), new UDim2(1, -12, 0, 1), '#ffffff', 0.75);
	lit.ZIndex = z;
	return f;
}

/* ---------------- the compass, the warning lamps, the job ---------------- */

const COMP = 340;
const comp = well(head, new UDim2(0.5, -COMP / 2, 0, 6), U(COMP, TOP - 13));
comp.ClipsDescendants = true;
const compass = new Canvas(comp, new UDim2(), UDim2.fromScale(1, 1));
const lampAt: [string, (s: State) => number][] = [
	// 0 dark, 1 amber, 2 red and blinking
	['HULL', (s) => (s.hp / math.max(1, s.maxHp) < 0.3 ? 2 : s.hp / math.max(1, s.maxHp) < 0.6 ? 1 : 0)],
	['FIRE', (s) => (s.ship.fire.size() > 0 ? 2 : 0)],
	['HEAT', (s) => (s.over ? 2 : s.heat > 0.7 ? 1 : 0)],
	['FUEL', (s) => (s.fuel < 0.08 ? 2 : s.fuel < 0.2 ? 1 : 0)],
	['FLOOD', (s) => (s.ship.flood.size() > 0 ? 1 : 0)],
	['HORDE', (s) => (s.wave.phase === 'surge' ? 2 : s.wave.phase === 'warning' ? 1 : 0)],
];
const lamps = lampAt.map(([name], i) => {
	// (Roblox keeps the corner for its own menu button.)
	const f = box(head, U(108 + i * 47, 10), U(43, TOP - 21), '#15191d');
	f.ZIndex = 4;
	round(f, 4);
	edge(f, '#0a0d0f', 2);
	const t = label(f, name, new UDim2(), UDim2.fromScale(1, 1), 10, '#4a545c');
	t.TextXAlignment = Enum.TextXAlignment.Center;
	t.ZIndex = 5;
	return { f, t };
});
const job = well(head, new UDim2(0.5, COMP / 2 + 10, 0, 6), new UDim2(0.5, -(COMP / 2 + 32) - 116, 0, TOP - 13));
{
	const b = button(head, hud.touch ? 'STAND UP' : 'LEAVE [SPACE]', new UDim2(1, -130, 0, 8), U(108, TOP - 17), () => act('stand'), C.red, 11);
	b.ZIndex = 5;
	round(b, 4);
}
const jobT = label(job, '', U(10, 2), new UDim2(1, -20, 0, 16), 13, C.amber);
const jobD = label(job, '', U(10, 17), new UDim2(1, -20, 0, 14), 11, C.text);
jobT.ZIndex = 5;
jobD.ZIndex = 5;
jobT.TextTruncate = Enum.TextTruncate.AtEnd;
jobD.TextTruncate = Enum.TextTruncate.AtEnd;

/* ---------------- what the pages show ---------------- */

const far = (m: number): string => (m > 950 ? `${math.floor(m / 100) / 10} KM` : `${math.floor(m)} M`);
const kmh = (v: number): number => math.floor(math.abs(v) * 3.6 + 0.5);
/** Compass bearing (0 north, 90 east) of a direction in the world. */
const bearing = (dx: number, dy: number): number => (math.deg(math.atan2(dy, dx)) + 450) % 360;
const deg3 = (d: number): string => string.format('%03d', math.floor(d + 0.5) % 360);
const SIDES = ['BOW', 'PORT', 'STARBOARD', 'STERN', 'ROOF'];
const SYS = ['POWER', 'DRIVE', 'STEERING', 'FIRE CONTROL', 'SENSORS', 'LIFE SUPPORT'];
const state5 = (v: number): string => (v > 0.8 ? 'OK' : v > 0.6 ? 'DAMAGED' : v > 0.35 ? 'DEGRADED' : v > 0.1 ? 'CRITICAL' : 'OUT');
/** The flight recorder: a sample a second, three minutes back. */
const log: { v: number; hull: number; fuel: number; near: number }[] = [];
const blink = (): boolean => (os.clock() * 3) % 1 < 0.5;

type Draw = (c: Canvas, w: number, h: number, s: State, v: Vitals) => void;

/** The hull from above, bow to the right, every part in the colour of its health. */
function plan(c: Canvas, x: number, y: number, L: number, B: number, v: Vitals): void {
	const st = L * 0.2, bw = L * 0.2, sd = B * 0.24, mid = L - st - bw;
	const paint = (px: number, py: number, w: number, h: number, k: number): void => {
		const col = health(k);
		c.rect(px, py, w, h, col, 0.12);
		c.rect(px + 2, py + 2, w - 4, h - 4, '#06180f', k <= 0.35 && blink() ? 0.7 : 0.38);
	};
	paint(x + st, y, mid, sd, v.zones[1]);
	paint(x + st, y + B - sd, mid, sd, v.zones[2]);
	paint(x + st, y + sd, mid, B - sd * 2, v.zones[4]);
	paint(x, y + B * 0.05, st, B * 0.9, v.zones[3]);
	const n = 5;
	for (let i = 0; i < n; i++) {
		const inset = (i / n) * B * 0.3;
		c.rect(x + st + mid + (bw / n) * i, y + inset, bw / n + 0.5, B - inset * 2, health(v.zones[0]), v.zones[0] <= 0.35 && blink() ? 0.2 : 0.45);
	}
	// The spine, the cabin, the main battery and the engine grilles.
	c.rect(x + st, y + B * 0.47, mid, B * 0.06, P.mid, 0.4);
	c.rect(x + L * 0.7, y + B * 0.34, L * 0.09, B * 0.32, P.cyan, 0.15);
	c.rect(x + L * 0.42, y + B * 0.33, L * 0.14, B * 0.34, P.mid, 0.1);
	c.rect(x + L * 0.54, y + B * 0.42, L * 0.13, 2, P.lit);
	c.rect(x + L * 0.54, y + B * 0.56, L * 0.13, 2, P.lit);
	for (let i = 0; i < 3; i++) c.rect(x + L * (0.04 + i * 0.05), y + B * 0.16, 2, B * 0.68, P.mid, 0.3);
	const cw = mid / 4;
	for (let i = 0; i < 8; i++) {
		const port = i < 4, k = v.tracks[i] ?? 1;
		if (k > 0.1 || blink()) c.rect(x + st + mid - ((i % 4) + 1) * cw + 2, port ? y - B * 0.13 : y + B * 1.04, cw - 4, math.max(3, B * 0.09), health(k));
	}
	for (let i = 0; i < 4; i++) {
		const k = v.rings[i] ?? 1, cx = i < 2 ? x + L * 0.88 : x + L * 0.08, cy = i % 2 === 0 ? y - B * 0.1 : y + B * 1.1, r = math.max(4, B * 0.1);
		c.disc(cx, cy, r, '#04120d', k < 0 ? P.low : health(k));
		if (k > 0.1) {
			const a = os.clock() * 6 + i;
			c.line(cx - math.cos(a) * r, cy - math.sin(a) * r, cx + math.cos(a) * r, cy + math.sin(a) * r, 1, health(k));
		}
	}
	const at = [x + st + mid * 0.86, x + st + mid * 0.45, x + st * 0.6];
	for (const [i, k] of v.fire) for (let q = 0; q < 2 + k * 4; q++) c.rect(at[i % 3] + ((q * 7 + i * 5) % 14) - 7, y + B * 0.5 + ((q * 11 + i * 3) % 12) - 6 - math.floor((os.clock() * 9 + q) % 3), 4, 5, q % 2 === 0 ? '#ff7a2a' : '#ffd84a');
	for (const [i] of v.flood) c.rect(at[i % 3] - 8, y + B * 0.72, 16, 4, '#4aa8ff', blink() ? 0 : 0.4);
}

const shipPage: Draw = (c, w, h, s, v) => {
	const L = math.min(w - 24, (h - 58) * 1.9), B = L / 2.35;
	plan(c, (w - L) / 2, 14 + (h - 40 - B) / 2, L, B, v);
	let worst = 0;
	for (let i = 1; i < 5; i++) if (v.zones[i] < v.zones[worst]) worst = i;
	const k = s.hp / math.max(1, s.maxHp);
	c.text(`HULL ${pct(k)}`, 6, h - 17, 13, health(k));
	c.text(v.fire.size() > 0 ? `${v.fire.size()} FIRES` : v.zones[worst] < 0.8 ? `${SIDES[worst]} ${pct(v.zones[worst])}` : 'ARMOUR OK', w - 6, h - 17, 13, v.fire.size() > 0 ? P.red : health(v.zones[worst]), 'right');
};
const enginePage: Draw = (c, w, h, s, v) => {
	const r = math.min(w * 0.17, h * 0.21);
	c.dial(w * 0.27, r + 6, r, v.charge, 'CHARGE', pct(v.charge));
	c.dial(w * 0.73, r + 6, r, s.heat, 'HEAT', s.over ? 'TRIP' : pct(s.heat), 0.7);
	const y = r * 2.3 + 16, d = math.clamp((h - y - 4) / 4, 14, 26);
	const rows: [string, string, string][] = [
		['OVERDRIVE', s.od > 0 ? `STAGE ${s.od}` : `OFF (MAX ${v.stages})`, s.od > 0 ? P.red : P.lit], ['ORDER', `${math.floor(s.lever * 100)}%`, P.lit],
		['FUEL BURN', `${string.format('%.1f', v.burn)}/MIN`, v.burn < 0 ? P.lit : P.amber], [v.engine.upper().sub(1, 22), '', P.cyan],
	];
	rows.forEach(([a, b, col], i) => {
		if (y + i * d + 13 > h) return;
		c.text(a, 6, y + i * d, 12, b === '' ? col : P.mid);
		c.text(b, w - 6, y + i * d, 12, col, 'right');
	});
};
/** Everything alive round the ship, bow up. */
function radar(c: Canvas, x: number, y: number, r: number, reach: number): [number, number] {
	c.disc(x, y, r, '#05160f', P.mid);
	c.disc(x, y, r * 0.5, '#05160f', P.low);
	c.line(x - r, y, x + r, y, 1, P.low);
	c.line(x, y - r, x, y + r, 1, P.low);
	const a = (os.clock() * 1.6) % (math.pi * 2);
	for (let i = 0; i < 7; i++) c.line(x, y, x + math.cos(a - i * 0.06) * r, y + math.sin(a - i * 0.06) * r, 2, P.mid, 0.25 + i * 0.1);
	let foes = 0, pals = 0;
	const to = view.to;
	if (to) {
		const t = -ship.rot - math.pi / 2, cs = math.cos(t), sn = math.sin(t);
		for (const e of to.bodies) {
			const foe = hostile(e.kind);
			if (foe) foes++;
			else if (KINDS[e.kind] !== 'car' && KINDS[e.kind] !== 'guard') pals++;
			const dx = (to.x + e.x - ship.x) / reach, dy = (to.y + e.y - ship.y) / reach;
			if (dx * dx + dy * dy > 0.94 || foes > 90) continue;
			const q = math.clamp(e.r * 0.7, 3, 9);
			c.rect(x + (cs * dx - sn * dy) * r - q / 2, y + (sn * dx + cs * dy) * r - q / 2, q, q, foe ? P.red : P.cyan);
		}
	}
	c.rect(x - 2, y - 5, 5, 10, P.white);
	return [foes, pals];
}
const horde = (s: State): [string, string] => (s.wave.phase === 'surge' ? [s.wave.dead ? 'DEAD WAVE' : `HORDE ${s.wave.n}`, P.red] : s.wave.phase === 'warning' ? [`HORDE IN ${math.ceil(s.wave.t)}S`, P.amber] : ['QUIET', P.lit]);
const tacPage: Draw = (c, w, h, s) => {
	const r = math.min(w * 0.42, (h - 24) / 2 - 2);
	const [foes, pals] = radar(c, w / 2, r + 4, r, 420);
	const [t, col] = horde(s);
	c.text(`${foes} HOSTILE`, 6, h - 17, 13, foes > 0 ? P.red : P.lit);
	c.text(t, w - 6, h - 17, 13, col, 'right');
	if (pals > 0) c.text(`${pals} FRIENDLY`, 6, 2, 11, P.cyan);
};
const navPage: Draw = (c, w, h, s) => {
	const mh = h - 66;
	// The road ahead, bow up.
	c.rect(4, 4, w - 8, mh, '#05160f', 0.3);
	const t = -ship.rot - math.pi / 2, cs = math.cos(t), sn = math.sin(t), k = mh / 1500, ox = w / 2, oy = mh * 0.8;
	const at = (x: number, y: number): [number, number] => [ox + (cs * (x - ship.x) - sn * (y - ship.y)) * k, oy + (sn * (x - ship.x) + cs * (y - ship.y)) * k];
	for (let i = 1; i < 4; i++) c.rect(4, 4 + (mh / 4) * i, w - 8, 1, P.low, 0.3);
	let [px, py] = [ox, oy];
	const inside = (x: number, y: number): boolean => x > 6 && x < w - 6 && y > 6 && y < mh + 2;
	for (const [x, y] of s.pts) {
		const [qx, qy] = at(x, y);
		if (inside(px, py) && inside(qx, qy)) c.line(px, py, qx, qy, 3, P.cyan);
		else if (inside(px, py)) {
			// Off the edge: as far as it goes.
			let f = 1;
			for (let i = 0; i < 12 && !inside(px + (qx - px) * f, py + (qy - py) * f); i++) f *= 0.7;
			c.line(px, py, px + (qx - px) * f, py + (qy - py) * f, 3, P.cyan);
			break;
		}
		[px, py] = [qx, qy];
	}
	c.rect(ox - 3, oy - 7, 7, 14, P.white);
	const m = s.mission, d = m.x !== undefined && m.y !== undefined ? math.sqrt((m.x - s.x) ** 2 + (m.y - s.y) ** 2) : undefined;
	const left = s.course && s.cue ? s.cue.left : d;
	c.text(s.course && s.cue ? s.cue.text.upper() : 'NO COURSE SET', w / 2, h - 57, 12, s.course ? P.cyan : P.amber, 'center');
	c.text('TO GO', 6, h - 38, 12, P.mid);
	c.text(left !== undefined ? far(left) : '-', w - 6, h - 38, 12, P.lit, 'right');
	const eta = left !== undefined && math.abs(s.speed) > 2 ? left / math.abs(s.speed) : undefined;
	c.text(s.zone.upper(), 6, h - 20, 12, P.amber);
	c.text(eta !== undefined ? `${math.floor(eta / 60)}M ${math.floor(eta % 60)}S` : 'STOPPED', w - 6, h - 20, 12, P.lit, 'right');
};
const sysPage: Draw = (c, w, h, _, v) => {
	const d = (h - 8) / 6;
	SYS.forEach((n, i) => c.row(n, v.systems[i] > 0.8 ? pct(v.systems[i]) : state5(v.systems[i]), v.systems[i], health(v.systems[i]), 6, 5 + i * d, w - 12, math.min(12, d * 0.48), 14));
};
const fuelPage: Draw = (c, w, h, s, v) => {
	const d = (h - 8) / 5;
	const range = v.burn > 0 && math.abs(s.speed) > 2 ? far(((s.fuel * 2000) / v.burn) * 60 * math.abs(s.speed)) : '-';
	c.row('FUEL', pct(s.fuel), s.fuel, s.fuel < 0.15 ? P.red : P.amber, 6, 5, w - 12);
	c.row('CRUDE', pct(v.crude), v.crude, '#c08a4a', 6, 5 + d, w - 12);
	c.row('WATER', pct(s.water), s.water, P.cyan, 6, 5 + d * 2, w - 12);
	c.row('AIR', pct(v.air), v.air, health(v.air), 6, 5 + d * 3, w - 12);
	c.text('RANGE', 6, 5 + d * 4, 12, P.mid);
	c.text(range, w - 6, 5 + d * 4, 12, P.lit, 'right');
	c.text(`IN ${v.temp}C`, 6, 5 + d * 4 + 16, 12, P.mid);
	c.text(`OUT ${v.out}C`, w - 6, 5 + d * 4 + 16, 12, P.mid, 'right');
};
const crewPage: Draw = (c, w, h, _, v) => {
	const d = (h - 8) / 6;
	c.text('ABOARD', 6, 5, 12, P.mid);
	c.text(`${v.crew[0]}/${v.crew[1]}`, w - 6, 5, 12, P.lit, 'right');
	c.text('ON DUTY', 6, 5 + d, 12, P.mid);
	c.text(`${v.crew[2]}/${v.crew[3]}`, w - 6, 5 + d, 12, v.crew[2] < v.crew[3] ? P.amber : P.lit, 'right');
	c.row('RESTED', pct(v.rest), v.rest, health(v.rest), 6, 5 + d * 2, w - 12);
	c.row('FED', pct(v.food), v.food, health(v.food), 6, 5 + d * 3, w - 12);
	c.row('COMFORT', pct(v.comfort), v.comfort, P.cyan, 6, 5 + d * 4, w - 12);
	c.text(`TEAMS ${v.teams[0]}/${v.teams[1]}`, 6, 5 + d * 5, 12, P.lit);
	c.text(`${v.teams[2]} JOBS`, w - 6, 5 + d * 5, 12, v.teams[2] > 0 ? P.amber : P.lit, 'right');
};
const trends: [string, (k: (typeof log)[number]) => number, string][] = [['SPEED', (k) => k.v, P.cyan], ['HULL', (k) => k.hull, P.lit], ['FUEL', (k) => k.fuel, P.amber], ['CONTACTS', (k) => k.near, P.red]];
function graphs(c: Canvas, x: number, y: number, w: number, h: number, most: number): void {
	const d = h / 4, step = math.max(1, math.ceil(log.size() / most));
	trends.forEach(([n, get, col], i) => {
		const all: number[] = [];
		for (let k = 0; k < log.size(); k += step) all.push(get(log[k]));
		const top = i === 1 || i === 2 ? 100 : math.max(i === 0 ? 60 : 10, ...all);
		c.graph(x, y + i * d + 15, w, d - 22, all, 0, top, col);
		c.text(n, x, y + i * d, 11, P.mid);
		c.text(all.size() > 0 ? `${math.floor(all[all.size() - 1])}${i === 0 ? ' KM/H' : i < 3 ? '%' : ''}` : '-', x + w, y + i * d, 11, col, 'right');
	});
}
const trendPage: Draw = (c, w, h) => graphs(c, 6, 3, w - 12, h - 4, 22);

const PAGES: [string, Draw][] = [['SHIP STATUS', shipPage], ['ENGINE', enginePage], ['TACTICAL', tacPage], ['NAVIGATION', navPage], ['SYSTEMS', sysPage], ['FUEL AND AIR', fuelPage], ['CREW', crewPage], ['LAST 3 MIN', trendPage]];

/* ---------------- the four monitors ---------------- */

interface Monitor {
	page: number;
	title: TextLabel;
	c: Canvas;
	dark: Frame;
	led: Frame;
}
const monitors: Monitor[] = [];
function turnPage(i: number, by: number): void {
	const m = monitors[i];
	// The next one nobody else is showing.
	do m.page = (m.page + by + PAGES.size()) % PAGES.size();
	while (monitors.some((k) => k !== m && k.page === m.page));
	m.title.Text = PAGES[m.page][0];
	paintPage(m);
}
function monitor(parent: Frame, second: boolean, page: number): void {
	const i = monitors.size();
	const slot = box(parent, new UDim2(0, 12, second ? 0.5 : 0, second ? 5 : 12), new UDim2(1, -24, 0.5, -17), '#000000', 1);
	slot.ZIndex = 4;
	const bar = metal(slot, new UDim2(), new UDim2(1, 0, 0, 24), '#4a545f', 4);
	round(bar, 5);
	const led = box(bar, U(8, 8), U(8, 8), P.lit);
	led.ZIndex = 5;
	round(led, 4);
	const title = label(bar, PAGES[page][0], U(24, 0), new UDim2(1, -90, 1, 0), 14, '#f0e2b8', true);
	title.ZIndex = 5;
	const { f, inner } = crt(slot, U(0, 27), new UDim2(1, 0, 1, -27), 420);
	const c = new Canvas(inner, new UDim2(), UDim2.fromScale(1, 1));
	const dark = box(inner, new UDim2(), UDim2.fromScale(1, 1), '#020705', 1);
	dark.ZIndex = 22;
	round(dark, 7);
	const hit = new Instance('TextButton');
	hit.Text = '';
	hit.BackgroundTransparency = 1;
	hit.Size = UDim2.fromScale(1, 1);
	hit.ZIndex = 30;
	hit.Activated.Connect(() => turnPage(i, 1));
	hit.Parent = f;
	for (const [t, by, x] of [['<', -1, -62], ['>', 1, -32]] as [string, number, number][]) button(bar, t, new UDim2(1, x, 0, 3), U(26, 18), () => turnPage(i, by), C.amber, 14).ZIndex = 6;
	monitors.push({ page, title, c, dark, led });
}
monitor(left, false, 0);
monitor(left, true, 1);
monitor(right, false, 2);
monitor(right, true, 3);
function paintPage(m: Monitor): void {
	const s = now.s;
	if (!s) return;
	// Sizes worked out rather than asked for: the frame's still being laid out when it first shows.
	const r = room(), w = WING - 34, h = (r.Y - TOP - BAR - ROW) / 2 - 17 - 27 - 10;
	m.c.start();
	PAGES[m.page][1](m.c, w, h, s, s.ship);
	m.c.finish();
}

/* ---------------- the big pages on the glass ---------------- */

type Tab = 'view' | 'ship' | 'engine' | 'tactical' | 'map' | 'crew';
let tab: Tab = 'view';
const big = box(glass, U(10, 10), new UDim2(1, -20, 1, -20), '#000000', 1);
big.ZIndex = 7;
big.Visible = false;
const bigGlass = crt(big, new UDim2(), UDim2.fromScale(1, 1), 1000, 1);
const bigC = new Canvas(bigGlass.inner, new UDim2(), UDim2.fromScale(1, 1));
const mapF = box(bigGlass.inner, new UDim2(), UDim2.fromScale(1, 1), '#000000', 1);
mapF.ZIndex = 24;
let tac: { t: Tactical; w: number; h: number } | undefined;
const tabs = new Map<Tab, TextButton>();
export function pick(t: Tab): void {
	if (!on) return;
	// The same tab again puts it away.
	tab = t === tab ? 'view' : t;
	big.Visible = tab !== 'view';
	hud.busy.on = big.Visible;
	bigC.f.Visible = tab !== 'map' && tab !== 'tactical';
	mapF.Visible = tab === 'map' || tab === 'tactical';
	const r = room(), w = r.X - WING * 2 - 30, h = r.Y - TOP - BAR - ROW - 30;
	if (tab === 'map') screens.embed(mapF, w, h);
	else screens.embed();
	if (tab === 'tactical' && (!tac || tac.w !== w || tac.h !== h)) {
		tac?.t.f.Destroy();
		tac = { t: new Tactical(mapF, new UDim2(), w, h, 560, true), w, h };
	}
	if (tac) tac.t.f.Visible = tab === 'tactical';
	for (const [k, b] of tabs) {
		b.BackgroundColor3 = hex(k === tab ? C.amber : '#1a2229');
		b.TextColor3 = hex(k === tab ? '#14181b' : C.amber);
	}
	paintBig();
}
screens.setClosed(() => {
	if (tab === 'map') pick('map');
});
function paintBig(): void {
	const s = now.s;
	if (!s || !bigC.f.Visible || tab === 'view') return;
	const r = room(), w = r.X - WING * 2 - 30, h = r.Y - TOP - BAR - ROW - 30, v = s.ship, c = bigC;
	c.start();
	if (tab === 'ship') {
		c.text('SHIP STATUS', 16, 10, 22, P.amber, 'left', true);
		const L = math.min(w * 0.55, (h - 170) * 2), B = L / 2.35, x = 24, y = 62;
		plan(c, x, y, L, B, v);
		SYS.forEach((n, i) => c.row(n, `${pct(v.systems[i])} ${state5(v.systems[i])}`, v.systems[i], health(v.systems[i]), w * 0.62, 50 + i * 32, w * 0.38 - 18, 13, 20));
		const cw = (w - 40) / 5, ay = math.max(y + B * 1.22 + 14, 250);
		SIDES.forEach((n, i) => c.row(n, pct(v.zones[i]), v.zones[i], health(v.zones[i]), 20 + i * cw, ay, cw - 16, 13));
		// Every deck, stern to bow: red is on fire, blue is under water.
		const dy = ay + 34, dh = math.max(9, math.min(17, (h - dy - 12) / 7)), dw = (w - 190) / 3;
		for (let d = 0; d < 7; d++) {
			c.text(`DECK ${d + 1}`, 20, dy + d * dh, math.min(12, dh - 1), P.mid);
			for (let k = 0; k < 3; k++) {
				const i = d * 3 + (2 - k), hot = v.fire.find((q) => q[0] === i), wet = v.flood.find((q) => q[0] === i);
				c.rect(84 + k * dw, dy + d * dh, dw - 4, dh - 3, hot ? (blink() ? '#ff6a3a' : '#a03018') : wet ? '#3a8ae0' : P.low, hot || wet ? 0 : 0.35);
			}
		}
		c.text(v.fire.size() > 0 ? 'FIRE' : 'NO FIRES', w - 14, dy, 13, v.fire.size() > 0 ? P.red : P.lit, 'right');
		c.text(`${v.teams[0]}/${v.teams[1]} TEAMS`, w - 14, dy + 20, 13, P.lit, 'right');
		c.text(`${v.teams[2]} JOBS`, w - 14, dy + 40, 13, v.teams[2] > 0 ? P.amber : P.lit, 'right');
	} else if (tab === 'engine') {
		c.text(v.engine.upper(), 16, 10, 22, P.amber, 'left', true);
		const rr = math.min(w * 0.105, h * 0.17), y = rr + 50;
		c.dial(w * 0.13, y, rr, math.abs(s.speed) / math.max(1, v.top), 'KM/H', `${kmh(s.speed)}`, 0.95);
		c.dial(w * 0.38, y, rr, v.charge, 'CHARGE', pct(v.charge));
		c.dial(w * 0.63, y, rr, s.heat, 'HEAT', s.over ? 'TRIP' : pct(s.heat), 0.7);
		c.dial(w * 0.88, y, rr, s.fuel, 'FUEL', pct(s.fuel));
		const gy = y + rr * 1.45 + 12;
		graphs(c, 20, gy, w * 0.6, h - gy - 8, 60);
		const x = w * 0.68, W = w - x - 18, d = math.max(18, (h - gy - 10) / 8);
		const rows: [string, string, string][] = [
			['ORDER', `${math.floor(s.lever * 100)}%`, P.lit], ['OVERDRIVE', s.od > 0 ? `STAGE ${s.od}` : 'OFF', s.od > 0 ? P.red : P.lit], ['STAGES', `${v.stages}`, P.lit], ['BURN', `${string.format('%.1f', v.burn)}/MIN`, P.amber],
			['CRUDE', pct(v.crude), P.lit], ['DRILL', s.drill ? (s.depth >= 1 ? 'PUMPING' : `DOWN ${pct(s.depth)}`) : 'UP', s.drill ? P.amber : P.lit], ['RINGS', `${v.rings.filter((k) => k > 0.1).size()}/4`, P.lit], ['TRACKS', `${v.tracks.filter((k) => k > 0.1).size()}/8`, P.lit],
		];
		rows.forEach(([a, b, col], i) => {
			c.text(a, x, gy + i * d, 14, P.mid);
			c.text(b, x + W, gy + i * d, 14, col, 'right');
		});
	} else if (tab === 'crew') {
		c.text('THE CREW', 16, 10, 22, P.amber, 'left', true);
		c.text(`${v.crew[0]} aboard of ${v.crew[1]} bunks. ${v.crew[2]} of ${v.crew[3]} posts filled. ${v.teams[0]} of ${v.teams[1]} repair teams out, ${v.teams[2]} jobs waiting.`, 18, 42, 13, P.lit);
		const cw = (w - 40) / 3;
		([['RESTED', v.rest], ['FED', v.food], ['COMFORT', v.comfort]] as [string, number][]).forEach(([n, k], i) => c.row(n, pct(k), k, health(k), 20 + i * cw, 70, cw - 18, 14, 18));
		const all = now.base ? now.base.crew : [], rows = math.max(1, math.floor((h - 130) / 24));
		all.forEach((k, i) => {
			if (i >= rows * 2) return;
			const x = 20 + i.idiv(rows) * (w / 2), y = 118 + (i % rows) * 24;
			const at = now.base!.rooms.find((q) => q.id === k.station);
			c.rect(x, y, w / 2 - 30, 20, P.low, 0.6);
			c.text(k.name.upper(), x + 8, y + 3, 13, P.white);
			c.text(`${k.role.upper()}${at ? `, ${at.name.upper()}` : ''}`, x + w / 2 - 38, y + 4, 11, P.mid, 'right');
		});
	}
	c.finish();
}

/* ---------------- tabs and switches ---------------- */

const TABS: [Tab, string][] = [['view', 'VIEW'], ['ship', 'SHIP'], ['engine', 'ENGINE'], ['tactical', 'TACTICAL'], ['map', 'MAP'], ['crew', 'CREW']];
const LEFT = 0.42;
TABS.forEach(([k, n], i) => {
	const b = button(row, n, new UDim2((LEFT / 7) * i, 8, 0, 6), new UDim2(LEFT / 7, -5, 1, -12), () => {
		if (k === 'view') {
			if (tab !== 'view') pick(tab);
		} else pick(k);
	}, C.amber, 12);
	b.ZIndex = 5;
	b.Font = Enum.Font.Code;
	round(b, 4);
	tabs.set(k, b);
});
{
	const b = button(row, 'YARD', new UDim2((LEFT / 7) * 6, 8, 0, 6), new UDim2(LEFT / 7, -5, 1, -12), () => panels.open('yard'), C.cyan, 12);
	b.ZIndex = 5;
	round(b, 4);
}
/** Key, switch, name, and what it does. */
export const SWITCH: [Enum.KeyCode, string, string, string][] = [
	[Enum.KeyCode.R, 'od', 'OVERDRIVE', 'More speed for more fuel and heat. Press again for the next stage. Stages 2 and 3 need the engine 80% charged.'],
	[Enum.KeyCode.H, 'horn', 'HORN', 'Stuns and scatters small creatures close by.'],
	[Enum.KeyCode.F, 'smoke', 'SMOKE', 'A smoke cloud: hits do a third less and hunters lose track of you.'],
	[Enum.KeyCode.T, 'sand', 'SAND', 'Sand on the tracks for grip on ice, mud and glass.'],
	[Enum.KeyCode.C, 'halon', 'HALON', 'Floods burning rooms with halon to put out fires. Uses water.'],
	[Enum.KeyCode.V, 'drill', 'DRILL', 'Lowers the drill to pump crude oil. Stop the ship first.'],
	[Enum.KeyCode.G, 'gate', 'GATE', 'Asks Gate Control to open the doors.'],
	[Enum.KeyCode.L, 'lights', 'LIGHTS', 'The floodlights.'],
	[Enum.KeyCode.X, 'stop', 'STOP', 'All stop: lever to zero and brakes on.'],
];
export const flick = (w: string): void => (w === 'stop' ? act('lever', 0) : act('switch', w));
const tip = box(deck, new UDim2(1, -520, 1, -(BAR + ROW + 42)), U(508, 34), '#04120d', 0.05);
tip.ZIndex = 12;
tip.Visible = false;
round(tip, 5);
edge(tip, C.cyan, 1);
const tipT = label(tip, '', U(10, 0), new UDim2(1, -20, 1, 0), 12, P.white);
tipT.TextWrapped = true;
const switches = SWITCH.map(([k, w, n, what], i) => {
	const each = (1 - LEFT) / SWITCH.size();
	const b = button(row, '', new UDim2(LEFT + each * i, 6 - i * 1.4, 0, 6), new UDim2(each, -6, 1, -12), () => flick(w), w === 'stop' ? C.red : C.edge);
	b.ZIndex = 5;
	b.BackgroundColor3 = hex('#1a2026');
	round(b, 4);
	const led = box(b, new UDim2(0, 5, 0.5, -4), U(8, 8), '#28313a');
	led.ZIndex = 7;
	round(led, 4);
	const wait = box(b, new UDim2(), UDim2.fromScale(0, 1), '#5a2a1a', 0.35);
	wait.ZIndex = 6;
	const t = label(b, n, U(17, hud.touch ? 0 : -5), new UDim2(1, -18, 1, 0), 11, w === 'stop' ? C.red : C.text);
	t.ZIndex = 7;
	if (!hud.touch) label(b, k.Name, U(17, 7), new UDim2(1, -18, 1, 0), 10, C.dim).ZIndex = 7;
	b.MouseEnter.Connect(() => {
		tipT.Text = what;
		tip.Visible = true;
	});
	b.MouseLeave.Connect(() => {
		if (tipT.Text === what) tip.Visible = false;
	});
	return { w, led, wait, edge: b.FindFirstChildOfClass('UIStroke') as UIStroke };
});

/* ---------------- the status bar ---------------- */

/** Where each section goes: start and width as a share of the bar. */
const part = (x: number, w: number): Frame => well(foot, new UDim2(x, 8, 0, 13), new UDim2(w, -12, 1, -22), 4);
const named = (f: Frame, n: string): void => {
	const t = label(f, n, new UDim2(0, 0, 1, -15), new UDim2(1, 0, 0, 13), 11, '#8a94a0', true);
	t.TextXAlignment = Enum.TextXAlignment.Center;
	t.ZIndex = 6;
};
const hullF = part(0, 0.165), driveF = part(0.165, 0.245), faceF = part(0.41, 0.095), cardF = part(0.505, 0.3), tankF = part(0.805, 0.19);
named(hullF, 'HULL');
named(driveF, 'DRIVE');
named(tankF, 'SUPPLY');

const number = (f: Frame, x: UDim2, w: UDim2, px: number): TextLabel => {
	const t = label(f, '', x, w, px, '#ff5a3c', true);
	t.ZIndex = 6;
	t.TextStrokeTransparency = 0;
	t.TextStrokeColor3 = hex('#3a0a04');
	t.TextXAlignment = Enum.TextXAlignment.Center;
	return t;
};
const hullN = number(hullF, U(0, 6), new UDim2(1, 0, 0, 48), 46);
const hullC = new Canvas(hullF, U(10, 60), new UDim2(1, -20, 0, 26));
const speedN = number(driveF, U(6, 4), new UDim2(0.46, 0, 0, 44), 40);
const speedU = label(driveF, 'KM/H', new UDim2(0.46, 6, 0, 12), U(60, 14), 12, '#8a94a0');
speedU.ZIndex = 6;
const driveC = new Canvas(driveF, new UDim2(), UDim2.fromScale(1, 1));
/** The lever: click a notch, or W and S. */
const NOTCH: [string, number][] = [['REV', -0.5], ['STOP', 0], ['SLOW', 0.25], ['HALF', 0.5], ['FULL', 0.75], ['MAX', 1]];
const notches = NOTCH.map(([n, v], i) => {
	const b = button(driveF, n, new UDim2(i / 6, 5, 0, 62), new UDim2(1 / 6, -6, 0, 22), () => act('lever', v), C.edge, 11);
	b.ZIndex = 6;
	b.TextWrapped = false;
	round(b, 3);
	return b;
});

const cards: { f: TextButton; name: TextLabel; cost: TextLabel }[] = [];
for (let i = 0; i < 4; i++) {
	const f = button(cardF, '', new UDim2(i / 4, 5, 0, 7), new UDim2(0.25, -8, 0, 62), () => hud.onCard(i), C.edge);
	f.ZIndex = 5;
	round(f, 5);
	const name = label(f, '', U(5, 18), new UDim2(1, -8, 1, -20), 12, C.text);
	name.TextWrapped = true;
	name.TextYAlignment = Enum.TextYAlignment.Top;
	name.ZIndex = 6;
	const cost = label(f, '', U(5, 3), new UDim2(1, -8, 0, 13), 11, C.amber);
	cost.ZIndex = 6;
	cards.push({ f, name, cost });
}
const nrgC = new Canvas(cardF, U(8, 76), new UDim2(1, -16, 0, 20));
const tankC = new Canvas(tankF, U(10, 6), new UDim2(1, -20, 1, -22));

/* ---------------- the face ---------------- */

const faceBox = box(faceF, new UDim2(0.5, -44, 0, 4), U(88, 88), '#1a2620');
faceBox.ZIndex = 5;
faceBox.ClipsDescendants = true;
round(faceBox, 5);
const face = new Canvas(faceBox, new UDim2(), UDim2.fromScale(1, 1), 5);
const pilotT = label(faceF, '', new UDim2(0, 0, 1, -15), new UDim2(1, 0, 0, 13), 10, '#8a94a0');
pilotT.TextXAlignment = Enum.TextXAlignment.Center;
pilotT.TextTruncate = Enum.TextTruncate.AtEnd;
pilotT.ZIndex = 6;
let ouch = 0, look = 0, shut = 0;
/** The pilot: eyes to the next turn, mouth going when the radio does, worse for wear as the hull goes. */
function drawFace(s: State): void {
	const k = s.hp / math.max(1, s.maxHp), c = face, u = 5.5, t = os.clock();
	const px = (x: number, y: number, w: number, h: number, col: string): void => {
		c.rect(math.floor(x * u), math.floor(y * u), math.ceil(w * u), math.ceil(h * u), col);
	};
	const skin = ouch > 0 ? '#e08a6a' : k < 0.3 ? '#b88a70' : '#d0a080', low = ouch > 0 ? '#b06048' : '#a87858';
	c.start();
	// Collar, neck, ears, head.
	px(1, 13.4, 14, 3, '#3a4a58');
	px(3, 13, 10, 1.4, '#59697a');
	px(6, 12, 4, 2, low);
	px(2.4, 6, 11.2, 3, low);
	px(3.4, 3, 9.2, 9, skin);
	px(4.4, 11.4, 7.2, 1.6, skin);
	px(3.4, 8.4, 1.4, 3, low);
	px(11.2, 8.4, 1.4, 3, low);
	// The cap, its badge, the headset.
	px(2.8, 1.2, 10.4, 3, '#2c3844');
	px(2, 3.8, 12, 1, '#1a222a');
	px(7, 1.9, 2, 1.5, C.amber);
	px(1.6, 5.4, 1.6, 3.6, '#15191d');
	px(2.2, 9, 0.8, 2.4, '#15191d');
	px(3, 11, 2, 0.8, '#15191d');
	// Brows and eyes.
	const cross = k < 0.5 || s.wave.phase === 'surge';
	for (const e of [4.6, 9]) {
		px(e, cross ? 5.6 : 5.2, 2.6, 0.7, '#4a3020');
		if (ouch > 0 || shut > 0) px(e, 6.9, 2.6, 0.6, '#4a3020');
		else {
			px(e, 6.3, 2.6, 1.6, '#f4f4ee');
			px(e + 0.8 + look * 0.8, 6.4, 1.1, 1.4, '#1a2a3a');
		}
	}
	px(7.4, 7.4, 1.2, 2.2, low);
	// The mouth.
	const talk = s.radio !== undefined && (t * 7) % 1 < 0.5;
	if (ouch > 0) {
		px(5.8, 10.2, 4.4, 1.7, '#3a1010');
		px(6.1, 10.3, 3.8, 0.5, '#f4f4ee');
	} else if (talk) px(6.4, 10.1, 3.2, 1.4, '#3a1010');
	else px(6, k < 0.5 ? 10.7 : 10.5, 4, 0.6, '#7a4030');
	// Cuts, soot and blood.
	if (k < 0.75) px(10.4, 8.6, 1.6, 0.5, '#a02818');
	if (k < 0.55) {
		px(4, 4.8, 0.8, 3, '#a02818');
		px(5, 9.4, 1.4, 1, '#5a4a40');
	}
	if (k < 0.35) {
		px(8.6, 4.6, 0.7, 5, '#b02a1a');
		px(3.6, 8, 0.8, 3.4, '#8a1a10');
		px(10, 10, 1.6, 1.4, '#5a4a40');
	}
	if (s.dead) px(3.4, 6, 9.2, 0.9, '#3a1010');
	c.finish();
}

/* ---------------- keeping it going ---------------- */

export let on = false;
let lit = 0, hpWas = -1, second = 0, beat = 0, turnAt = 0, flash = 0;
export function show(v: boolean): void {
	if (on === v) return;
	on = v;
	deck.Visible = v;
	hud.dock(v ? WING + 18 : undefined);
	// The chat and the player list would sit on the monitors.
	pcall(() => {
		StarterGui.SetCoreGuiEnabled(Enum.CoreGuiType.Chat, !v);
		StarterGui.SetCoreGuiEnabled(Enum.CoreGuiType.PlayerList, !v);
	});
	tip.Visible = false;
	if (v) {
		lit = 0;
		hpWas = -1;
		// Always the view first.
		tab = 'ship';
		pick('view');
		if (now.s) state(now.s);
		for (const m of monitors) paintPage(m);
	} else screens.embed();
}
/** Nothing over the glass? */
export const clear = (): boolean => tab === 'view';
/** Which way the rudder's over (-1 to 1): the wheel in your hands, for the bar's marker. */
export const rudder = { at: 0 };

export function state(s: State): void {
	const k = s.hp / math.max(1, s.maxHp);
	if (hpWas >= 0 && hpWas - k > 0.004) {
		ouch = 0.7;
		flash = math.min(1, flash + (hpWas - k) * 12 + 0.25);
	}
	hpWas = k;
	if (!on) return;
	hullN.Text = `${math.floor(k * 100 + 0.5)}%`;
	hullN.TextColor3 = hex(k < 0.3 && blink() ? '#ffd0c0' : '#ff5a3c');
	hullC.start();
	const w = (room().X * 0.165) - 32;
	hullC.cells(0, 0, w, 9, k, health(k), 14);
	if (s.maxShield > 0) hullC.cells(0, 13, w, 7, s.shield / s.maxShield, P.cyan, 14);
	hullC.finish();
	speedN.Text = `${kmh(s.speed)}`;
	speedU.Text = s.speed < -0.5 ? 'KM/H REV' : 'KM/H';
	let near = 0;
	NOTCH.forEach(([, v], i) => {
		if (math.abs(v - s.lever) < math.abs(NOTCH[near][1] - s.lever)) near = i;
	});
	notches.forEach((b, i) => {
		b.BackgroundColor3 = hex(i === near ? (NOTCH[i][1] < 0 ? C.red : C.amber) : '#1a2026');
		b.TextColor3 = hex(i === near ? '#14181b' : C.text);
	});
	cards.forEach((c, i) => {
		const q = s.hand[i];
		c.f.Visible = q !== undefined;
		if (!q) return;
		const can = s.energy >= q.cost;
		c.name.Text = q.name;
		c.cost.Text = hud.touch ? `COST ${q.cost}` : `[${i + 1}] COST ${q.cost}`;
		c.name.TextColor3 = hex(can ? C.text : C.dim);
		(c.f.FindFirstChildOfClass('UIStroke') as UIStroke).Color = hex(can ? C.amber : '#2a3238');
	});
	nrgC.start();
	const nw = room().X * 0.3 - 28;
	nrgC.text('ENERGY', 0, 0, 11, '#8a94a0');
	nrgC.cells(48, 1, nw - 48, 10, s.energy / math.max(1, s.maxE), '#a878ff', math.max(4, math.floor(s.maxE)));
	nrgC.finish();
	tankC.start();
	const tw = room().X * 0.19 - 32;
	const tanks: [string, number, string, string][] = [
		['FUEL', s.fuel, s.fuel < 0.15 ? P.red : P.amber, pct(s.fuel)], ['WATER', s.water, P.cyan, pct(s.water)], ['CHARGE', s.ship.charge, P.lit, pct(s.ship.charge)],
		['CREW', s.ship.crew[2] / math.max(1, s.ship.crew[3]), P.lit, `${s.ship.crew[2]}/${s.ship.crew[3]}`],
	];
	tanks.forEach(([n, v, col, t], i) => {
		tankC.text(n, 0, i * 20, 12, '#a8b2bc');
		tankC.cells(50, i * 20 + 2, tw - 50 - 58, 10, v, col, 10);
		tankC.text(t, tw, i * 20, 12, col, 'right');
	});
	tankC.finish();
	pilotT.Text = s.ship.pilot.upper();
	lampAt.forEach(([, f], i) => {
		const q = f(s), hot = q === 2 ? (blink() ? '#ff4a34' : '#7a1c12') : q === 1 ? '#ffb030' : '#15191d';
		lamps[i].f.BackgroundColor3 = hex(hot);
		lamps[i].t.TextColor3 = hex(q > 0 ? '#1a0c08' : '#5a656e');
	});
	jobT.Text = s.mission.title.upper();
	const m = s.mission, d = m.x !== undefined && m.y !== undefined ? math.sqrt((m.x - s.x) ** 2 + (m.y - s.y) ** 2) : undefined;
	jobD.Text = s.course && s.cue ? `${s.cue.text}   ${far(s.cue.left)} left` : s.gate !== undefined ? 'Press GATE to open the doors, then drive out' : d !== undefined ? `${far(d)} away. Open MAP to set a course` : m.text;
	alarm.Text = s.dead ? `HULL LOST. BACK ON THE ROAD IN ${math.ceil(s.back)}` : s.wave.phase === 'surge' ? (s.wave.dead ? 'DEAD WAVE. OUTRUN IT' : `HORDE ${s.wave.n}`) : s.wave.phase === 'warning' ? `HORDE INCOMING IN ${math.ceil(s.wave.t)}` : s.storm === 'active' ? 'STORM' : '';
	const r = s.radio;
	rad.Visible = r !== undefined && tab === 'view';
	if (r) {
		radN.Text = r.who.upper();
		radN.TextColor3 = hex(r.color);
		radE.Color = hex(r.color);
		radT.Text = r.text;
	}
	const wants: Record<string, boolean> = { gate: s.gate !== undefined, halon: s.ship.fire.size() > 0, horn: s.near > 4, stop: false };
	const live: Record<string, boolean> = { od: s.od > 0, drill: s.drill, lights: s.lights, stop: s.lever === 0 };
	for (const q of switches) {
		const cool = s.ship.cool[q.w] ?? 0;
		q.wait.Size = UDim2.fromScale(math.clamp(cool, 0, 1), 1);
		const go = live[q.w] === true, ask = wants[q.w] === true && cool <= 0;
		q.led.BackgroundColor3 = hex(go ? (q.w === 'stop' ? C.red : C.amber) : ask && blink() ? C.green : '#28313a');
		q.edge.Color = hex(q.w === 'stop' ? C.red : go ? C.amber : ask ? C.green : C.edge);
	}
}

const NAMES: Record<number, string> = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
function drawCompass(s: State): void {
	const c = compass, W = COMP, h = TOP - 13, mine = (math.deg(ship.rot) + 450) % 360, k = 2.6;
	const off = (b: number): number => ((b - mine + 540) % 360) - 180;
	c.start();
	for (let b = 0; b < 360; b += 15) {
		const x = W / 2 + off(b) * k;
		if (x < -10 || x > W + 10) continue;
		const n = NAMES[b];
		c.rect(math.floor(x), h - (n !== undefined ? 9 : 6), 1, n !== undefined ? 9 : 6, P.mid);
		c.text(n ?? deg3(b), x, n !== undefined ? 5 : 8, n !== undefined ? 14 : 10, n !== undefined ? P.lit : P.mid, 'center');
	}
	const pin = (x: number, y: number, col: string): void => {
		c.rect(math.clamp(W / 2 + off(bearing(x - ship.x, y - ship.y)) * k, 5, W - 5), h - 5, 8, 8, col, 0, 45);
	};
	if (s.mission.x !== undefined && s.mission.y !== undefined) pin(s.mission.x, s.mission.y, C.amber);
	if (s.pts.size() > 0) pin(s.pts[math.min(1, s.pts.size() - 1)][0], s.pts[math.min(1, s.pts.size() - 1)][1], C.cyan);
	c.rect(W / 2 - 1, 0, 2, h, C.red, 0.2);
	c.finish();
}
/** Cracks in the glass as the hull goes. */
const CRACK: [number, number, number, number, number][] = [
	// hull under this, then from and to (shares of the glass)
	[0.6, 1, 0.1, 0.93, 0.17], [0.6, 0.93, 0.17, 0.9, 0.29], [0.6, 0.93, 0.17, 0.86, 0.15], [0.4, 0, 0.8, 0.07, 0.72], [0.4, 0.07, 0.72, 0.09, 0.6], [0.4, 0.07, 0.72, 0.15, 0.74], [0.4, 0.15, 0.74, 0.19, 0.68],
	[0.2, 0.86, 0.15, 0.8, 0.22], [0.2, 0.9, 0.29, 0.94, 0.41], [0.2, 0, 0.12, 0.08, 0.16], [0.2, 0.08, 0.16, 0.12, 0.28],
];
function drawMarks(s: State): void {
	const r = room(), w = r.X - WING * 2, h = r.Y - TOP - BAR - ROW, k = s.hp / math.max(1, s.maxHp), c = marks;
	c.start();
	if (tab === 'view') {
		for (const x of [-1, 1]) {
			c.rect(w / 2 + x * 46 - (x < 0 ? 22 : 0), h * 0.46, 22, 2, C.cyan, 0.45);
			c.rect(w / 2 + x * 46 - (x < 0 ? 0 : 2), h * 0.46, 2, 8, C.cyan, 0.45);
		}
		// Which way to turn, when there's a course.
		const p = s.pts[math.min(1, s.pts.size() - 1)];
		if (s.course && p) {
			const off = ((bearing(p[0] - ship.x, p[1] - ship.y) - (math.deg(ship.rot) + 450) % 360 + 540) % 360) - 180;
			if (math.abs(off) > 6) {
				const d = off > 0 ? 1 : -1, x = w / 2 + d * w * 0.33;
				for (let i = 0; i < 3; i++) {
					const see = 0.1 + ((i - os.clock() * 4) % 3) * 0.28;
					c.line(x + d * i * 16, h * 0.46 - 14, x + d * (i * 16 + 12), h * 0.46, 4, C.cyan, see);
					c.line(x + d * i * 16, h * 0.46 + 14, x + d * (i * 16 + 12), h * 0.46, 4, C.cyan, see);
				}
			}
		}
	}
	for (const [at, x0, y0, x1, y1] of CRACK) if (k < at) c.line(x0 * w, y0 * h, x1 * w, y1 * h, 2, '#dff4ff', 0.35);
	c.finish();
}

export function tick(dt: number): void {
	const s = now.s;
	if (s) {
		second += dt;
		if (second >= 1) {
			second = 0;
			log.push({ v: kmh(s.speed), hull: (s.hp / math.max(1, s.maxHp)) * 100, fuel: s.fuel * 100, near: s.near });
			if (log.size() > 180) log.shift();
		}
	}
	if (!on || !s) return;
	lit += dt;
	ouch = math.max(0, ouch - dt);
	flash = math.max(0, flash - dt * 1.8);
	shut = shut > 0 ? shut - dt : math.random() < dt * 0.28 ? 0.13 : 0;
	const p = s.pts[math.min(1, s.pts.size() - 1)];
	const off = rudder.at !== 0 ? rudder.at * 60 : s.course && p ? ((bearing(p[0] - ship.x, p[1] - ship.y) - (math.deg(ship.rot) + 450) % 360 + 540) % 360) - 180 : math.sin(os.clock() * 0.7) * 20;
	look += (math.clamp(off / 40, -1, 1) - look) * math.min(1, dt * 6);
	const k = s.hp / math.max(1, s.maxHp);
	red.BackgroundTransparency = 1 - math.min(0.3, flash * 0.25 + (k < 0.25 && !s.dead ? 0.05 + math.sin(os.clock() * 3) * 0.035 : 0));
	drawCompass(s);
	driveC.start();
	const dw = room().X * 0.245 - 12;
	driveC.rect(10, 53, dw - 20, 3, '#2a333b');
	driveC.rect(dw / 2 - 1, 50, 2, 9, '#6a7580');
	driveC.rect(dw / 2 + rudder.at * (dw / 2 - 18) - 4, 49, 9, 11, C.amber);
	driveC.text(s.helm === '' ? '' : s.course ? 'AUTOPILOT' : 'MANUAL', dw - 8, 12, 12, s.course ? P.cyan : P.amber, 'right');
	driveC.text(s.od > 0 ? `OVERDRIVE ${s.od}` : `ORDER ${math.floor(s.lever * 100)}%`, dw - 8, 28, 12, s.od > 0 ? P.red : '#a8b2bc', 'right');
	driveC.finish();
	// The screens come on one after another, and jitter when the hull's nearly gone.
	monitors.forEach((m, i) => {
		const t = lit - i * 0.09, weak = k < 0.25 && math.random() < 0.05 ? 0.35 : 0;
		m.dark.BackgroundTransparency = math.clamp(t / 0.32, 0, 1) - weak;
		m.led.BackgroundColor3 = hex(t > 0.3 ? P.lit : '#5a2a1a');
	});
	beat += dt;
	if (beat < 0.04) return;
	beat = 0;
	// One thing a turn, so no single frame does it all.
	turnAt = (turnAt + 1) % 7;
	if (turnAt < 4) {
		if (now.s) paintPage(monitors[turnAt]);
	} else if (turnAt === 4) drawFace(s);
	else if (turnAt === 5) {
		if (tab === 'tactical') tac?.t.draw(0.28);
		else paintBig();
	} else drawMarks(s);
}
