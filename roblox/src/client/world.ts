import { Lighting, Workspace } from '@rbxts/services';
import { hex, shade } from '../shared/play/make';
import { STYLES } from '../shared/play/kinds';
import { S } from '../shared/play/layout';
import { readGround, type Ground } from '../shared/play/wire';
import { OBS, OBS_COLOR, TER, TERRAIN } from '../shared/sim/shared/map';
import { ZONES } from '../shared/sim/shared/zones';
import { ship, worldCF } from './pose';

/** The wasteland going by: ground, rocks, trees, ruins and towns, all moved round the ship every frame. */

const M = Enum.Material;
const CH = 32;
/** Drop ground this many chunks out: always further than where the server forgets it sent it (REACH + 3.5). */
const KEEP = 14.5;
/** Most parts out there at once: past this, distant chunks go without their clutter. Eases off on a slow machine. */
let most = 2400;
const LEAST = 900, TOP = 3400;

export const outside = new Instance('Folder');
outside.Name = 'Wasteland';
outside.Parent = Workspace;

interface Piece {
	cx: number;
	cy: number;
	g: Ground;
	parts: BasePart[];
	/** Where each is, from the chunk's corner. */
	at: CFrame[];
	full: boolean;
	/** Its parts have been put where they go since it was built. */
	set: boolean;
	/** Left where it was while out of sight. */
	late: boolean;
}
export const pieces = new Map<number, Piece>();
const keyOf = (cx: number, cy: number): number => cy * 65536 + cx;
const spare: Part[] = [];
let count = 0;

const TER_MAT: Record<number, Enum.Material> = {
	[TER.RUST]: M.Slate, [TER.DIRT]: M.Ground, [TER.ROAD]: M.Asphalt, [TER.SAND]: M.Sand, [TER.DUNE]: M.Sand, [TER.ICE]: M.Ice, [TER.SNOW]: M.Snow, [TER.ASH]: M.Ground,
	[TER.BASALT]: M.Basalt, [TER.LAVA]: M.Neon, [TER.GLASS]: M.Glacier, [TER.CRATER]: M.Ground, [TER.MUD]: M.Mud, [TER.ACID]: M.Neon, [TER.CONCRETE]: M.Concrete,
	[TER.METAL]: M.DiamondPlate, [TER.CAMP]: M.Ground, [TER.GRASS]: M.Grass, [TER.WATER]: M.SmoothPlastic,
};
const OBS_MAT: Record<number, Enum.Material> = {
	[OBS.ROCK]: M.Rock, [OBS.BOULDER]: M.Rock, [OBS.RUIN]: M.Concrete, [OBS.SANDSTONE]: M.Sandstone, [OBS.ICE_SPIRE]: M.Ice, [OBS.BASALT]: M.Basalt, [OBS.SHARD]: M.Neon,
	[OBS.FUNGUS]: M.SmoothPlastic, [OBS.CLIFF]: M.Rock, [OBS.WRECK]: M.CorrodedMetal, [OBS.WALL]: M.Metal, [OBS.PILLAR]: M.Marble, [OBS.TREE]: M.Grass, [OBS.BASTION]: M.Metal, [OBS.STRUCT]: M.Metal,
};

function part(p: Piece, at: CFrame, sx: number, sy: number, sz: number, color: Color3, mat: Enum.Material, shape: Enum.PartType = Enum.PartType.Block): void {
	let b = spare.pop();
	if (!b) {
		b = new Instance('Part');
		b.Anchored = true;
		b.CanCollide = false;
		b.CanQuery = false;
		b.CanTouch = false;
		b.TopSurface = Enum.SurfaceType.Smooth;
		b.BottomSurface = Enum.SurfaceType.Smooth;
	}
	b.Shape = shape;
	b.Size = new Vector3(sx, sy, sz);
	b.Color = color;
	b.Material = mat;
	b.CastShadow = sy > 12 && at.Y > 0;
	b.Parent = outside;
	p.parts.push(b);
	p.at.push(at);
	count++;
}

