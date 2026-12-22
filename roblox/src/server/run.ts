import { Players } from '@rbxts/services';
import { grantReward } from '../shared/sim/game/chests';
import { openPack } from '../shared/sim/game/actions';
import { CARDS } from '../shared/sim/game/cards';
import type { Enemy, Reward } from '../shared/sim/game/entities';
import { Game } from '../shared/sim/game/game';
import { deserialize, loadSave, saveGame } from '../shared/sim/game/save';
import { beatById, CAST, nextLine, radioTime, tickStory } from '../shared/sim/game/story';
import type { Tank } from '../shared/sim/game/tank';
import { installHandlers, stepWorld } from '../shared/sim/game/systems/step';
import { damageEnemy, healPlayer } from '../shared/sim/game/systems/damage';
import { rarityName } from '../shared/sim/shared/rarity';
import { getItem } from '../shared/sim/shared/items';
import { WEAPONS } from '../shared/sim/shared/weapons';
import { mountWeapon } from '../shared/sim/game/actions';
import { canMount, MODULES } from '../shared/sim/game/defs';
import { newWeapon } from '../shared/sim/game/templates';
import { magOf } from '../shared/sim/game/systems/gunner';
import { kindIndex } from '../shared/play/kinds';
import { COMPANIONS, RANKS, rankOf, rate } from '../shared/play/rank';
import { FLAG, packSnap, type Body, type Snap } from '../shared/play/wire';
import { mates } from './mates';
import { fxE, saysE, snapE } from './net';

/** The game going on in this server: one Titan, everyone aboard her crew. */

export const STEP = 1 / 20;
/** How far off things are still sent (m). */
const SIGHT = 420;
const MOST = 170;

export let g!: Game;

export function toast(text: string, color = '#ffffff', to?: Player): void {
	if (to) saysE.FireClient(to, 'toast', text, color);
	else saysE.FireAllClients('toast', text, color);
}

/* ---------------- choices ---------------- */

interface Offer {
	id: number;
	title: string;
	rewards: Reward[];
	left: number;
}
let offer: Offer | undefined;
let offers = 0;
const waiting: Offer[] = [];

function wordsFor(r: Reward): { name: string; what: string } {
	if (r.type === 'items') return { name: 'Materials', what: r.stacks.map((s) => `${s.n} ${getItem(s.id).name}`).join(', ') };
	if (r.type === 'weapon') return { name: `${rarityName(r.item.rarity)} ${WEAPONS[r.item.key].name}`, what: `A ${WEAPONS[r.item.key].size} gun. It goes on the first mount that takes it.` };
	if (r.type === 'crew') return { name: r.crew.name, what: `Joins the crew: ${r.crew.role}, level ${r.crew.level}.` };
	if (r.type === 'tech') return { name: `${r.n} Salvaged Tech`, what: 'For the big upgrades.' };
	const c = CARDS[r.id];
	return { name: c ? c.name : r.id, what: c ? c.text.gsub('[{}]', '')[0] : 'A battle card.' };
}

function nextOffer(): void {
	offer = waiting.shift();
	if (offer) sendOffer();
}

export function sendOffer(to?: Player): void {
	if (!offer) return;
	const msg = { id: offer.id, title: offer.title, options: offer.rewards.map(wordsFor) };
	if (to) saysE.FireClient(to, 'offer', msg);
	else saysE.FireAllClients('offer', msg);
}

function choose(title: string, rewards: Reward[]): void {
	waiting.push({ id: ++offers, title, rewards, left: 45 });
	if (!offer) nextOffer();
}

export function pick(id: number, i: number): void {
	if (!offer || offer.id !== id) return;
	const r = offer.rewards[i];
	if (!r) return;
	toast(`+ ${grantReward(g, r)}`, '#69f0ae');
	saysE.FireAllClients('offer');
	nextOffer();
}

/* ---------------- starting and saving ---------------- */

