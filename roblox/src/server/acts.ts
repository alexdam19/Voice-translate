import { Players } from '@rbxts/services';
import { buildBlock, buildBlock as whyNot, cancelBuild, choosePerk, craftRecipe, dismiss, hire, placeBuilding, refreshRecruits, removeModule, upgradeBlock, upgradeBuilding, upgradeCostOf, type Result } from '../shared/sim/game/actions';
import { awaken, expandHull, hireOfficer, hireTroops, hullCost, installPart, isDocked, PARTS, trade, TRADES } from '../shared/sim/game/campaign';
import { CARDS } from '../shared/sim/game/cards';
import { hireCost, PERK_BY_ID, ROLES } from '../shared/sim/game/crew';
import { buildLimit, isShopBuilding, MODULES, RECIPES } from '../shared/sim/game/defs';
import { nextLine } from '../shared/sim/game/story';
import { playCard } from '../shared/sim/game/systems/cards';
import { requestClearance } from '../shared/sim/game/systems/compound';
import { damageEnemy } from '../shared/sim/game/systems/damage';
import { ENGINE_PARTS, engineBlocked, engineCost, upgradeEngine, type EnginePart } from '../shared/sim/game/systems/engine';
import { setDrill } from '../shared/sim/game/systems/fuel';
import { gunAim, gunReload, gunsOf, gunSwitch, gunTrigger, leaveGun, takeGun } from '../shared/sim/game/systems/gunner';
import { cycleOverdrive, dumpHalon, fireSmoke, soundHorn, throwSand } from '../shared/sim/game/systems/helm';
import { callEscort, ESCORT_ORDER, ESCORTS, escortCap, escortUnits, type EscortKind } from '../shared/sim/game/systems/reinforce';
import { buildRobot, ROBOT_COST, robotBlocked, robotCap, robotsComing } from '../shared/sim/game/systems/robots';
import { activeSquads, setSquadOrder, squadStatus, squadUnits } from '../shared/sim/game/systems/squads';
import { SQUADS, type SquadOrder, type SquadType } from '../shared/sim/game/squads';
import { CAB, floorY, isGunStation, LIFTS } from '../shared/play/layout';
import { companionSlots, rankOf, unlockedCompanions } from '../shared/play/rank';
import { ship } from './hull';
import { mates, type Mate } from './mates';
import { saysE } from './net';
import { clearCourse, plot } from './plot';
import * as run from './run';

const { arm, pick, score, toast } = run;

/** What the crew can do. Everything here comes off the network, so nothing is taken on trust. */

export let helmsman: Player | undefined;
type Do = (p: Player, m: Mate, a: unknown, b: unknown, c: unknown) => void;

const num = (v: unknown, lo: number, hi: number): number | undefined => (typeIs(v, 'number') && v === v ? math.clamp(v, lo, hi) : undefined);
const say = (p: Player, r: Result | { ok: boolean; msg?: string } | string | undefined | void): void => {
	if (r === undefined) return;
	if (typeIs(r, 'string')) toast(r, '#ff8a80', p);
	else if (r.msg !== undefined && r.msg !== '') toast(r.msg, r.ok ? '#69f0ae' : '#ff8a80', p);
};
const rootOf = (p: Player): BasePart | undefined => p.Character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
const human = (p: Player): Humanoid | undefined => p.Character?.FindFirstChildOfClass('Humanoid');
const seatOf = (key: string): Seat | undefined => ship.FindFirstChild('Cabin')?.FindFirstChild(key) as Seat | undefined;

/** The simulation's gun controls work on "the" gunner: for a moment that's whoever asked. */
function asGunner(m: Mate, f: () => void): void {
	if (!m.gun || run.g.gunners.get(m.gun.id) !== m.gun) {
		m.gun = undefined;
		return;
	}
	const was = run.g.gunner;
	run.g.gunner = m.gun;
	f();
	run.g.gunner = was === m.gun ? undefined : was;
}