/** A steady pseudo-random number for a spot. */
const rnd = (a: number, b: number, c = 0): number => {
	const v = math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
	return v - math.floor(v);
};

function ground(p: Piece): void {
	const g = p.g, done: boolean[] = [];
	for (let y = 0; y < 4; y++) {
		for (let x = 0; x < 4; x++) {
			const i = y * 4 + x, t = g.ter[i];
			if (done[i]) continue;
			let w = 1, d = 1;
			while (x + w < 4 && !done[i + w] && g.ter[i + w] === t) w++;
			while (y + d < 4) {
				let all = true;
				for (let k = 0; k < w; k++) if (done[i + d * 4 + k] || g.ter[i + d * 4 + k] !== t) all = false;
				if (!all) break;
				d++;
			}
			for (let r = 0; r < d; r++) for (let k = 0; k < w; k++) done[i + r * 4 + k] = true;
			const liquid = t === TER.WATER || t === TER.LAVA || t === TER.ACID, k = rnd(p.cx, p.cy, t) * 0.12 - 0.06;
			// Roads sit a hand higher, water lower, so nothing flickers where they meet.
			const top = t === TER.ROAD ? 0.35 : liquid ? -0.6 : 0;
			part(p, new CFrame((x + w / 2) * 8 * S, top - 1.5, (y + d / 2) * 8 * S), w * 8 * S, 3, d * 8 * S, shade(hex(TERRAIN[t]?.color ?? '#6a5540'), k), TER_MAT[t] ?? M.Ground);
		}
	}
}

function clutter(p: Piece, most: number): void {
	const g = p.g;
	let n = 0;
	for (const b of g.blocks) {
		if (n >= most) break;
		n++;
		const x = (b.x + b.w / 2) * S, z = (b.y + b.d / 2) * S, sx = b.w * S, sz = b.d * S, h = b.h * S;
		const r = rnd(b.x + p.cx * 32, b.y + p.cy * 32);
		const col = shade(hex(OBS_COLOR[b.obs] ?? '#6a6460'), r * 0.24 - 0.12), mat = OBS_MAT[b.obs] ?? M.Rock;
		if (b.obs === OBS.TREE) {
			const s = math.min(16, math.max(5, math.min(sx, sz) * 1.1)), up = math.max(h * 0.4, 4);
			part(p, new CFrame(x, up / 2, z), 1.3, up, 1.3, hex('#4e3a2a'), M.Wood);
			part(p, new CFrame(x, up + s * 0.35, z).mul(CFrame.Angles(0, r * 6, 0)), s, s, s, col, M.Grass, Enum.PartType.Ball);
		} else if (b.obs === OBS.ICE_SPIRE || b.obs === OBS.SHARD) {
			part(p, new CFrame(x, h * 0.42, z).mul(CFrame.Angles(r * 0.5 - 0.25, r * 6, 0.22 - r * 0.4)), sx * 0.7, h * 1.15, sz * 0.7, col, mat);
		} else if (b.obs === OBS.FUNGUS) {
			part(p, new CFrame(x, h * 0.35, z), sx * 0.3, h * 0.7, sz * 0.3, shade(col, 0.5), mat);
			part(p, new CFrame(x, h * 0.8, z), sx * 1.2, math.max(2, h * 0.4), sz * 1.2, col, mat, Enum.PartType.Ball);
		} else if (b.obs === OBS.ROCK || b.obs === OBS.BOULDER || b.obs === OBS.SANDSTONE || b.obs === OBS.WRECK) {
			part(p, new CFrame(x, h * 0.32, z).mul(CFrame.Angles(r * 0.7 - 0.35, r * 6, r * 0.5 - 0.25)), sx * 0.95, h, sz * 0.95, col, mat);
		} else part(p, new CFrame(x, h / 2, z), sx, h, sz, col, mat);
	}
}

