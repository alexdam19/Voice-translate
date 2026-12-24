import { Workspace } from '@rbxts/services';
import { TITAN_DECK_INFO } from '../shared/sim/game/defs';
import { CAB, CELL, DECK_H, DECKS, floorY, HULL_L, HULL_W, KEEL, LIFTS, ROOF_Y } from '../shared/play/layout';
import { lamp, put, rod, sign } from '../shared/play/make';
import { cabin } from './cabin';

/** The parts of the Titan that never change: hull, decks, windows, crawlers, and lifts (the captain's cabin is in cabin.ts). */

const M = Enum.Material;
const HX = HULL_L / 2, HZ = HULL_W / 2;
const STEEL = '#4a5058', DARK = '#2a2e35', PLATE = '#5d646d', RUST = '#7a4a32', GLASS = '#9fd8ff';

export const ship = new Instance('Model');
ship.Name = 'Titan';

function folder(name: string, parent: Instance = ship): Folder {
	const f = new Instance('Folder');
	f.Name = name;
	f.Parent = parent;
	return f;
}

export const rooms = folder('Rooms');

/** One side of a deck: armour below, a band of glass at eye height, armour above. */
function wall(f: Instance, x: number, z: number, along: 'x' | 'z', len: number, y: number, glass: boolean): void {
	const sx = along === 'x' ? len : 1.4, sz = along === 'x' ? 1.4 : len;
	if (!glass) {
		put(f, x, y + DECK_H / 2, z, sx, DECK_H, sz, STEEL, { mat: M.Metal });
		return;
	}
	put(f, x, y + 1.6, z, sx, 3.2, sz, STEEL, { mat: M.Metal });
	put(f, x, y + 5.7, z, along === 'x' ? len : 0.4, 5, along === 'x' ? 0.4 : len, GLASS, { mat: M.Glass, see: 0.72, shadow: false });
	put(f, x, y + DECK_H - 1.4, z, sx, 2.8, sz, STEEL, { mat: M.Metal });
}

function deck(n: number): void {
	const f = folder(`Deck${n}`);
	const y = floorY(n), info = TITAN_DECK_INFO[n];
	put(f, 0, y - 0.5, 0, HULL_L, 1, HULL_W, n % 2 === 0 ? '#3a3f46' : '#40454d', { mat: M.DiamondPlate, name: 'Floor' });
	const glass = n <= 5;
	wall(f, 0, HZ, 'x', HULL_L, y, glass);
	wall(f, 0, -HZ, 'x', HULL_L, y, glass);
	wall(f, HX, 0, 'z', HULL_W, y, n <= 2);
	wall(f, -HX, 0, 'z', HULL_W, y, false);
	// The Spine: a lit road down the middle of every deck.
	put(f, 0, y + 0.06, 0, HULL_L - 12, 0.12, CELL * 2, '#555b64', { mat: M.Metal, shadow: false });
	for (const z of [-CELL, CELL]) put(f, 0, y + 0.12, z, HULL_L - 12, 0.14, 0.35, info.color, { mat: M.Neon, ghost: true });
	for (let i = -4; i <= 4; i++) {
		const x = i * (HULL_L / 9.4);
		for (const z of [-CELL * 5, CELL * 5]) put(f, x, y + DECK_H / 2, z, 1.6, DECK_H, 1.6, DARK, { mat: M.Metal });
		// Frames where the hull's ribs meet the glass.
		if (glass) for (const z of [-HZ, HZ]) put(f, x + 14, y + 5.7, z, 1, 5, 1.6, DARK, { mat: M.Metal, shadow: false });
		{
			const l = put(f, x, y + DECK_H - 1.3, 0, 10, 0.3, 2, '#fff3d6', { mat: M.Neon, ghost: true });
			lamp(l, n === 7 ? '#ff9a6a' : '#ffe9c4', 60, 1.3);
		}
	}
	// Pipes along the ceiling.
	for (const z of [-CELL * 1.6, CELL * 1.6]) rod(f, 0, y + DECK_H - 1.8, z, 0.45, HULL_L - 16, n >= 6 ? RUST : '#6b727b', 'x', { ghost: true });
	for (const s of [-1, 1]) {
		const p = put(f, s * (HX - 1.2), y + 6.6, 0, 0.3, 3.4, 22, DARK, { ghost: true });
		sign(p, `DECK ${info.level}  ${info.name.upper()}`, info.color, s > 0 ? Enum.NormalId.Left : Enum.NormalId.Right);
	}
}