export function offGun(p: Player, m: Mate): void {
	if (m.gun && run.g.gunners.get(m.gun.id) === m.gun) {
		run.g.gunner = m.gun;
		run.g.gunner.kills = 0;
		leaveGun(run.g);
	}
	m.gun = undefined;
	saysE.FireClient(p, 'gun');
}

function onGun(p: Player, m: Mate, id?: number): void {
	const free = gunsOf(run.g).filter((k) => !run.g.gunners.has(k.id));
	const want = (id !== undefined ? free.find((k) => k.id === id) : undefined) ?? (id === undefined ? free[0] : undefined);
	if (!want) {
		toast(id === undefined ? 'Every gun is taken.' : 'That gun is taken, wrecked or has no crew.', '#ff8a80', p);
		return;
	}
	const was = run.g.gunner;
	run.g.gunner = undefined;
	const why = takeGun(run.g, want.id);
	if (why !== undefined) {
		run.g.gunner = was;
		toast(why, '#ff8a80', p);
		return;
	}
	m.gun = run.g.gunner;
	run.g.gunner = was;
	saysE.FireClient(p, 'gun', want.id);
}

function release(p: Player): void {
	if (helmsman !== p) return;
	helmsman = undefined;
	run.g.driveInput = { x: 0, y: 0, active: false };
}

function sit(p: Player, m: Mate, key: string): void {
	const seat = seatOf(key), h = human(p), r = rootOf(p);
	if (!seat || !h || !r || h.Health <= 0) return;
	if (seat.Occupant) {
		toast('Someone is already there.', '#ff8a80', p);
		return;
	}
	if (r.Position.sub(seat.Position).Magnitude > 25) return;
	offGun(p, m);
	seat.Disabled = false;
	seat.Sit(h);
	if (key === 'helm') helmsman = p;
	else {
		m.seat = seat;
		onGun(p, m);
	}
	// Out of the chair (a jump): off the helm, or off the gun.
	const c = seat.GetPropertyChangedSignal('Occupant').Connect(() => {
		if (seat.Occupant === h) return;
		c.Disconnect();
		seat.Disabled = true;
		if (key === 'helm') release(p);
		else if (m.seat === seat) {
			m.seat = undefined;
			offGun(p, m);
		}
	});
}