const WALLS: Record<string, [string, string, Enum.Material]> = {
	gutted: ['#7c7368', '#4a443c', M.Concrete], barn: ['#8a3a2a', '#5a4a3a', M.WoodPlanks], hall: ['#8a8578', '#4a5a4a', M.Brick], raidshack: ['#7a4a32', '#3a2a22', M.CorrodedMetal],
	shack: ['#8a6a4a', '#5a5048', M.WoodPlanks], shop: ['#9a8468', '#6a3a32', M.Brick], tanks: ['#a8a89a', '#7a4a32', M.CorrodedMetal], chimney: ['#7a4a3a', '#2a2420', M.Brick],
	obelisk: ['#5a4a7a', '#b388ff', M.Marble], silo: ['#b0aca0', '#7a828c', M.Metal], stack: ['#6a7078', '#40454d', M.Metal], tower: ['#6e7278', '#3a3f46', M.Concrete],
};

function lots(p: Piece): void {
	for (const l of p.g.lots) {
		const st = STYLES[l.style] ?? 'gutted';
		const [wall, roof, mat] = WALLS[st] ?? WALLS.gutted;
		const w = (l.x1 - l.x0) * S, d = (l.y1 - l.y0) * S, h = l.h * S;
		const x = (l.x0 - p.cx * CH) * S + w / 2, z = (l.y0 - p.cy * CH) * S + d / 2;
		const wc = shade(hex(wall), rnd(l.v, l.style) * 0.2 - 0.1), rc = hex(roof);
		if (st === 'tanks' || st === 'silo' || st === 'chimney') {
			const r = math.min(w, d);
			part(p, new CFrame(x, h / 2, z).mul(CFrame.Angles(0, 0, math.pi / 2)), h, r, r, wc, mat, Enum.PartType.Cylinder);
			part(p, new CFrame(x, h, z).mul(CFrame.Angles(0, 0, math.pi / 2)), 1.5, r * 1.06, r * 1.06, rc, mat, Enum.PartType.Cylinder);
			continue;
		}
		part(p, new CFrame(x, h / 2, z), w, h, d, wc, mat);
		if (st === 'obelisk') {
			part(p, new CFrame(x, h + 4, z).mul(CFrame.Angles(0, 0.78, 0)), w * 0.4, 8, d * 0.4, rc, M.Neon);
			continue;
		}
		if (st === 'barn' || st === 'shack' || st === 'shop' || st === 'hall') {
			// A pitched roof: a square bar on its edge, sunk into the walls.
			const long = w >= d, span = long ? d : w;
			const tilt = long ? CFrame.Angles(math.pi / 4, 0, 0) : CFrame.Angles(0, 0, math.pi / 4);
			part(p, new CFrame(x, h, z).mul(tilt), long ? w + 1.5 : span * 0.72, span * 0.72, long ? span * 0.72 : d + 1.5, rc, st === 'shack' ? M.CorrodedMetal : M.WoodPlanks);
		} else part(p, new CFrame(x, h + 0.7, z), w + 1.6, 1.4, d + 1.6, rc, mat);
		// A band of windows, lit where somebody's home.
		if (h > 9) part(p, new CFrame(x, h * 0.62, z), w + 0.3, math.min(3, h * 0.16), d * 0.7, l.v % 3 === 0 ? hex('#ffd98a') : hex('#1c2126'), l.v % 3 === 0 ? M.Neon : M.Glass);
		if (h > 24) part(p, new CFrame(x, h * 0.34, z), w * 0.7, 2.4, d + 0.3, hex('#1c2126'), M.Glass);
	}
}

function clear(p: Piece): void {
	for (const b of p.parts) {
		b.Parent = undefined;
		if (spare.size() < 1200) spare.push(b as Part);
		else b.Destroy();
	}
	count -= p.parts.size();
	p.parts.clear();
	p.at.clear();
}

function build(p: Piece, full: boolean): void {
	clear(p);
	p.full = full;
	p.set = false;
	fresh = true;
	ground(p);
	lots(p);
	clutter(p, count > most ? (full ? 8 : 0) : full ? 26 : 7);
	if (full && count < most) detail(p);
}