function lift(l: (typeof LIFTS)[number]): void {
	const f = folder(l.name);
	const out = l.z > 0 ? -1 : 1;
	for (let n = 0; n <= DECKS; n++) {
		const y = n === 0 && l.name === 'Lift A' ? CAB.y : floorY(n);
		const h = n === 0 ? 9 : DECK_H - 1;
		put(f, l.x, y + h / 2, l.z, 11, h, 11, '#363b43', { mat: M.Metal });
		put(f, l.x, y + 3.8, l.z + out * 5.6, 6, 7.4, 0.4, '#8a939e', { mat: M.DiamondPlate, name: `Door${n}` });
		put(f, l.x, y + 3.8, l.z + out * 5.85, 0.2, 7.4, 0.1, '#15181c', { ghost: true });
		const p = put(f, l.x, y + 8.3, l.z + out * 5.7, 7, 1.2, 0.3, '#15181c', { ghost: true });
		sign(p, l.name.upper(), '#ffd740', out > 0 ? Enum.NormalId.Back : Enum.NormalId.Front);
	}
}

function crawlers(): void {
	const f = folder('Crawlers');
	for (const s of [-1, 1]) {
		for (let i = 0; i < 4; i++) {
			const x = (i - 1.5) * 72, z = s * (HZ + 5);
			put(f, x, 7, z, 50, 12, 13, '#1c1f24', { mat: M.CorrodedMetal });
			for (const e of [-1, 1]) rod(f, x + e * 25, 7, z, 6, 13, '#1c1f24', 'z', { mat: M.CorrodedMetal });
			for (let k = -2; k <= 2; k++) rod(f, x + k * 11, 5.2, z + s * 6.7, 4, 1.2, '#565d66', 'z', { mat: M.Metal });
			put(f, x, 15, z + s * 1, 60, 5, 15, STEEL, { mat: M.Metal });
			put(f, x, 15, z + s * 8.7, 60, 1.2, 0.4, '#ffab00', { mat: M.Neon, ghost: true });
		}
	}
	put(f, 0, KEEL - 2, 0, HULL_L - 20, 4, HULL_W - 12, DARK, { mat: M.Metal });
}

function outside(): void {
	const f = folder('Armour');
	// The bow: a wedge of plate over the lower decks. The stern: exhausts.
	const top = floorY(2) - 2, h = top - 3;
	put(f, HX + 13, 3 + h / 2, 0, HULL_W, h, 26, PLATE, { mat: M.Metal, wedge: true, turn: CFrame.Angles(0, -math.pi / 2, 0) });
	for (const z of [-40, -14, 14, 40]) put(f, HX + 14, 3 + h / 2, z, 1.5, h + 1, 27, DARK, { mat: M.Metal, wedge: true, turn: CFrame.Angles(0, -math.pi / 2, 0) });
	for (const s of [-1, 1]) {
		for (let i = -3; i <= 3; i++) put(f, i * 42, floorY(6) + 6, s * (HZ + 1.2), 36, 17, 1.6, i % 2 === 0 ? PLATE : STEEL, { mat: M.CorrodedMetal });
		put(f, HX - 26, floorY(5) + 1, s * (HZ + 1.4), 44, 1.6, 0.6, '#40d0e8', { mat: M.Neon, ghost: true });
		for (const z of [18, 44]) {
			const p = rod(f, -HX - 5, floorY(7) + 6, s * z, 5.5, 12, DARK, 'x', { mat: M.Metal });
			p.Name = 'Exhaust';
			rod(f, -HX - 11.2, floorY(7) + 6, s * z, 4.2, 0.4, '#ff7a2a', 'x', { mat: M.Neon, ghost: true });
		}
		const st = rod(f, -HX + 24, ROOF_Y + 12, s * 34, 4.5, 24, DARK, 'y', { mat: M.CorrodedMetal });
		st.Name = 'Stack';
		rod(f, -HX + 24, ROOF_Y + 24.2, s * 34, 5, 1.4, RUST, 'y', { mat: M.CorrodedMetal });
	}
}