const ACTS: Record<string, Do> = {
	sit: (p, m, key) => {
		if (typeIs(key, 'string') && (key === 'helm' || isGunStation(key))) sit(p, m, key);
	},
	stand: (p, m) => {
		const h = human(p);
		if (h) h.Sit = false;
		release(p);
		offGun(p, m);
	},
	drive: (p, _, x, y) => {
		const dx = num(x, -1, 1), dy = num(y, -1, 1);
		if (helmsman !== p || dx === undefined || dy === undefined) return;
		run.g.driveInput = { x: dx, y: dy, active: dx !== 0 || dy !== 0 };
	},
	lever: (p, _, v) => {
		const k = num(v, -0.5, 1);
		if (helmsman !== p || k === undefined) return;
		run.g.player.path = [];
		run.g.player.goal = undefined;
		run.g.helm.lever = k;
		if (k === 0) {
			run.g.helm.brake = 1;
			run.g.helm.brakeSet = true;
		}
	},
	switch: (p, _, what) => {
		if (what === 'od') say(p, cycleOverdrive(run.g));
		else if (what === 'horn') {
			if (soundHorn(run.g) < 0) toast('The horn is building pressure.', '#ff8a80', p);
		} else if (what === 'smoke') {
			if (fireSmoke(run.g) < 0) toast('The smoke dischargers are reloading.', '#ff8a80', p);
		} else if (what === 'sand') {
			if (throwSand(run.g) < 0) toast('The sand hoppers are refilling.', '#ff8a80', p);
		} else if (what === 'halon') {
			const n = dumpHalon(run.g);
			toast(n === -1 ? 'The halon bottles are refilling.' : n === -2 ? 'Not enough water for halon.' : `Halon away: ${n} fires hit.`, n < 0 ? '#ff8a80' : '#69f0ae', p);
		} else if (what === 'drill') say(p, setDrill(run.g, !run.g.titan.drillWant));
		else if (what === 'gate') say(p, requestClearance(run.g, 'player'));
		else if (what === 'lights') run.g.helm.lights = !run.g.helm.lights;
		else if (what === 'safe') {
			run.g.helm.safe = !run.g.helm.safe;
			toast(run.g.helm.safe ? 'Master arm SAFE: the guns hold their fire.' : 'Master arm ON.', '#ffd740');
		}
	},
	course: (p, _, x, y) => {
		const wx = num(x, 0, run.g.map.size), wy = num(y, 0, run.g.map.size);
		if (wx === undefined || wy === undefined) {
			clearCourse();
			toast(`${p.DisplayName} cleared the course.`, '#b0bec5');
			return;
		}
		plot(wx, wy);
		toast(`${p.DisplayName} plotted a course. The autopilot has her.`, '#40d0e8');
	},
	gun: (p, m, id) => {
		const r = rootOf(p);
		if (!r || !typeIs(id, 'number') || m.seat) return;
		offGun(p, m);
		onGun(p, m, id);
	},
	aim: (_, m, x, y) => {
		const wx = num(x, -1e4, 2e5), wy = num(y, -1e4, 2e5);
		if (wx !== undefined && wy !== undefined) asGunner(m, () => gunAim(run.g, wx, wy));
	},
	trigger: (_, m, on) => asGunner(m, () => gunTrigger(run.g, on === true)),
	reload: (_, m) => asGunner(m, () => gunReload(run.g)),
	next: (p, m, by) => asGunner(m, () => {
		const k = num(by, -1, 1);
		if (k === undefined || k === 0) return;
		// Past any gun somebody else is on.
		for (let i = 0; i < 12; i++) {
			const at = m.gun!.id;
			gunSwitch(run.g, k * (i + 1));
			if (m.gun!.id !== at) break;
		}
		saysE.FireClient(p, 'gun', m.gun!.id);
	}),
	/** The rivet gun everyone carries. */
	shoot: (p, m, id) => {
		const r = rootOf(p);
		if (!r || !typeIs(id, 'number') || os.clock() < m.shotAt || m.gun || run.g.player.dead) return;
		m.shotAt = os.clock() + 0.2;
		const e = run.g.enemyById(id);
		if (!e || e.hp <= 0 || run.g.player.edgeDist(e.x, e.y) > 90) return;
		damageEnemy(run.g, e, 9 + run.g.commander.level * 2, { srcTank: run.g.player.id, weapon: true });
	},
	card: (p, _, slot, x, y) => {
		const s = num(slot, 0, 9), wx = num(x, 0, run.g.map.size), wy = num(y, 0, run.g.map.size);
		if (s === undefined || wx === undefined || wy === undefined) return;
		const r = playCard(run.g, math.floor(s), wx, wy);
		if (!r.ok) toast(r.msg ?? 'Not now.', '#ff8a80', p);
	},
	lift: (p, m, deck, which) => {
		const n = num(deck, 0, 7), r = rootOf(p), l = typeIs(which, 'number') ? LIFTS[which] : undefined;
		if (n === undefined || !r || !l) return;
		const d = math.floor(n);
		if (!run.g.player.deckOpen(d)) {
			toast('That deck is sealed until the Titan is refitted: upgrade the Command Bridge.', '#ff8a80', p);
			return;
		}
		if (math.sqrt((r.Position.X - l.x) ** 2 + (r.Position.Z - l.z) ** 2) > 20) return;
		offGun(p, m);
		const y = d === 0 && l.name === 'Lift A' ? CAB.y : floorY(d);
		const out = l.z > 0 ? -1 : 1;
		const at = new Vector3(l.x, y + 3.5, l.z + out * 9);
		p.Character!.PivotTo(CFrame.lookAt(at, at.add(new Vector3(0, 0, out))));
	},
	build: (p, _, key) => {
		if (!typeIs(key, 'string') || !MODULES[key] || !isShopBuilding(MODULES[key])) return;
		const why = buildBlock(run.g, key);
		if (why !== undefined) return say(p, why);
		// The first free place on a deck that's open.
		for (const deck of run.g.player.decksFor(key)) {
			if (!run.g.player.deckOpen(deck)) continue;
			const s = run.g.player.findSpot(key, deck);
			if (!s) continue;
			return say(p, placeBuilding(run.g, key, s[0], s[1], s[2]));
		}
		toast('No room left for it on an open deck.', '#ff8a80', p);
	},
	upgrade: (p, _, id) => {
		if (typeIs(id, 'number')) say(p, upgradeBuilding(run.g, id));
	},
	cancel: (p, _, id) => {
		if (typeIs(id, 'number')) say(p, cancelBuild(run.g, id));
	},
	scrap: (p, _, id) => {
		if (typeIs(id, 'number')) say(p, removeModule(run.g, id));
	},
	part: (p, _, key) => {
		const d = ENGINE_PARTS.find((k) => k.key === key);
		if (d) say(p, upgradeEngine(run.g, d.key));
	},
	craft: (p, _, id, n) => {
		const r = RECIPES.find((k) => k.id === id);
		if (r) say(p, craftRecipe(run.g, r, math.floor(num(n, 1, 50) ?? 1)));
	},
	hire: (p, _, i) => {
		if (typeIs(i, 'number')) say(p, hire(run.g, i));
	},
	recruits: (p) => say(p, refreshRecruits(run.g)),
	dismiss: (p, _, id) => {
		if (typeIs(id, 'number')) say(p, dismiss(run.g, id));
	},
	perk: (p, _, id, i) => {
		if (typeIs(id, 'number') && typeIs(i, 'number')) say(p, choosePerk(run.g, id, i));
	},
	robot: (p) => say(p, buildRobot(run.g)),
	escort: (p, _, k) => {
		if (typeIs(k, 'string') && ESCORTS[k as EscortKind]) say(p, callEscort(run.g, k as EscortKind));
	},
	squad: (p, _, t, o) => {
		if (typeIs(t, 'string') && SQUADS[t as SquadType] && (o === 'follow' || o === 'guard' || o === 'scavenge')) say(p, setSquadOrder(run.g, t as SquadType, o as SquadOrder, run.g.player.x, run.g.player.y));
	},
	companion: (p, m, key) => {
		if (!typeIs(key, 'string')) return;
		const rank = rankOf(score());
		if (!unlockedCompanions(rank).includes(key)) return;
		const at = m.companions.indexOf(key);
		if (at >= 0) m.companions.remove(at);
		else {
			while (m.companions.size() >= companionSlots(rank)) m.companions.shift();
			m.companions.push(key);
		}
		p.SetAttribute('Companions', m.companions.join(','));
	},
	pick: (_, __, id, i) => {
		if (typeIs(id, 'number') && typeIs(i, 'number')) pick(id, i);
	},
	skip: () => {
		if (run.g.story.playing !== undefined) nextLine(run.g);
	},
	dock: (p, _, what, i) => {
		if (what === 'hull') say(p, expandHull(run.g));
		else if (what === 'trade' && typeIs(i, 'number')) say(p, trade(run.g, i));
		else if (what === 'troops') say(p, hireTroops(run.g, 10));
		else if (what === 'officer') say(p, hireOfficer(run.g));
		else if (what === 'core') {
			const part = PARTS.find((k) => k.key === i);
			if (part) say(p, installPart(run.g, part.key));
		} else if (what === 'ignite') say(p, awaken(run.g));
		arm();
	},
};