/** Close by, the ground's own detail: drifts and stains that break up the patches, and stones. */
const HARD = new Set<number>([TER.ROAD, TER.CONCRETE, TER.METAL, TER.WATER, TER.LAVA, TER.ACID]);
function detail(p: Piece): void {
	for (let i = 0; i < 7; i++) {
		const a = rnd(p.cx + i * 3, p.cy, 11), b = rnd(p.cx, p.cy + i * 5, 12), c = rnd(p.cx + i, p.cy - i, 13);
		const t = p.g.ter[math.min(3, math.floor(b * 4)) * 4 + math.min(3, math.floor(a * 4))];
		if (HARD.has(t)) continue;
		const col = shade(hex(TERRAIN[t]?.color ?? '#6a5540'), c * 0.12 - 0.06), mat = TER_MAT[t] ?? M.Ground;
		if (i < 5) {
			// A low drift: the very top of a great buried ball, so it has no edge.
			const r = 26 + c * 80, up = 0.7 + b * 1.1;
			part(p, new CFrame(a * CH * S, up - r, b * CH * S), r * 2, r * 2, r * 2, col, mat, Enum.PartType.Ball);
		} else {
			const s = 1.2 + c * 2.6;
			part(p, new CFrame(a * CH * S, s * 0.3, b * CH * S).mul(CFrame.Angles(c * 2, a * 6, b * 2)), s * 1.4, s, s * 1.2, shade(col, -0.3), M.Slate);
		}
	}
}

const queue: Ground[] = [];
export function receive(b: buffer): void {
	for (const c of readGround(b)) queue.push(c);
}

const far = (p: { cx: number; cy: number }): number => math.sqrt((p.cx + 0.5 - ship.x / CH) ** 2 + (p.cy + 0.5 - ship.y / CH) ** 2);

/* ---------------- what's past the edge ---------------- */

const plate = new Instance('Part');
plate.Anchored = true;
plate.CanCollide = false;
plate.CanQuery = false;
plate.Size = new Vector3(2048, 2, 2048);
plate.CFrame = new CFrame(0, -3.6, 0);
plate.Material = M.Ground;
plate.CastShadow = false;
plate.Parent = outside;
const rim: { p: BasePart; a: number; d: number; h: number }[] = [];
for (let i = 0; i < 60; i++) {
	const a = (i / 60) * math.pi * 2 + rnd(i, 1) * 0.1, h = 90 + rnd(i, 2) * 190, d = 1200 + rnd(i, 3) * 400;
	const p = new Instance('Part');
	p.Anchored = true;
	p.CanCollide = false;
	p.CanQuery = false;
	p.CastShadow = false;
	p.Material = M.Rock;
	p.Size = new Vector3(90 + rnd(i, 5) * 120, h * 1.7, h * 1.7);
	p.Parent = outside;
	rim.push({ p, a, d, h });
}
const air = new Instance('Atmosphere');
air.Density = 0.34;
air.Offset = 0.12;
air.Haze = 1.7;
air.Glare = 0.15;
air.Parent = Lighting;
let zone = -1;

/** The light of the zone she's in, easing across borders. */
export function mood(z: number, storm: boolean, dt: number): void {
	const d = ZONES[z];
	if (!d) return;
	const k = zone < 0 ? 1 : math.min(1, dt * 0.6);
	zone = z;
	const fog = hex(d.fog), gr = hex(d.ground);
	air.Color = air.Color.Lerp(fog, k);
	air.Decay = air.Decay.Lerp(shade(fog, -0.35), k);
	air.Density += ((storm ? 0.55 : 0.34) - air.Density) * k;
	Lighting.OutdoorAmbient = Lighting.OutdoorAmbient.Lerp(shade(hex(d.sky), -0.45), k);
	Lighting.ColorShift_Top = Lighting.ColorShift_Top.Lerp(shade(hex(d.sun), -0.75), k);
	plate.Color = plate.Color.Lerp(shade(gr, 0.18), k);
	for (const r of rim) r.p.Color = r.p.Color.Lerp(shade(gr, 0.1), k);
}

const parts: BasePart[] = [], frames: CFrame[] = [];
let sweep = 0;
let pace = 1 / 60, paceT = 0, thin = 0;
/** Where she was when everything was last moved, and whether anything's been built or cleared since. */
let atX = 0, atY = 0, atR = 0, fresh = true;

