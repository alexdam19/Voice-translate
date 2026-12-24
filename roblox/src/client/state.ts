import type { CrewInfo } from './people';
import type { RoomInfo } from './guns';

/** The latest word from the server: what the dials show (see server/main.server.ts). */
export interface State {
	x: number; y: number; rot: number; speed: number; hp: number; maxHp: number; shield: number; maxShield: number; dead: boolean; back: number;
	fuel: number; water: number; fires: number; lever: number; od: number; heat: number; over: boolean; safe: boolean; lights: boolean; drill: boolean; depth: number; helm: string;
	zone: string; zi: number; threat: number; storm: string; wave: { n: number; phase: string; t: number; dir: number; dead: boolean }; kills: number; near: number;
	level: number; xp: number; energy: number; maxE: number; hand: { name: string; cost: number; text: string; school: string; self: boolean }[]; items: Record<string, number>;
	mission: { title: string; text: string; x?: number; y?: number; step: number; of: number };
	course?: [number, number]; pts: [number, number][]; cue?: { text: string; rel: number; left: number }; gate?: string; docked: boolean;
	radio?: { who: string; title: string; color: string; text: string; big: boolean };
	guns: Record<string, { id: number; name: string; mag: number; size: number; reload: number; of: number; range: number; kills: number }>;
	score: number; rank: number; need?: number; from: number; next?: { name: string; pal: string }; marked: number; done: boolean; warXp: number; free: number; builders: number; crewN: number; queue: string[]; ship: Vitals;
}
/** The ship's own condition, for the helm's monitors. Health and levels are 0-1. */
export interface Vitals {
	/** Armour: bow, port, starboard, stern, roof. */
	zones: number[];
	/** Crawlers: 0-3 port front to back, 4-7 starboard. */
	tracks: number[];
	/** Toroidal engines FL, FR, RL, RR (-1: switched off). */
	rings: number[];
	/** Power, propulsion, steering, fire control, sensors, life support. */
	systems: number[];
	/** Compartments alight or flooding: (deck - 1) * 3 + section (0 bow, 1 midships, 2 stern), and how badly. */
	fire: [number, number][];
	flood: [number, number][];
	charge: number; stages: number; engine: string; burn: number; top: number; crude: number; air: number; temp: number; out: number;
	/** Aboard, bunks, on duty, posts. */
	crew: number[];
	rest: number; food: number; comfort: number;
	/** Repair teams out, teams there are, jobs waiting. */
	teams: number[];
	/** How much of each switch's cooldown is left. */
	cool: Record<string, number>;
	pilot: string;
}
export interface Base {
	score: number;
	rooms: RoomInfo[];
	open: boolean[];
	robots: number;
	crew: CrewInfo[];
}
export interface Places {
	nodes: { x: number; y: number; kind: string; n: number }[];
	sites: { x: number; y: number; name: string; up: boolean }[];
	places: { x: number; y: number; name: string; kind: string; threat: number }[];
	hangar?: [number, number];
	bounties: { item: string; reward: string; boss: string; place: string }[];
}
export const now: { s?: State; base?: Base; places?: Places } = {};