export function act(p: Player, name: unknown, a: unknown, b: unknown, c: unknown): void {
	const m = mates.get(p);
	const f = typeIs(name, 'string') ? ACTS[name] : undefined;
	if (m && f && run.g) f(p, m, a, b, c);
}

export function leave(p: Player): void {
	const m = mates.get(p);
	if (m) offGun(p, m);
	release(p);
	mates.delete(p);
}

/* ---------------- what the consoles show ---------------- */

export function yard(): unknown {
	const cc = run.g.player.stats.cc;
	const build: defined[] = [];
	for (const [key, d] of pairs(MODULES)) {
		if (!isShopBuilding(d)) continue;
		let have = 0;
		for (const m of run.g.player.modules) if (m.key === key) have++;
		build.push({ key, why: whyNot(run.g, key), pay: run.g.canPay(d.cost), have, lim: buildLimit(d, cc) });
	}
	const ups: defined[] = [];
	for (const m of run.g.player.modules) {
		const cost = upgradeCostOf(run.g, m.id);
		ups.push({ id: m.id, key: m.key, lvl: m.lvl, why: upgradeBlock(run.g, m.id), cost, pay: run.g.canPay(cost), weapon: m.weapon ? m.weapon.key : undefined });
	}
	const parts = ENGINE_PARTS.map((d) => ({ key: d.key as EnginePart, name: d.name, per: d.per, lvl: run.g.player.engine[d.key], cost: engineCost(d.key, run.g.player.engine[d.key]), why: engineBlocked(run.g, d.key) }));
	const dock = isDocked(run.g);
	const bridge = run.g.player.modules.find((m) => m.key === 'bridge');
	return {
		build, ups, parts, dock, builders: run.g.freeBuilders(), hull: hullCost(bridge ? bridge.lvl : 1),
		trades: TRADES, cores: PARTS.map((k) => ({ key: k.key, item: k.item, has: run.g.player.cargo.count(k.item) > 0, done: run.g.campaign.installed.includes(k.key), reward: k.reward })),
	};
}

