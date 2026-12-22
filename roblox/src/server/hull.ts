import { Workspace } from '@rbxts/services';
import { TITAN_DECK_INFO } from '../shared/sim/game/defs';
import { CAB, CELL, DECK_H, DECKS, floorY, HULL_L, HULL_W, KEEL, LIFTS, ROOF_Y, STATIONS } from '../shared/play/layout';
import { lamp, put, rod, sign } from '../shared/play/make';

/** The parts of the Titan that never change: hull, decks, windows, crawlers, lifts and the captain's cabin. */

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

function cabin(): void {
	const f = folder('Cabin');
	const { x0, x1, z, y, h } = CAB;
	const L = x1 - x0, mx = (x0 + x1) / 2;
	const wallC = '#343a43', trim = '#c8963c';
	put(f, mx, y - 1, 0, L, 2, z * 2, '#4a3a2c', { mat: M.WoodPlanks, name: 'Floor' });
	put(f, mx, y + 0.05, 0, L - 6, 0.12, 9, '#5a1f1f', { mat: M.Fabric, shadow: false });
	put(f, mx - 1, y + h + 0.6, 0, L + 6, 1.2, z * 2 + 4, wallC, { mat: M.Metal });
	// Glass all round: a low sill, tall panes, and mullions a hand wide.
	for (const s of [-1, 1]) {
		put(f, mx, y + 1.4, s * z, L, 2.8, 1, wallC, { mat: M.Metal });
		put(f, mx, y + 7.9, s * z, L, 10.2, 0.3, GLASS, { mat: M.Glass, see: 0.88, shadow: false });
		put(f, mx, y + 14, s * z, L, 2, 1, wallC, { mat: M.Metal });
		for (const x of [x0 + 0.5, x0 + 18, x0 + 35, x1 - 0.5]) put(f, x, y + h / 2, s * z, 0.9, h, 1.1, trim, { mat: M.Metal });
	}
	put(f, x1, y + 1.2, 0, 1, 2.4, z * 2, wallC, { mat: M.Metal });
	put(f, x1 + 0.6, y + 7.9, 0, 0.3, 11.4, z * 2, GLASS, { mat: M.Glass, see: 0.9, shadow: false });
	put(f, x1, y + 14.3, 0, 1.2, 1.6, z * 2, wallC, { mat: M.Metal });
	for (const k of [-z, -z / 3, z / 3, z]) put(f, x1, y + h / 2, k, 0.8, h, 0.6, trim, { mat: M.Metal });
	// The rear bulkhead, with the door out to the battle deck and a ramp down.
	for (const s of [-1, 1]) put(f, x0, y + h / 2, s * (z + 4) / 2 + s * 0, 1, h, z - 4, wallC, { mat: M.Metal });
	put(f, x0, y + 12, 0, 1, h - 9, 8, wallC, { mat: M.Metal });
	const up = y - ROOF_Y;
	put(f, x0 - 10, ROOF_Y + up / 2, 0, 10, up, 20, '#3a3f46', { mat: M.DiamondPlate, wedge: true, turn: CFrame.Angles(0, math.pi / 2, 0), name: 'Stairs' });
	for (const s of [-1, 1]) put(f, x0 - 10, ROOF_Y + up / 2 + 3, s * 5.4, 0.5, 0.5, 23, trim, { mat: M.Metal, turn: CFrame.Angles(0, math.pi / 2, 0).mul(CFrame.Angles(-math.atan2(up, 20), 0, 0)) });
	// What it stands on.
	put(f, mx, ROOF_Y + up / 2 - 1, 0, L - 4, up - 2, z * 2 - 6, wallC, { mat: M.Metal });
	for (const s of [-1, 1]) put(f, mx, ROOF_Y + up / 2, s * (z - 2.9), L - 10, 1, 0.3, '#ffab00', { mat: M.Neon, ghost: true });
	put(f, x0 - 0.7, y + 9.9, 0, 0.3, 1.2, 8, '#ff7043', { mat: M.Neon, ghost: true });
	// The console across the bow.
	put(f, x1 - 4.4, y + 0.9, 0, 6, 1.8, z * 2 - 6, '#22262d', { mat: M.Metal });
	put(f, x1 - 8.4, y + 0.5, 0, 0.3, 0.2, z * 2 - 6, '#40d0e8', { mat: M.Neon, ghost: true });
	const screen = (name: string, x: number, yy: number, zz: number, w: number, hh: number, yaw: number, tilt: number): BasePart => {
		const p = put(f, x, yy, zz, w, hh, 0.35, '#0a0f14', { name, turn: CFrame.Angles(0, yaw, 0).mul(CFrame.Angles(tilt, 0, 0)), shadow: false });
		put(f, x, yy, zz, w + 0.7, hh + 0.7, 0.3, trim, { mat: M.Metal, turn: CFrame.Angles(0, yaw, 0).mul(CFrame.Angles(tilt, 0, 0)).mul(new CFrame(0, 0, 0.12)), shadow: false });
		return p;
	};
	// A screen's Front face (-Z) looks back at the crew: toward -X from the bow.
	const aft = math.pi / 2;
	screen('Tactical', x1 - 6.6, y + 3, 17, 17, 5.6, aft, 0.95);
	screen('Gauges', x1 - 6.9, y + 2.3, 0, 11, 3.6, aft, 1);
	screen('World', x1 - 6.6, y + 3, -17, 17, 5.6, aft, 0.95);
	screen('Rank', x0 + 0.9, y + 8.6, 16, 18, 8, -aft, 0);
	screen('Aboard', x0 + 0.9, y + 8.6, -16, 18, 8, -aft, 0);
	for (const s of [13, -13]) {
		put(f, x0 + 2.2, y + 1.6, s, 3, 3.2, 14, '#22262d', { mat: M.Metal });
		put(f, x0 + 3.9, y + 3.1, s, 0.3, 0.2, 14, s > 0 ? '#ffab40' : '#69f0ae', { mat: M.Neon, ghost: true });
	}
	for (const st of STATIONS) {
		const look = new Vector3(math.cos(st.face), 0, math.sin(st.face));
		// The captain sits on a dais, to see over the console.
		const lift = st.key === 'helm' ? 1.5 : 0;
		if (lift > 0) rod(f, st.x, y + lift / 2, st.z, 4.4, lift, '#3a2a20', 'y', { mat: M.Wood });
		const at = new Vector3(st.x, y + 1.3 + lift, st.z);
		if (st.key !== 'helm' && st.key.sub(1, 3) !== 'gun') continue;
		const seat = new Instance('Seat');
		seat.Name = st.key;
		seat.Anchored = true;
		seat.Size = new Vector3(2.6, 0.6, 2.6);
		seat.CFrame = CFrame.lookAt(at, at.add(look));
		seat.Color = Color3.fromHex(st.key === 'helm' ? '#7a2a22' : '#3a4048');
		seat.Material = M.Leather;
		seat.Disabled = true;
		seat.TopSurface = Enum.SurfaceType.Smooth;
		seat.Parent = f;
		const back = at.sub(look.mul(1.5));
		put(f, back.X, y + 3.1 + lift, back.Z, 2.6, 4, 0.5, seat.Color, { mat: M.Leather, yaw: -st.face + math.pi / 2 });
		rod(f, at.X, y + 0.5 + lift, at.Z, 0.5, 1, DARK);
		if (st.key !== 'helm') {
			const c = at.add(look.mul(3.6));
			put(f, c.X, y + 1.5, c.Z, 7, 3, 2, '#22262d', { mat: M.Metal });
			put(f, c.X, y + 4.1, c.Z, 4.4, 2.2, 0.25, '#ff7043', { mat: M.Neon, see: 0.35, ghost: true });
		}
	}
	// The wheel and the throttle.
	const w = folder('Wheel', f);
	rod(w, x1 - 11, y + 3, 0, 1.7, 0.35, '#8d5a2b', 'x', { mat: M.Wood });
	rod(w, x1 - 11.05, y + 3, 0, 1.25, 0.4, '#22262d', 'x');
	for (let i = 0; i < 4; i++) put(w, x1 - 11.1, y + 3, 0, 0.2, 4.2, 0.22, trim, { mat: M.Metal, turn: CFrame.Angles((i * math.pi) / 4, 0, 0) });
	rod(f, x1 - 9.6, y + 2.6, 0, 0.3, 3, DARK, 'x');
	put(f, x1 - 10, y + 3, 3.6, 1.4, 0.5, 0.9, '#22262d');
	rod(f, x1 - 10, y + 4, 3.6, 0.14, 2, trim, 'y', { mat: M.Metal });
	const knob = put(f, x1 - 10, y + 5, 3.6, 0.8, 0.8, 0.8, '#d32f2f', { shape: Enum.PartType.Ball });
	knob.Name = 'Throttle';
	const l1 = put(f, mx + 8, y + h - 0.2, 0, 14, 0.2, 1, '#ffe0b0', { mat: M.Neon, ghost: true });
	lamp(l1, '#ffd9a0', 34, 0.7);
	const l2 = put(f, x0 + 8, y + h - 0.2, 0, 8, 0.2, 1, '#ffe0b0', { mat: M.Neon, ghost: true });
	lamp(l2, '#ffd9a0', 30, 0.7);
	// Lift A comes up inside: clear floor in front of its door.
	const spawn = new Instance('SpawnLocation');
	spawn.Anchored = true;
	spawn.Neutral = true;
	spawn.Transparency = 1;
	spawn.CanCollide = false;
	spawn.Size = new Vector3(10, 0.2, 8);
	spawn.CFrame = CFrame.lookAt(new Vector3(84, y + 0.3, 6), new Vector3(120, y + 0.3, 6));
	spawn.Duration = 0;
	spawn.Parent = f;
	spawn.FindFirstChildOfClass('Decal')?.Destroy();
}

export function buildHull(): void {
	for (let n = 1; n <= DECKS; n++) deck(n);
	for (const l of LIFTS) lift(l);
	crawlers();
	outside();
	roof();
	cabin();
	ship.Parent = Workspace;
}