export function begin(seed: number): void {
	const d = loadSave();
	let made: Game | undefined;
	if (d) {
		const [ok, e] = pcall(() => {
			made = deserialize(d);
		});
		if (!ok) warn(`IRONCRAWL: that save wouldn't load, so this is a fresh start: ${e}`);
	}
	g = made ?? new Game(seed);
	g.hooks.toast = (text, color) => toast(text, color ?? '#ffffff');
	g.hooks.sound = (name, x, y, vol) => saysE.FireAllClients('sound', name, x, y, vol);
	g.hooks.levelUp = (r) => {
		saysE.FireAllClients('level', r.level, r.modules.map((m) => m.name), r.features.map((f) => f.name));
	};
	g.hooks.chest = (kind, rewards, choice) => {
		if (choice) {
			choose('SALVAGE: PICK ONE', rewards);
			return;
		}
		for (const r of rewards) toast(`+ ${grantReward(g, r)}`, '#ffd740');
		void kind;
	};
	g.hooks.died = () => saysE.FireAllClients('died');
	g.hooks.victory = () => saysE.FireAllClients('victory');
	g.hooks.enterDeadZone = () => toast('The Dead Zone gate is dark here.', '#ff8a80');
	installHandlers(g);
	arm();
}

export function save(): boolean {
	return g !== undefined && saveGame(g);
}

/** A mount with nothing on it is no use to anyone: the armory's best goes up, or a plain gun off the rack. */
export function arm(): void {
	for (const m of g.player.modules) {
		const d = MODULES[m.key];
		if (!d || !m.built || m.weapon || !d.hardpoint) continue;
		let best = -1, score = -1;
		for (const w of g.armory) {
			if (!canMount(d, WEAPONS[w.key].size) || w.rarity <= score) continue;
			best = w.uid;
			score = w.rarity;
		}
		if (best >= 0) mountWeapon(g, m.id, best);
		else {
			m.weapon = newWeapon(d.hardpoint === 'heavy' ? 'howitzer' : d.hardpoint === 'medium' ? 'missile_pod' : 'autocannon');
			m.aim = g.player.rot;
			g.player.version++;
			g.applyCrew();
		}
	}
}

/* ---------------- rank and companions ---------------- */

export const score = (): number => rate(g.player.modules);

function ranks(): void {
	const now = rankOf(score());
	const had = g.objectiveCounters.titan_rank ?? 0;
	if (now <= had) return;
	g.objectiveCounters.titan_rank = had + 1;
	const r = RANKS[had + 1];
	for (const [k, n] of pairs(r.crate)) g.give(k, n, true);
	const c = r.companion !== undefined ? COMPANIONS[r.companion] : undefined;
	saysE.FireAllClients('rank', had + 1, r.name, c ? c.name : '', c ? c.what : '');
	g.hooks.sound('levelup');
}

let marked = 0;
let slow = 0, zap = 0, stomp = 0, dig = 0;
export const markedId = (): number => marked;