/** Something out of sight is still where it was a few frames ago. */
let behind = false, turn = 0;
const MID = new CFrame((CH * S) / 2, 0, (CH * S) / 2);
/** Could any of the chunk round this spot be on the screen? */
function seen(at: CFrame): boolean {
	const cam = Workspace.CurrentCamera!, v = at.Position.sub(cam.CFrame.Position), d = v.Magnitude;
	if (d < 170) return true;
	const size = cam.ViewportSize, wide = size.X / math.max(1, size.Y);
	const half = math.atan(math.tan(math.rad(cam.FieldOfView) / 2) * math.sqrt(1 + wide * wide));
	return math.acos(math.clamp(v.Dot(cam.CFrame.LookVector) / d, -1, 1)) < half + math.asin(math.min(1, 100 / d));
}

/** Fewer rocks and trees when frames come slowly, more again when there's time to spare. */
function ease(dt: number): void {
	pace += (math.min(dt, 0.2) - pace) * math.min(1, dt * 1.5);
	paceT += dt;
	if (paceT < 2.5) return;
	paceT = 0;
	const was = most;
	if (pace > 1 / 38) most = math.max(LEAST, math.floor(math.min(most, count) * 0.75));
	else if (pace < 1 / 55) most = math.min(TOP, most + 120);
	// Strip the distant chunks that are already out there, a few at a time.
	if (most < was) thin = 40;
}

export function tick(dt: number): void {
	if (!ship.ok) return;
	const t0 = os.clock();
	while (queue.size() > 0 && os.clock() - t0 < 0.003) {
		const g = queue.shift()!;
		const k = keyOf(g.cx, g.cy), old = pieces.get(k);
		if (old) clear(old);
		const p: Piece = { cx: g.cx, cy: g.cy, g, parts: [], at: [], full: false, set: false, late: false };
		pieces.set(k, p);
		build(p, far(p) < 5);
	}
	ease(dt);
	sweep += dt;
	if (sweep > 0.3) {
		sweep = 0;
		let built = 0;
		for (const [k, p] of pieces) {
			const d = far(p);
			if (d > KEEP) {
				clear(p);
				pieces.delete(k);
			} else if (thin > 0 && count > most && built < 8 && !p.full && p.g.blocks.size() > 0 && p.parts.size() > 4) {
				build(p, false);
				built++;
				thin--;
			} else if (built < 4 && p.full !== d < (p.full ? 6 : 5)) {
				build(p, !p.full);
				built++;
			}
		}
	}
	// Parked: nothing out there has to move, once what's out of sight has caught up.
	const moved = fresh || math.abs(ship.x - atX) >= 0.002 || math.abs(ship.y - atY) >= 0.002 || math.abs(ship.rot - atR) >= 0.00002;
	if (!moved && !behind) return;
	behind = false;
	turn++;
	fresh = false;
	atX = ship.x;
	atY = ship.y;
	atR = ship.rot;
	parts.clear();
	frames.clear();
	for (const [, p] of pieces) {
		if (!moved && !p.late) continue;
		const w = worldCF(p.cx * CH, p.cy * CH);
		// What the camera can't see only needs to keep up roughly; it's put right the moment it comes into view.
		if (moved && p.set && (turn + p.cx * 3 + p.cy) % 6 !== 0 && !seen(w.mul(MID))) {
			p.late = true;
			behind = true;
			continue;
		}
		p.late = false;
		p.set = true;
		for (let i = 0; i < p.parts.size(); i++) {
			parts.push(p.parts[i]);
			frames.push(w.mul(p.at[i]));
		}
	}
	for (const r of rim) {
		const a = r.a - ship.rot;
		parts.push(r.p);
		frames.push(new CFrame(math.cos(a) * r.d, -8, math.sin(a) * r.d).mul(CFrame.Angles(0, -a, 0)).mul(CFrame.Angles(0.785 + math.sin(r.h) * 0.12, 0, 0)));
	}
	Workspace.BulkMoveTo(parts, frames, Enum.BulkMoveMode.FireCFrameChanged);
}
