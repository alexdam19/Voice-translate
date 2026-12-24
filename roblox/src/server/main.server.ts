import { DataStoreService, Lighting, Players, RunService, Workspace } from '@rbxts/services';
import { useSaveStore } from '../shared/compat/place';
import { bounties, isDocked, mission } from '../shared/sim/game/campaign';
import { MODULES } from '../shared/sim/game/defs';
import { crewSummary, maxTeams, openJobs } from '../shared/sim/game/systems/crewops';
import { driveSpec } from '../shared/sim/game/systems/engine';
import { CRUDE_MAX } from '../shared/sim/game/systems/fuel';
import { gunInfo } from '../shared/sim/game/systems/gunner';
import { HALON_CD, HORN_CD, SAND_CD, SMOKE_CD } from '../shared/sim/game/systems/helm';
import { comfort, fuelBurn, outsideTemp, SYSTEMS } from '../shared/sim/game/systems/titan';
import { ZONES } from '../shared/sim/shared/zones';
import { GATE } from '../shared/sim/shared/compound';
import { CAB } from '../shared/play/layout';
import { put } from '../shared/play/make';
import { COMPANIONS, RANKS, rankOf } from '../shared/play/rank';
import * as acts from './acts';
import { allGround, forgetGround, moreGround, redoGround } from './ground';
import { buildHull } from './hull';
import { mates } from './mates';
import { actE, askF, baseE, groundE, saysE, stateE } from './net';
import { syncRooms } from './rooms';
import { autopilot } from './plot';
import * as run from './run';

/** The server: builds the Titan, runs the wasteland round her, and keeps the save. */

const { begin, markedId, radio, save, score, sendOffer, step, STEP } = run;
const { act, crewList, hand, leave, yard } = acts;

/* ---------------- the save ---------------- */

/** The server's save belongs to whoever owns it: a private server keeps its own, a public one starts over. */
const SLOT = game.PrivateServerId !== '' ? `titan_${game.PrivateServerId}` : RunService.IsStudio() ? 'titan_studio' : undefined;
let ds: DataStore | undefined;
let text: string | undefined;
let dirty = false;
/** Only write once the old save has been read (or is known not to exist): a failed read must never be saved over. */
let readOk = false;

function loadText(): void {
	if (SLOT === undefined) return;
	const [ok, why] = pcall(() => {
		ds = DataStoreService.GetDataStore('IRONCRAWL_v1');
	});
	if (!ok || !ds) {
		warn(`IRONCRAWL: no saves here (publish the place and allow Studio access to API services): ${why}`);
		return;
	}
	for (let i = 0; i < 3 && !readOk; i++) {
		const [got, v] = pcall(() => ds!.GetAsync(SLOT)[0]);
		if (got) {
			readOk = true;
			if (typeIs(v, 'string')) text = v;
		} else {
			warn(`IRONCRAWL: couldn't read the save: ${v}`);
			task.wait(2);
		}
	}
}

function writeText(): void {
	if (!ds || !readOk || !dirty || text === undefined || SLOT === undefined) return;
	const t = text;
	const [ok, why] = pcall(() => ds!.SetAsync(SLOT, t));
	if (ok) dirty = false;
	else warn(`IRONCRAWL: couldn't save: ${why}`);
}

useSaveStore({
	get: () => text,
	set: (_, t) => {
		text = t;
		dirty = true;
	},
	drop: () => {
		text = undefined;
	},
});

/* ---------------- light, and the players ---------------- */

// Low warm sun, cool fill, soft shadows. (Older versions of Studio may not know the last two settings.)
Lighting.Ambient = Color3.fromRGB(74, 80, 94);
Lighting.OutdoorAmbient = Color3.fromRGB(110, 112, 118);
Lighting.Brightness = 2.7;
Lighting.ClockTime = 15.9;
Lighting.GeographicLatitude = 24;
Lighting.GlobalShadows = true;
Lighting.ShadowSoftness = 0.45;
Lighting.EnvironmentDiffuseScale = 0.6;
Lighting.EnvironmentSpecularScale = 0.85;
Lighting.ExposureCompensation = 0.12;
pcall(() => {
	Lighting.LightingStyle = Enum.LightingStyle.Realistic;
	Lighting.PrioritizeLightingQuality = true;
});
{
	const glow = new Instance('BloomEffect');
	glow.Intensity = 0.55;
	glow.Size = 26;
	glow.Threshold = 1.3;
	glow.Parent = Lighting;
	const tone = new Instance('ColorCorrectionEffect');
	tone.Contrast = 0.1;
	tone.Saturation = 0.06;
	tone.TintColor = Color3.fromRGB(255, 249, 240);
	tone.Parent = Lighting;
	const rays = new Instance('SunRaysEffect');
	rays.Intensity = 0.07;
	rays.Spread = 0.6;
	rays.Parent = Lighting;
	const lens = new Instance('DepthOfFieldEffect');
	lens.FarIntensity = 0.12;
	lens.NearIntensity = 0;
	lens.FocusDistance = 40;
	lens.InFocusRadius = 260;
	lens.Parent = Lighting;
}
Workspace.FallenPartsDestroyHeight = -300;
Players.CharacterAutoLoads = false;