function roof(): void {
	const f = folder('Roof');
	put(f, 0, ROOF_Y - 0.5, 0, HULL_L, 1, HULL_W, '#4c525a', { mat: M.DiamondPlate, name: 'Floor' });
	for (const s of [-1, 1]) {
		put(f, 0, ROOF_Y + 1.7, s * HZ, HULL_L, 3.4, 1.4, STEEL, { mat: M.Metal });
		put(f, 0, ROOF_Y + 3.6, s * HZ, HULL_L, 0.4, 1.8, '#ffab00', { mat: M.Metal });
		put(f, s * HX, ROOF_Y + 1.7, 0, 1.4, 3.4, HULL_W, STEEL, { mat: M.Metal });
		put(f, 0, ROOF_Y + 0.06, s * 47, HULL_L - 20, 0.12, 0.6, '#ffd740', { ghost: true });
	}
	put(f, 0, ROOF_Y + 0.06, 0, HULL_L - 24, 0.1, CELL * 2, '#5a616a', { mat: M.Metal, shadow: false });
	// The skylight over the Spine.
	for (let i = 0; i < 5; i++) put(f, 30 - i * 26, ROOF_Y + 0.14, 0, 20, 0.12, 10, GLASS, { mat: M.Glass, see: 0.35, shadow: false });
}

/** What makes plate look like a machine: seams, rivet lines, vents, streaks of rust, floodlights and her number. */
function dress(): void {
	const f = folder('Dress');
	const low = floorY(7) - 1, tall = DECK_H * 2 + 2;
	for (const s of [-1, 1]) {
		for (let i = 0; i < 14; i++) {
			const x = -HX + 14 + i * ((HULL_L - 28) / 13), z = s * (HZ + 2.1);
			put(f, x, low + tall / 2, z, 0.5, tall - 6, 0.5, DARK, { mat: M.Metal, ghost: true });
			if (i % 3 === 1) {
				put(f, x + 8, low + 13, z, 9, 5, 0.5, DARK, { mat: M.Metal, ghost: true });
				for (let k = 0; k < 4; k++) put(f, x + 8, low + 11.4 + k * 1.1, z + s * 0.3, 8.2, 0.5, 0.4, PLATE, { mat: M.Metal, ghost: true, turn: CFrame.Angles(s * 0.6, 0, 0) });
			} else put(f, x + 7 + (i % 2) * 3, low + 10 + (i % 4), z - s * 0.2, 1.4 + (i % 3), 11 - (i % 4), 0.2, RUST, { mat: M.CorrodedMetal, ghost: true, see: 0.35 });
		}
		// The roof's edge: floodlights and railing posts.
		for (let i = -5; i <= 5; i++) {
			put(f, i * 26, ROOF_Y + 5.2, s * (HZ - 0.4), 0.4, 3.4, 0.4, PLATE, { mat: M.Metal, ghost: true });
			if (i % 2 === 0) put(f, i * 26, ROOF_Y + 1.6, s * (HZ + 1.2), 4, 2, 1.2, '#fff0cc', { mat: M.Neon, ghost: true });
		}
		rod(f, 0, ROOF_Y + 6.8, s * (HZ - 0.4), 0.18, HULL_L - 20, PLATE, 'x', { mat: M.Metal, ghost: true });
		const n = put(f, HX - 58, floorY(6) + 6, s * (HZ + 2.1), 26, 13, 0.3, DARK, { mat: M.Metal, ghost: true, see: 0.99 });
		sign(n, '07', '#e8dcc0', s > 0 ? Enum.NormalId.Back : Enum.NormalId.Front);
	}
	// The prow: seams across the wedge and tow hooks.
	for (const z of [-54, -27, 0, 27, 54]) rod(f, HX + 25, 5, z, 1.6, 3, DARK, 'x', { mat: M.CorrodedMetal, ghost: true });
	// Hatches, ducts and lashings on the roof, clear of the guns' cells.
	for (const s of [-1, 1]) {
		rod(f, 0, ROOF_Y + 0.6, s * (HZ - 4), 0.6, HULL_L - 60, RUST, 'x', { mat: M.CorrodedMetal, ghost: true });
		for (let i = -4; i <= 4; i++) put(f, i * 28, ROOF_Y + 0.65, s * (HZ - 4), 1.2, 1.5, 1.8, DARK, { mat: M.Metal, ghost: true });
	}
}

export function buildHull(): void {
	for (let n = 1; n <= DECKS; n++) deck(n);
	for (const l of LIFTS) lift(l);
	crawlers();
	outside();
	roof();
	dress();
	cabin(folder('Cabin'));
	ship.Parent = Workspace;
}
