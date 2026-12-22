import { MODULES } from '../sim/game/defs';

/**
 * The reason to keep building. Every room, turret and level aboard adds to the Titan's rating; the rating earns ranks;
 * each rank opens a companion for the crew, drops a crate of materials and shows on the cabin wall.
 */
export interface Room {
	key: string;
	lvl: number;
	built: boolean;
}

export interface Rank {
	name: string;
	need: number;
	/** Companion that joins at this rank. */
	companion?: string;
	/** What the crate holds. */
	crate: Record<string, number>;
}

export const RANKS: Rank[] = [
	{ name: 'Scrap Crawler', need: 0, companion: 'rivet', crate: {} },
	{ name: 'Road Runner', need: 230, companion: 'biscuit', crate: { scrap: 80, iron_plate: 12 } },
	{ name: 'War Wagon', need: 315, companion: 'clip', crate: { scrap: 120, iron_plate: 20, copper_wire: 12 } },
	{ name: 'Iron Hold', need: 410, companion: 'kite', crate: { iron_plate: 30, circuit: 6, explosive: 4 } },
	{ name: 'Siege Crawler', need: 540, companion: 'boiler', crate: { iron_plate: 40, circuit: 10, titanium_alloy: 6 } },
	{ name: 'Dread Engine', need: 720, companion: 'sparky', crate: { circuit: 14, titanium_alloy: 12, tech_parts: 4 } },
	{ name: 'Walking Fortress', need: 980, companion: 'moth', crate: { titanium_alloy: 20, circuit: 18, uranium_rod: 4, tech_parts: 6 } },
	{ name: 'Rolling Citadel', need: 1340, companion: 'drum', crate: { titanium_alloy: 30, cryo_core: 5, tech_parts: 10 } },
	{ name: 'Titan of the Crater', need: 1850, companion: 'mole', crate: { titanium_alloy: 40, xeno_alloy: 6, tech_parts: 14 } },
	{ name: 'Ironcrawl Legend', need: 2550, companion: 'pebble', crate: { xeno_alloy: 14, mythic_essence: 3, tech_parts: 24 } },
];

/** A level is worth more the higher it is: raising what you have beats filling every corner. */
export function rate(rooms: ReadonlyArray<Room>): number {
	let n = 0;
	for (const m of rooms) {
		if (!m.built) continue;
		const d = MODULES[m.key];
		if (!d) continue;
		const per = d.required ? 40 : d.fixed ? 5 : d.w * d.h <= 2 ? 4 : 10;
		n += (per * m.lvl * (m.lvl + 1)) / 2;
	}
	return n;
}

export function rankOf(score: number): number {
	let r = 0;
	for (let i = 0; i < RANKS.size(); i++) if (score >= RANKS[i].need) r = i;
	return r;
}

export interface Companion {
	key: string;
	name: string;
	what: string;
	color: string;
	accent: string;
	/** How it gets about, and how big it is (studs). */
	body: 'walker' | 'flyer' | 'hopper' | 'treads';
	size: number;
}

export const COMPANIONS: Record<string, Companion> = {
	rivet: { key: 'rivet', name: 'Rivet', what: 'Welder bot. Patches the hull a little every second.', color: '#ffab40', accent: '#40d0e8', body: 'treads', size: 2.2 },
	biscuit: { key: 'biscuit', name: 'Biscuit', what: 'Scrap hound. Digs up scrap while the Titan is moving.', color: '#a1754a', accent: '#ffd740', body: 'walker', size: 2.4 },
	clip: { key: 'clip', name: 'Clip', what: 'Loader monkey. Any gun you man reloads half again as fast.', color: '#6d4c41', accent: '#ff7043', body: 'hopper', size: 2.2 },
	kite: { key: 'kite', name: 'Kite', what: 'Lookout hawk. Marks the worst thing out there and keeps diving at it.', color: '#8d6e63', accent: '#ff1744', body: 'flyer', size: 2 },
	boiler: { key: 'boiler', name: 'Boiler', what: 'Brass cat. Sleeps on the pipes and stretches the fuel.', color: '#c8963c', accent: '#ff5722', body: 'walker', size: 2.1 },
	sparky: { key: 'sparky', name: 'Sparky', what: 'Storm drone. Zaps whatever climbs aboard.', color: '#455a64', accent: '#80d8ff', body: 'flyer', size: 1.9 },
	moth: { key: 'moth', name: 'Mothwing', what: 'Medic moth. Injured crew are back on their feet three times as fast.', color: '#eceff1', accent: '#69f0ae', body: 'flyer', size: 2.1 },
	drum: { key: 'drum', name: 'Drum', what: 'Coolant golem. The engine sheds heat twice as fast: more overdrive.', color: '#546e7a', accent: '#18ffff', body: 'hopper', size: 2.8 },
	mole: { key: 'mole', name: 'Mole', what: 'Drill beast. Every node you park on comes up 60% faster.', color: '#5d4037', accent: '#ff80ab', body: 'treads', size: 2.6 },
	pebble: { key: 'pebble', name: 'Pebble', what: 'Baby colossus. Stomps now and then, and everything near the hull falls over.', color: '#78909c', accent: '#e040fb', body: 'hopper', size: 4 },
};

/** How many companions come out at once: one, then more with rank. */
export const companionSlots = (rank: number): number => 1 + (rank >= 4 ? 1 : 0) + (rank >= 7 ? 1 : 0);

export const unlockedCompanions = (rank: number): string[] => {
	const out: string[] = [];
	for (let i = 0; i <= rank; i++) {
		const c = RANKS[i].companion;
		if (c !== undefined) out.push(c);
	}
	return out;
};