/** The rivet gun everyone carries (the client fires it: see client/controls.ts). */
function arms(h: Humanoid): void {
	const t = new Instance('Tool');
	t.Name = 'Rivet Gun';
	t.CanBeDropped = false;
	t.ManualActivationOnly = true;
	t.Grip = new CFrame(0, -0.35, 0.3);
	const piece = (name: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string): void => {
		const q = put(t, x, y, z, sx, sy, sz, color, { mat: Enum.Material.Metal, name });
		q.Anchored = false;
		q.CanCollide = false;
		q.Massless = true;
		if (name === 'Handle') return;
		const w = new Instance('WeldConstraint');
		w.Part0 = t.FindFirstChild('Handle') as BasePart;
		w.Part1 = q;
		w.Parent = q;
	};
	piece('Handle', 0, 0, 0, 0.3, 0.9, 0.4, '#22262d');
	piece('Body', 0, 0.55, -0.4, 0.5, 0.55, 1.7, '#ffab40');
	piece('Barrel', 0, 0.6, -1.6, 0.28, 0.28, 1, '#22262d');
	h.EquipTool(t);
}

function join(p: Player): void {
	if (mates.has(p)) return;
	mates.set(p, { companions: [], shotAt: 0 });
	p.SetAttribute('Companions', '');
	p.CharacterAdded.Connect((c) => {
		const h = c.WaitForChild('Humanoid', 10) as Humanoid | undefined;
		if (!h) return;
		h.WalkSpeed = 24;
		arms(h);
		h.Died.Once(() => {
			task.wait(3);
			if (p.Parent) p.LoadCharacter();
		});
		// Over the side: hauled back up to the cabin.
		task.spawn(() => {
			while (c.Parent) {
				const r = c.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
				if (r && r.Position.Y < 3) {
					r.AssemblyLinearVelocity = Vector3.zero;
					c.PivotTo(new CFrame(84, CAB.y + 4, 6));
				}
				task.wait(0.5);
			}
		});
	});
	p.LoadCharacter();
}

/** Once a player's machine is listening: everything so far. */
function catchUp(p: Player): void {
	baseE.FireClient(p, base());
	stateE.FireClient(p, state());
	for (const b of allGround()) groundE.FireClient(p, b);
	sendOffer(p);
	saysE.FireClient(p, 'welcome');
}

/* ---------------- what's on the dials ---------------- */

function base(): unknown {
	return {
		score: score(),
		rooms: run.g.player.modules.map((m) => ({ id: m.id, key: m.key, cx: m.cx, cy: m.cy, deck: m.deck, lvl: m.lvl, built: m.built, gun: m.weapon ? m.weapon.key : undefined, rarity: m.weapon ? m.weapon.rarity : 0, name: MODULES[m.key] ? MODULES[m.key].name : m.key })),
		open: [0, 1, 2, 3, 4, 5, 6, 7].map((d) => run.g.player.deckOpen(d)),
		robots: run.g.robots,
		crew: run.g.crew.map((c) => ({ id: c.id, name: c.name, role: c.role, station: c.station })),
	};
}