/** What the companions out with the crew are doing, a second at a time (each counts once, however many have it out). */
function companions(dt: number): void {
	const out = new Set<string>();
	for (const [, m] of mates) for (const c of m.companions) out.add(c);
	const p = g.player;
	marked = 0;
	if (p.dead) return;
	if (out.has('rivet')) healPlayer(g, p.stats.maxHp * 0.0012 * dt, false);
	if (out.has('clip')) for (const m of p.modules) if (g.gunners.has(m.id)) {
		const mg = magOf(g, m);
		if (mg.reload > 0.05) mg.reload = math.max(0.05, mg.reload - dt * 0.5);
	}
	if (out.has('boiler') && math.abs(p.speed) > 1) g.titan.fuel = math.min(2000, g.titan.fuel + 0.35 * dt);
	if (out.has('drum')) g.helm.heat = math.max(0, g.helm.heat - 0.02 * dt);
	if (out.has('moth')) for (const c of g.crew) if (c.injured > 0) c.injured = math.max(0.1, c.injured - dt * 2);
	if (out.has('mole')) p.addBuff('harvestUp', 1, 0.6);
	if (out.has('biscuit') && math.abs(p.speed) > 3) {
		dig += dt;
		if (dig >= 9) {
			dig = 0;
			g.give('scrap', 1 + math.floor(g.commander.level / 6), true);
		}
	}
	if (out.has('kite')) {
		let worst: Enemy | undefined;
		for (const e of g.enemiesNear(p.x, p.y, 260)) if (e.hp > 0 && !e.burrowed && (!worst || e.maxHp > worst.maxHp)) worst = e;
		if (worst) {
			marked = worst.id;
			if (!worst.boss && !worst.titan) damageEnemy(g, worst, worst.maxHp * 0.01 * dt, { silent: true, srcTank: p.id });
		}
	}
	zap -= dt;
	if (out.has('sparky') && zap <= 0) {
		for (const e of g.enemiesNear(p.x, p.y, 70)) {
			if (e.hp <= 0 || (!e.latch && p.edgeDist(e.x, e.y) > 4)) continue;
			zap = 1.6;
			g.fx.push({ t: 'bolt', pts: [{ x: p.x, y: p.y }, { x: e.x, y: e.y }], color: '#80d8ff' });
			damageEnemy(g, e, 30 + g.commander.level * 8, { srcTank: p.id });
			break;
		}
	}
	stomp -= dt;
	if (out.has('pebble') && stomp <= 0) {
		let n = 0;
		for (const e of g.enemiesNear(p.x, p.y, 110)) {
			if (e.hp <= 0 || e.boss || e.titan || p.edgeDist(e.x, e.y) > 35) continue;
			e.stun = math.max(e.stun, 1.6);
			n++;
		}
		if (n > 3) {
			stomp = 18;
			g.fx.push({ t: 'ring', x: p.x, y: p.y, r: 85, color: '#e040fb' });
		}
	}
}

/* ---------------- shots, as the players see them ---------------- */

const shots = new Set<number>();
const shown = new Set<number>();

function near(x: number, y: number, d: number): boolean {
	return math.abs(x - g.player.x) < d && math.abs(y - g.player.y) < d;
}

/** Where a shot is headed: its aim point if it lobs, else its target or as far as it goes. */
function reach(p: Game['projectiles'][number]): number {
	if (p.arc) return math.sqrt((p.tx - p.x) ** 2 + (p.ty - p.y) ** 2);
	if (p.srcTank === g.player.id) {
		for (const [, gn] of g.gunners) if (gn.wkey === p.wkey) return math.sqrt((gn.aim.x - p.x) ** 2 + (gn.aim.y - p.y) ** 2);
		const e = p.targetId !== 0 ? g.enemyById(p.targetId) : undefined;
		if (e) return math.sqrt((e.x - p.x) ** 2 + (e.y - p.y) ** 2);
	}
	return math.sqrt(p.vx * p.vx + p.vy * p.vy) * p.maxLife * 0.8;
}