export function crewList(p: Player): unknown {
	const rank = rankOf(score());
	return {
		rank, mine: mates.get(p)?.companions ?? [], slots: companionSlots(rank), open: unlockedCompanions(rank),
		crew: run.g.crew.map((c) => ({ id: c.id, name: c.name, role: ROLES[c.role].name, does: ROLES[c.role].passive, level: c.level, station: c.station, hurt: c.injured, draft: c.draft?.map((k) => PERK_BY_ID.get(k.id)?.name ?? k.id) })),
		recruits: run.g.recruits.map((c) => ({ name: c.name, role: ROLES[c.role].name, does: ROLES[c.role].passive, level: c.level, cost: hireCost(c), pay: run.g.canPay(hireCost(c)) })),
		robots: { n: run.g.robots, coming: robotsComing(run.g), cap: robotCap(run.g), cost: ROBOT_COST, why: robotBlocked(run.g) },
		war: math.floor(run.g.warXp), cap: escortCap(run.g), out: escortUnits(run.g).size(),
		escorts: ESCORT_ORDER.map((k) => ({ key: k, name: ESCORTS[k].name, cost: ESCORTS[k].cost, desc: ESCORTS[k].desc })),
		squads: activeSquads(run.g).map((t) => ({ key: t, name: SQUADS[t].name, n: squadUnits(run.g, t).size(), order: run.g.squads[t]?.order, status: squadStatus(run.g, t), can: SQUADS[t].canScavenge })),
	};
}

export const hand = (): unknown[] => run.g.hand.map((id) => {
	const d = CARDS[id];
	return d ? { name: d.name, cost: run.g.cardCost(id), text: d.text.gsub('[{}]', '')[0], school: d.school, self: d.target === 'self' } : { name: '-', cost: 0, text: '', school: '', self: false };
});

Players.PlayerRemoving.Connect(leave);