const r2 = (v: number): number => math.round(v * 100) / 100;
/** The compartments with something wrong in them: which, and how badly. */
function worst(all: number[], from: number): [number, number][] {
	const out: [number, number][] = [];
	all.forEach((v, i) => {
		if (v > from) out.push([i, r2(v)]);
	});
	return out;
}
/** Everything the helm's monitors show about the ship herself (see client/cockpit.ts). */
function vitals(): unknown {
	const g = run.g, t = g.titan, h = g.helm, ds = driveSpec(g, g.player), c = crewSummary(g), z = t.zones;
	const nav = g.crew.find((k) => k.role === 'driver') ?? g.crew[0];
	return {
		zones: [z.bow, z.port, z.starboard, z.stern, z.roof].map(r2), tracks: t.crawlers.map(r2), rings: t.toroids.map((v, i) => (h.toroids[i] ? r2(v) : -1)), systems: SYSTEMS.map((k) => r2(t.systems[k.key])),
		fire: worst(t.fire, 0.02), flood: worst(t.flood, 0.05),
		charge: r2(g.player.spool), stages: ds.odStages, engine: ds.def.name, burn: r2(fuelBurn(g) * 60), top: r2(g.player.stats.topSpeed), crude: r2(t.crude / CRUDE_MAX), air: r2(t.oxygen / 0.21), temp: math.round(t.temp), out: math.round(outsideTemp(g)),
		crew: [c.aboard, c.bunks, c.onDuty, c.posts], rest: r2(1 - g.life.fatigue), food: r2(1 - g.life.hunger), comfort: r2(comfort(g)), teams: [g.teams.filter((k) => k.phase !== 'back').size(), maxTeams(g), openJobs(g).size()],
		cool: { horn: r2(h.hornCd / HORN_CD), smoke: r2(h.smokeCd / SMOKE_CD), sand: r2(h.sandCd / SAND_CD), halon: r2(h.halonCd / HALON_CD) }, pilot: nav ? nav.name : '',
	};
}

function state(): Record<string, unknown> {
	const p = run.g.player, t = run.g.titan, h = run.g.helm, w = run.g.wave;
	const items: Record<string, number> = {};
	for (const s of p.cargo.slots) if (s) items[s.id] = (items[s.id] ?? 0) + s.n;
	const pts: [number, number][] = [];
	if (run.g.nav) for (let i = 0; i < math.min(60, run.g.nav.pts.size()); i++) pts.push([run.g.nav.pts[i].x, run.g.nav.pts[i].y]);
	const m = mission(run.g);
	const guns: Record<string, unknown> = {};
	const was = run.g.gunner;
	for (const [pl, mate] of mates) {
		if (!mate.gun || run.g.gunners.get(mate.gun.id) !== mate.gun) continue;
		run.g.gunner = mate.gun;
		const i = gunInfo(run.g);
		if (i) guns[tostring(pl.UserId)] = { id: i.m.id, name: i.name, mag: i.mag, size: i.size, reload: i.reload, of: i.reloadOf, range: i.m.stats?.range ?? 0, kills: mate.gun.kills };
	}
	run.g.gunner = was;
	const sc = score(), rank = rankOf(sc);
	return {
		x: p.x, y: p.y, rot: p.rot, speed: p.speed, hp: p.hp, maxHp: p.stats.maxHp, shield: p.shield, maxShield: p.stats.shield,
		dead: p.dead, back: run.g.respawnIn, fuel: t.fuel / 2000, water: t.water / 1000, fires: t.fire.filter((k) => k > 0).size(),
		lever: h.lever, od: h.overdrive ? h.odStage : 0, heat: h.heat, over: h.overheat, safe: h.safe, lights: h.lights, drill: t.drillWant, depth: t.drill, helm: acts.helmsman ? acts.helmsman.DisplayName : '',
		zone: ZONES[run.g.map.zoneAt(p.x, p.y)]?.name ?? '', zi: run.g.map.zoneAt(p.x, p.y), threat: run.g.threatHere(), storm: run.g.weather.phase !== undefined ? tostring(run.g.weather.phase) : '',
		wave: { n: w.n, phase: w.phase, t: w.t, dir: w.dir, dead: w.dead }, kills: run.g.stats.kills, near: run.g.enemies.size(),
		level: run.g.commander.level, xp: run.g.xpFrac(), energy: run.g.energy, maxE: run.g.maxEnergy(), hand: hand(), items,
		mission: { title: m.title, text: m.text, x: m.x, y: m.y, step: m.step, of: m.of },
		course: p.goal ? [p.goal.x, p.goal.y] : undefined, pts, cue: run.g.nav ? { text: run.g.nav.cue.text, rel: run.g.nav.cue.rel, left: run.g.nav.cue.left } : undefined,
		gate: run.g.compound.prompt, docked: isDocked(run.g), radio: radio(), guns, score: sc, rank, need: RANKS[rank + 1]?.need, from: RANKS[rank].need,
		next: RANKS[rank + 1] ? { name: RANKS[rank + 1].name, pal: RANKS[rank + 1].companion !== undefined ? COMPANIONS[RANKS[rank + 1].companion!].name : '' } : undefined,
		marked: markedId(), done: run.g.campaign.finale === 'won', warXp: math.floor(run.g.warXp), free: run.g.freeBuilders(), builders: run.g.builders(), crewN: run.g.crew.size(),
		ship: vitals(),
		queue: run.g.player.modules.filter((k) => !k.built).map((k) => MODULES[k.key].name),
	};
}