export function flushFx(): void {
	const out: defined[] = [];
	for (const f of g.fx) {
		if (out.size() > 70) break;
		if (f.t === 'boom') {
			if (near(f.x, f.y, 500)) out.push(['boom', f.x, f.y, f.r, f.color]);
		} else if (f.t === 'spark') {
			if (near(f.x, f.y, 160) && f.n > 1) out.push(['spark', f.x, f.y, f.color]);
		} else if (f.t === 'debris') {
			if (near(f.x, f.y, 250)) out.push(['debris', f.x, f.y, f.h, f.color]);
		} else if (f.t === 'beam') out.push(['beam', f.x0, f.y0, f.x1, f.y1, f.w, f.color]);
		else if (f.t === 'bolt') {
			const a = f.pts[0], b = f.pts[f.pts.size() - 1];
			if (a && b) out.push(['beam', a.x, a.y, b.x, b.y, 0.4, f.color]);
		} else if (f.t === 'ring') out.push(['ring', f.x, f.y, f.r, f.color]);
		else if (f.t === 'nuke') out.push(['nuke', f.x, f.y, f.r]);
		else if (f.t === 'strike') out.push(['strike', f.x, f.y, f.color]);
		else if (f.t === 'wave') out.push(['ring', f.x, f.y, f.r, f.color]);
		else if (f.t === 'shake') out.push(['shake', f.amt]);
	}
	g.fx.clear();
	const live = new Set<number>();
	for (const p of g.projectiles) {
		live.add(p.id);
		if (shots.has(p.id)) continue;
		shots.add(p.id);
		if (out.size() > 110 || !near(p.x, p.y, 450)) continue;
		const v = math.sqrt(p.vx * p.vx + p.vy * p.vy);
		out.push(['shot', p.id, p.x, p.y, p.vx, p.vy, v > 0.1 ? math.min(p.maxLife, reach(p) / v) : p.maxLife, p.arc, p.kind, p.color, p.size, p.team === 'player', p.srcTank === g.player.id]);
	}
	const gone: number[] = [];
	for (const id of shots) if (!live.has(id)) gone.push(id);
	for (const id of gone) shots.delete(id);
	if (gone.size() > 0) out.push(['gone', gone]);
	const tele = new Set<number>();
	for (const t of g.telegraphs) {
		tele.add(t.id);
		if (shown.has(t.id) || !near(t.x, t.y, 400)) continue;
		shown.add(t.id);
		out.push(['mark', t.x, t.y, t.shape === 'line', t.r, t.a, t.len, t.total - t.t, t.color, t.team === 'player']);
	}
	for (const id of shown) if (!tele.has(id)) shown.delete(id);
	if (out.size() > 0) fxE.FireAllClients(out);
}

/* ---------------- where everything is ---------------- */

function tankBody(t: Tank, kind: string, bodies: Body[]): void {
	const p = g.player;
	if (t.dead || !near(t.x, t.y, SIGHT + 80)) return;
	bodies.push({ id: 5000 + t.id, kind: kindIndex(kind), x: t.x - p.x, y: t.y - p.y, z: 0, face: t.rot, hp: math.clamp(t.hp / math.max(1, t.stats.maxHp), 0, 1), r: t.stats.length / 2, flags: t.hitFlash > 0 ? FLAG.HIT : 0 });
}