function places(): unknown {
	return {
		nodes: run.g.gen.nodes.filter((n) => math.abs(n.x - run.g.player.x) < 700 && math.abs(n.y - run.g.player.y) < 700).map((n) => ({ x: n.x, y: n.y, kind: n.type, n: n.amount })),
		sites: run.g.gen.sites.filter((n) => math.abs(n.x - run.g.player.x) < 1500 && math.abs(n.y - run.g.player.y) < 1500).map((n) => ({ x: n.x, y: n.y, name: n.name, up: n.readyAt <= run.g.time })),
		places: run.g.gen.regions.filter((r) => r.major).map((r) => ({ x: r.x, y: r.y, name: r.name, kind: r.kind, threat: r.threat })),
		hangar: run.g.gen.hangar ? [run.g.gen.hangar.x, run.g.gen.hangar.y] : undefined,
		bounties: bounties(run.g).map((b) => ({ item: b.item, reward: b.reward, boss: b.bossName, place: b.place })),
	};
}

/* ---------------- go ---------------- */

buildHull();
loadText();
begin(math.floor(os.time() % 1e9));
syncRooms(run.g.player);
for (let i = 0; i < 40; i++) {
	if (!moreGround(run.g, 0.05)) break;
	task.wait();
}

const calls = new Map<Player, { t: number; n: number }>();
/** A machine sending far more than its player could is ignored for the rest of the second. */
function tooMany(p: Player): boolean {
	const now = os.clock();
	let c = calls.get(p);
	if (!c || now - c.t > 1) {
		c = { t: now, n: 0 };
		calls.set(p, c);
	}
	c.n++;
	return c.n > 90;
}

actE.OnServerEvent.Connect((p, name, a, b, c) => {
	if (tooMany(p)) return;
	if (name === 'ready') catchUp(p);
	else act(p, name, a, b, c);
});
askF.OnServerInvoke = (p, what) => {
	if (tooMany(p)) return undefined;
	if (what === 'yard') return yard();
	if (what === 'crew') return crewList(p);
	if (what === 'places') return places();
	return undefined;
};

Players.PlayerAdded.Connect(join);
Players.PlayerRemoving.Connect((p) => {
	calls.delete(p);
	leave(p);
});
for (const p of Players.GetPlayers()) task.spawn(join, p);

let owed = 0, stateT = 0, slowT = 0, saveT = 0, version = -1, gate = 0;
RunService.Heartbeat.Connect((dt) => {
	owed = math.min(owed + dt, STEP * 2);
	while (owed >= STEP) {
		owed -= STEP;
		const [ok, why] = pcall(() => {
			autopilot(STEP);
			step();
		});
		if (!ok) {
			warn(`IRONCRAWL: ${why}`);
			break;
		}
	}
	const more = moreGround(run.g, 0.004);
	if (more) groundE.FireAllClients(more);
	stateT += dt;
	if (stateT >= 0.25) {
		stateT = 0;
		stateE.FireAllClients(state());
		if (run.g.player.version !== version) {
			version = run.g.player.version;
			syncRooms(run.g.player);
			baseE.FireAllClients(base());
		}
	}
	slowT += dt;
	if (slowT >= 2) {
		slowT = 0;
		forgetGround(run.g);
		const o = run.g.compound.gate.applied;
		if (o !== gate && run.g.gen.hangar) {
			gate = o;
			const hg = run.g.gen.hangar;
			redoGround(hg.x + GATE.x - 90, hg.y + GATE.y - 40, hg.x + GATE.x + 90, hg.y + GATE.y + 40);
		}
	}
	saveT += dt;
	if (saveT >= 90) {
		saveT = 0;
		if (save()) task.spawn(writeText);
	}
});

game.BindToClose(() => {
	if (save()) writeText();
});