export function snapshot(): Snap {
	const p = g.player;
	const bodies: Body[] = [];
	const far: { e: Enemy; d: number }[] = [];
	for (const e of g.enemies) {
		if (e.hp <= 0 || e.colossus !== undefined && e.colossus !== 0 && !near(e.x, e.y, SIGHT * 2)) continue;
		const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
		if (d < (e.titan || e.boss ? SIGHT * SIGHT * 2 : SIGHT * SIGHT)) far.push({ e, d });
	}
	if (far.size() > MOST) far.sort((a, b) => a.d < b.d);
	for (let i = 0; i < math.min(MOST, far.size()); i++) {
		const e = far[i].e;
		let flags = 0;
		if (e.flying) flags += FLAG.FLYING;
		if (e.elite) flags += FLAG.ELITE;
		if (e.hitFlash > 0) flags += FLAG.HIT;
		if ((e.atkT ?? 9) < 0.35) flags += FLAG.ATTACK;
		if (e.latch) flags += FLAG.LATCHED;
		if (e.boss || e.titan) flags += FLAG.BOSS;
		if (e.burrowed) flags += FLAG.BURROWED;
		if (e.stun > 0) flags += FLAG.STUNNED;
		bodies.push({ id: e.id, kind: kindIndex(e.colossus !== undefined && e.colossus !== 0 ? 'weak' : e.kind), x: e.x - p.x, y: e.y - p.y, z: e.flying ? math.max(3, e.z) : 0, face: e.face, hp: math.clamp(e.hp / math.max(1, e.maxHp), 0, 1), r: math.min(80, e.r), flags });
	}
	for (const a of g.allies) {
		if (a.hp <= 0 || !near(a.x, a.y, SIGHT)) continue;
		bodies.push({ id: a.id, kind: kindIndex(`ally:${a.kind}`), x: a.x - p.x, y: a.y - p.y, z: a.kind === 'jet' ? 30 : a.kind === 'dragon' ? 22 : a.kind === 'drone' ? 12 : 0, face: a.rot, hp: math.clamp(a.hp / math.max(1, a.maxHp), 0, 1), r: a.kind === 'mech' ? 3 : a.kind === 'minitank' || a.kind === 'buggy' ? 2.6 : 1, flags: 0 });
	}
	for (const t of g.tanks) tankBody(t, `tank:${t.kind}`, bodies);
	if (g.outrider) tankBody(g.outrider, 'tank:outrider', bodies);
	for (const c of g.colossi) {
		if (!near(c.x, c.y, 900)) continue;
		bodies.push({ id: c.id, kind: kindIndex(`colossus:${c.kind}`), x: c.x - p.x, y: c.y - p.y, z: 0, face: c.rot, hp: 1, r: 150, flags: FLAG.BOSS + (c.burrowed > 0 ? FLAG.BURROWED : 0) });
	}
	const hg = g.gen.hangar;
	if (hg && near(hg.x, hg.y, 1700)) {
		const cs = g.compound;
		for (const b of cs.bases) tankBody(b.tank, 'tank:rival', bodies);
		cs.machines.forEach((m, i) => {
			if (near(m.x, m.y, SIGHT)) bodies.push({ id: 1000 + i, kind: kindIndex(m.kind === 'walker' || m.kind === 'mech' ? 'walker:home' : 'ally:minitank'), x: m.x - p.x, y: m.y - p.y, z: 0, face: m.rot, hp: 1, r: 3.4, flags: 0 });
		});
		cs.air.forEach((m, i) => {
			if (near(m.x, m.y, SIGHT)) bodies.push({ id: 1200 + i, kind: kindIndex('gunship:home'), x: m.x - p.x, y: m.y - p.y, z: m.z, face: m.rot, hp: 1, r: 5, flags: FLAG.FLYING });
		});
		let n = 0;
		cs.people.forEach((m, i) => {
			if (n >= 50 || !near(m.x, m.y, 150)) return;
			n++;
			bodies.push({ id: 2000 + i, kind: kindIndex('guard'), x: m.x - p.x, y: m.y - p.y, z: 0, face: m.face, hp: 1, r: 0.9, flags: 0 });
		});
	}
	const guns: Snap['guns'] = [];
	for (const m of p.modules) if (m.weapon && m.stats) guns.push({ id: m.id, aim: m.aim, recoil: math.clamp(m.recoil, 0, 1) });
	return { t: g.time, x: p.x, y: p.y, rot: p.rot, speed: p.speed, yaw: p.yawRate, guns, bodies };
}

/* ---------------- one step ---------------- */

let half = 0;

export function step(): void {
	stepWorld(g, STEP);
	companions(STEP);
	// Briefings don't stop the world here: everyone hears them over the radio, and any of the crew can hurry them on.
	const b = beatById(g.story.playing);
	tickStory(g, STEP);
	if (b && b.cinematic && g.story.cardT <= 0) {
		g.story.lineT += STEP;
		const l = b.lines[g.story.line];
		if (!l || g.story.lineT >= radioTime(l)) nextLine(g);
	}
	if (offer) {
		offer.left -= STEP;
		if (offer.left <= 0) pick(offer.id, 0);
	}
	slow += STEP;
	if (slow >= 1) {
		slow = 0;
		ranks();
		arm();
		if (g.packs.size() > 0 && !offer) {
			const o = openPack(g);
			if (o) choose('BATTLE CARD: PICK ONE', o.rewards);
		}
	}
	half++;
	if (half % 2 === 0 && Players.GetPlayers().size() > 0) {
		flushFx();
		snapE.FireAllClients(packSnap(snapshot()));
	} else if (g.fx.size() > 400) g.fx.clear();
}

export const radio = (): { who: string; title: string; color: string; text: string; big: boolean } | undefined => {
	const b = beatById(g.story.playing);
	const l = b?.lines[g.story.line];
	if (!b || !l) return undefined;
	const c = CAST[l.who];
	return { who: c.name, title: c.title, color: c.color, text: l.text, big: b.cinematic };
};

