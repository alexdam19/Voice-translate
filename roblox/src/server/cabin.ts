import { CAB, LIFTS, ROOF_Y, STATIONS } from '../shared/play/layout';
import { ball, hex, lamp, put, rod, shade, sign } from '../shared/play/make';

/**
 * The captain's cabin: a warship's bridge. Layered plate and ribs, rubber matting, soft light from recessed strips,
 * screens on arms, padded chairs, a holographic table, and a flight yoke at the helm.
 */

const M = Enum.Material;
const GUN = '#3a424a', MID = '#545f69', PALE = '#98a2aa', BLACK = '#15181b', PAD = '#23282d', CYAN = '#40d0e8', AMBER = '#ffab40', RED = '#ff4a3a', GLASS = '#9fd8ff', WARM = '#ffdfb4', COOL = '#d6ecff';
/** Lights and lines too thin to stub a toe on. */
const GLOW = { mat: M.Neon, ghost: true };
const SOFT = { mat: M.Metal, shadow: false };

/** Light falling from one face of a part, soft at the edges. */
function shine(p: BasePart, face: Enum.NormalId, color: string, range: number, brightness: number, angle = 120): void {
	const l = new Instance('SurfaceLight');
	l.Face = face;
	l.Color = hex(color);
	l.Range = range;
	l.Brightness = brightness;
	l.Angle = angle;
	l.Shadows = false;
	l.Parent = p;
}

/** A padded chair on a pedestal, facing `look`. The seat itself is made by whoever wants somebody in it. */
function chair(f: Instance, at: Vector3, look: Vector3, stripe: string): void {
	const c = CFrame.lookAt(at, at.add(look));
	const bit = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string, mat: Enum.Material, tilt = 0): void => {
		put(f, 0, 0, 0, sx, sy, sz, color, { mat, ghost: true, turn: c.mul(new CFrame(x, y, z)).mul(CFrame.Angles(tilt, 0, 0)) }).CastShadow = true;
	};
	// (-Z is forward in here, and X is across.)
	for (const s of [-1, 1]) {
		bit(s * 1.45, 0.3, 0, 0.45, 0.7, 2.7, PAD, M.Leather);
		bit(s * 1.25, 2.2, 1.55, 0.45, 3, 0.8, PAD, M.Leather, 0.12);
		bit(s * 1.75, 1.15, 0, 0.5, 0.28, 2.5, BLACK, M.Rubber);
		bit(s * 1.75, 0.6, 0.6, 0.3, 1, 0.4, MID, M.Metal);
		bit(s * 1.75, 1.34, -0.8, 0.34, 0.1, 0.5, stripe, M.Neon);
	}
	bit(0, 2.3, 1.62, 2.1, 3.6, 0.5, '#2c3238', M.Leather, 0.12);
	bit(0, 1.7, 1.36, 1.8, 0.12, 0.14, stripe, M.Neon, 0.12);
	bit(0, 2.7, 1.42, 1.8, 0.8, 0.3, PAD, M.Fabric, 0.12);
	bit(0, 4.5, 1.86, 1.4, 0.9, 0.55, PAD, M.Leather, 0.12);
	bit(0, 2.4, 1.98, 2.3, 3.2, 0.2, GUN, M.Metal, 0.12);
	// The back of the shell: ribs, a lit spine and a grab bar.
	for (let k = 0; k < 4; k++) bit(0, 1.4 + k * 0.62, 2.02 + k * 0.074, 1.7, 0.16, 0.14, k % 2 === 0 ? MID : BLACK, M.Metal, 0.12);
	bit(0, 3.75, 2.3, 1.1, 0.14, 0.1, stripe, M.Neon, 0.12);
	for (const s of [-1, 1]) bit(s * 1.02, 2.4, 2.1, 0.12, 2.9, 0.12, PALE, M.Metal, 0.12);
	rod(f, at.X, at.Y - 0.85, at.Z, 0.38, 1.2, PALE, 'y', { mat: M.Metal, ghost: true });
	rod(f, at.X, at.Y - 1.24, at.Z, 1.25, 0.14, GUN, 'y', { mat: M.DiamondPlate, ghost: true });
}

/** A bank of little lit buttons, `n` across and `m` deep, on a surface with this frame. */
function buttons(f: Instance, at: CFrame, n: number, m: number, gap = 0.42): void {
	for (let i = 0; i < n; i++) {
		for (let k = 0; k < m; k++) {
			const q = (i * 7 + k * 5 + n) % 9, on = q < 4;
			put(f, 0, 0, 0, 0.24, 0.1, 0.24, q === 0 ? RED : q < 2 ? AMBER : q < 4 ? CYAN : '#4a545d', { mat: on ? M.Neon : M.SmoothPlastic, ghost: true, turn: at.mul(new CFrame((k - (m - 1) / 2) * gap, 0.05, (i - (n - 1) / 2) * gap)) });
		}
	}
}

function floor(f: Instance): void {
	const { x0, x1, z, y } = CAB, mx = (x0 + x1) / 2, L = x1 - x0;
	put(f, mx, y - 1, 0, L, 2, z * 2, GUN, { mat: M.Metal, name: 'Floor' });
	// Plates either side, seams between them, a tread-plate road up the middle with light down its edges.
	const n = 6, w = (L - 3) / n;
	for (let i = 0; i < n; i++) {
		for (const s of [-1, 1]) {
			for (let k = 0; k < 3; k++) {
				const tone = ((i * 5 + k * 3 + (s > 0 ? 2 : 0)) % 7) / 7;
				put(f, x0 + 1.5 + w * (i + 0.5), y + 0.04, s * (9.6 + k * 7.1), w - 0.25, 0.1, 6.85, shade(hex(MID), tone * 0.16 - 0.1), { mat: (i + k) % 4 === 0 ? M.DiamondPlate : M.Metal, shadow: false });
			}
		}
	}
	put(f, mx, y + 0.06, 0, L - 3, 0.14, 11, '#343b43', { mat: M.DiamondPlate, shadow: false });
	put(f, mx, y + 0.1, 0, L - 3, 0.12, 5.4, '#1c2024', { mat: M.Rubber, shadow: false });
	for (const s of [-1, 1]) {
		put(f, mx, y + 0.12, s * 5.75, L - 3, 0.1, 0.16, CYAN, GLOW);
		put(f, mx, y + 0.1, s * 3, L - 3, 0.14, 0.22, PALE, SOFT);
	}
	for (const x of [x0 + 2.4]) {
		for (let i = 0; i < 8; i++) put(f, x, y + 0.15, i * 1.3 - 4.55, 1.5, 0.08, 0.62, i % 2 === 0 ? '#c99a2e' : BLACK, { mat: M.Metal, ghost: true, yaw: 0.6 });
	}
}

function ceiling(f: Instance): void {
	const { x0, x1, z, y, h } = CAB, mx = (x0 + x1) / 2, L = x1 - x0, top = y + h;
	put(f, mx - 1, top + 0.6, 0, L + 6, 1.2, z * 2 + 4, GUN, { mat: M.Metal });
	const n = 6, step = (L - 5) / (n - 1);
	for (let i = 0; i < n; i++) {
		const x = x0 + 2.5 + i * step;
		// A rib: up one wall, across, and down the other.
		put(f, x, top - 0.6, 0, 1.1, 1.2, z * 2 - 8, MID, { mat: M.Metal });
		put(f, x, top - 1.25, 0, 0.35, 0.14, z * 2 - 14, BLACK, { mat: M.Rubber, ghost: true });
		for (const s of [-1, 1]) {
			put(f, x, top - 2.4, s * (z - 2.6), 1.1, 1.1, 6, MID, { mat: M.Metal, turn: CFrame.Angles((s * math.pi) / 4, 0, 0) });
			put(f, x, y + h / 2 - 1.5, s * (z - 0.7), 1.2, h - 3, 0.9, MID, { mat: M.Metal });
			put(f, x, y + 6.8, s * (z - 1.18), 0.28, 5.6, 0.1, i % 2 === 0 ? CYAN : '#2a6f7f', GLOW);
			put(f, x, y + 3.3, s * (z - 1.24), 1.4, 0.5, 0.2, PALE, SOFT);
		}
		if (i === n - 1) continue;
		const bx = x + step / 2;
		for (const s of [-1, 1]) {
			// A sunken light: housing, soft diffuser, and the light it throws.
			put(f, bx, top - 0.2, s * 10, step - 2, 0.5, 3.4, BLACK, { mat: M.Metal, ghost: true });
			const d = put(f, bx, top - 0.5, s * 10, step - 2.8, 0.12, 2.2, i === 0 ? WARM : COOL, GLOW);
			shine(d, Enum.NormalId.Bottom, i === 0 ? WARM : COOL, 22, i === 0 ? 1.4 : 1.1, 140);
			put(f, bx, top - 0.18, s * 18.6, step - 1.6, 0.4, 9, shade(hex(MID), 0.12), { mat: i % 2 === 0 ? M.DiamondPlate : M.Metal, ghost: true });
		}
		// The middle: vents and access panels.
		put(f, bx, top - 0.2, 0, step - 2, 0.4, 9, shade(hex(GUN), -0.2), { mat: M.Metal, ghost: true });
		for (let k = 0; k < 6; k++) put(f, bx, top - 0.5, k * 1.1 - 2.75, step - 3.4, 0.3, 0.3, i % 2 === 0 ? PALE : MID, { mat: M.Metal, ghost: true, turn: CFrame.Angles(0.6, 0, 0) });
	}
	// Pipes and cable along the shoulders.
	for (const s of [-1, 1]) {
		rod(f, mx, top - 1.5, s * 22.2, 0.36, L - 3, '#5a4a3c', 'x', { mat: M.CorrodedMetal, ghost: true });
		rod(f, mx, top - 1.3, s * 21.2, 0.24, L - 3, PALE, 'x', { mat: M.Metal, ghost: true });
		for (const [q, c] of [[20.4, '#7a3a2a'], [20.1, '#2a4a5a'], [19.8, BLACK]] as [number, string][]) rod(f, mx, top - 1.45, s * q, 0.13, L - 3, c, 'x', { mat: M.Rubber, ghost: true });
	}
}

function walls(f: Instance): void {
	const { x0, x1, z, y, h } = CAB, mx = (x0 + x1) / 2, L = x1 - x0;
	const n = 5, step = (L - 5) / n;
	for (const s of [-1, 1]) {
		put(f, mx, y + 1.4, s * z, L, 2.8, 1, GUN, { mat: M.Metal });
		put(f, mx, y + 7.9, s * z, L, 10.2, 0.3, GLASS, { mat: M.Glass, see: 0.9, shadow: false });
		put(f, mx, y + 14, s * z, L, 2, 1, GUN, { mat: M.Metal });
		put(f, mx, y + 2.95, s * (z - 0.55), L - 4, 0.3, 0.9, BLACK, { mat: M.Rubber, ghost: true });
		put(f, mx, y + 2.68, s * (z - 0.58), L - 5, 0.1, 0.1, AMBER, GLOW);
		rod(f, mx, y + 3.9, s * (z - 1.5), 0.14, L - 6, PALE, 'x', { mat: M.Metal, ghost: true });
		for (let i = 0; i < n; i++) {
			const x = x0 + 2.5 + step * (i + 0.5);
			put(f, x, y + 1.45, s * (z - 0.7), step - 2, 2, 0.4, shade(hex(MID), (i % 3) * 0.05), { mat: i % 2 === 0 ? M.Metal : M.DiamondPlate, ghost: true });
			put(f, x - step * 0.28, y + 1.45, s * (z - 0.95), 1.6, 1.1, 0.16, BLACK, { mat: M.Metal, ghost: true });
			for (let k = 0; k < 3; k++) put(f, x - step * 0.28 + k * 0.45 - 0.45, y + 1.6, s * (z - 1.05), 0.16, 0.16, 0.06, k === i % 3 ? AMBER : k === 1 ? CYAN : '#5a656e', { mat: M.Neon, ghost: true });
			// A finer frame inside each pane.
			put(f, x, y + 10.9, s * (z - 0.3), step - 1, 0.18, 0.3, MID, { mat: M.Metal, ghost: true });
		}
	}
	// The windscreen: a low sill, thin raked posts, and a hood over the top with its own row of lights.
	put(f, x1, y + 1.2, 0, 1, 2.4, z * 2, GUN, { mat: M.Metal });
	put(f, x1 + 0.6, y + 7.9, 0, 0.3, 11.4, z * 2, GLASS, { mat: M.Glass, see: 0.92, shadow: false });
	put(f, x1 - 0.4, y + 14, 0, 2.4, 2.2, z * 2, GUN, { mat: M.Metal });
	put(f, x1 - 1.9, y + 13.4, 0, 1.4, 0.7, z * 2 - 8, BLACK, { mat: M.Rubber, ghost: true });
	for (const k of [-z + 0.4, -z * 0.45, z * 0.45, z - 0.4]) {
		put(f, x1 - 0.1, y + h / 2, k, 0.7, h, 0.5, MID, { mat: M.Metal });
		put(f, x1 - 0.5, y + h / 2, k, 0.12, h - 4, 0.12, '#2a6f7f', GLOW);
	}
	for (let i = 0; i < 15; i++) put(f, x1 - 2.65, y + 13.4, (i - 7) * 2.6, 0.08, 0.28, 1.5, i % 5 === 2 ? AMBER : i % 7 === 3 ? RED : i % 3 === 0 ? CYAN : '#2c343b', { mat: i % 5 === 2 || i % 7 === 3 || i % 3 === 0 ? M.Neon : M.Metal, ghost: true });
}

/** The after bulkhead: the door to the battle deck, racks of electronics, lockers. */
function stern(f: Instance): void {
	const { x0, z, y, h } = CAB, up = y - ROOF_Y;
	for (const s of [-1, 1]) {
		put(f, x0, y + h / 2, (s * (z + 4)) / 2, 1, h, z - 4, GUN, { mat: M.Metal });
		put(f, x0 + 0.6, y + h / 2, s * 4.6, 0.8, h - 5, 1.1, PALE, { mat: M.Metal });
		put(f, x0 + 1.05, y + 4.6, s * 4.6, 0.1, 6.6, 0.2, AMBER, GLOW);
		// Racks, with their lights.
		put(f, x0 + 1.7, y + 5, s * 27.6, 2.4, 10, 4, BLACK, { mat: M.Metal });
		for (let k = 0; k < 7; k++) {
			put(f, x0 + 2.95, y + 1.3 + k * 1.25, s * 27.6, 0.14, 1, 3.5, shade(hex(GUN), (k % 3) * 0.06), { mat: M.Metal, ghost: true });
			for (let q = 0; q < 5; q++) if ((k * 3 + q * 5) % 7 < 4) put(f, x0 + 3.05, y + 1.5 + k * 1.25, s * 27.6 - 1.2 + q * 0.6, 0.06, 0.14, 0.24, (k + q) % 5 === 0 ? AMBER : (k + q) % 3 === 0 ? CYAN : '#5af0a0', GLOW);
		}
		// Hoses from the racks up to the ceiling.
		for (let q = 0; q < 3; q++) rod(f, x0 + 1.6 + q * 0.4, y + 12.2, s * (26.6 + q * 0.6), 0.16, 5, q === 1 ? '#7a3a2a' : BLACK, 'y', { mat: M.Rubber, ghost: true });
	}
	put(f, x0, y + 12, 0, 1, h - 9, 8, GUN, { mat: M.Metal });
	put(f, x0 + 0.6, y + 9.6, 0, 0.8, 0.9, 10.2, PALE, { mat: M.Metal });
	const over = put(f, x0 + 0.62, y + 11.4, 0, 0.3, 1.5, 7.6, BLACK, { mat: M.Metal, ghost: true });
	sign(over, 'BATTLE DECK', AMBER, Enum.NormalId.Right);
	put(f, x0 - 0.7, y + 9.9, 0, 0.3, 1.2, 8, '#ff7043', GLOW);
	// The ramp down, and what the cabin stands on.
	const { x1 } = CAB, L = x1 - x0, mx = (x0 + x1) / 2;
	put(f, x0 - 10, ROOF_Y + up / 2, 0, 10, up, 20, '#3a3f46', { mat: M.DiamondPlate, wedge: true, turn: CFrame.Angles(0, math.pi / 2, 0), name: 'Stairs' });
	for (const s of [-1, 1]) {
		put(f, x0 - 10, ROOF_Y + up / 2 + 3, s * 5.4, 0.4, 0.4, 23, PALE, { mat: M.Metal, turn: CFrame.Angles(0, math.pi / 2, 0).mul(CFrame.Angles(-math.atan2(up, 20), 0, 0)) });
		put(f, mx, ROOF_Y + up / 2, s * (z - 2.9), L - 10, 0.5, 0.3, AMBER, GLOW);
	}
	put(f, mx, ROOF_Y + up / 2 - 1, 0, L - 4, up - 2, z * 2 - 6, GUN, { mat: M.Metal });
}

function screens(f: Instance): void {
	const { x0, x1, y } = CAB, aft = math.pi / 2;
	const screen = (name: string, x: number, yy: number, zz: number, w: number, hh: number, yaw: number, tilt: number): void => {
		const turn = CFrame.Angles(0, yaw, 0).mul(CFrame.Angles(tilt, 0, 0));
		put(f, x, yy, zz, w, hh, 0.35, '#0a0f14', { name, turn, shadow: false });
		// Behind the glass: a line of light, a thick dark case, and a lip along the foot.
		put(f, x, yy, zz, w + 0.36, hh + 0.36, 0.2, CYAN, { ...GLOW, see: 0.35, turn: turn.mul(new CFrame(0, 0, 0.12)) });
		put(f, x, yy, zz, w + 1, hh + 1, 0.55, BLACK, { mat: M.Metal, turn: turn.mul(new CFrame(0, 0, 0.42)), shadow: false });
		for (const s of [-1, 1]) put(f, x, yy, zz, 0.5, hh + 1.2, 0.5, MID, { mat: M.Metal, ghost: true, turn: turn.mul(new CFrame(s * (w / 2 + 0.6), 0, 0.2)) });
	};
	// The console across the bow, its top raked toward the crew.
	const w = CAB.z * 2 - 6;
	put(f, x1 - 4, y + 0.9, 0, 6, 1.8, w, GUN, { mat: M.Metal });
	put(f, x1 - 7.1, y + 0.7, 0, 0.4, 1.4, w, MID, { mat: M.DiamondPlate, ghost: true });
	put(f, x1 - 7.35, y + 0.3, 0, 0.12, 0.14, w, CYAN, GLOW);
	put(f, x1 - 2.6, y + 2.1, 0, 2.6, 0.6, w, BLACK, { mat: M.Rubber, ghost: true });
	// A screen's Front face (-Z) looks back at the crew: toward -X from the bow.
	screen('Tactical', x1 - 6.6, y + 3, 17, 17, 5.6, aft, 0.95);
	screen('Gauges', x1 - 6.9, y + 2.3, 0, 11, 3.6, aft, 1);
	screen('World', x1 - 6.6, y + 3, -17, 17, 5.6, aft, 0.95);
	screen('Rank', x0 + 0.9, y + 8.6, 16, 18, 8, -aft, 0);
	screen('Aboard', x0 + 0.9, y + 8.6, -16, 18, 8, -aft, 0);
	for (const s of [-1, 1]) buttons(f, new CFrame(x1 - 6.8, y + 2.1, s * 7).mul(CFrame.Angles(0, 0, 0.5)), 3, 5);
	// The two desks under the after screens.
	for (const s of [13, -13]) {
		const c = s > 0 ? AMBER : '#69f0ae';
		put(f, x0 + 2, y + 1.3, s, 2.6, 2.6, 14, GUN, { mat: M.Metal });
		put(f, x0 + 2.5, y + 2.85, s, 3.6, 0.35, 14.6, MID, { mat: M.Metal, turn: CFrame.Angles(0, 0, -0.16) });
		put(f, x0 + 3.4, y + 0.4, s, 0.14, 0.14, 13.4, c, GLOW);
		put(f, x0 + 2.6, y + 3.08, s, 2.2, 0.08, 5, c, { ...GLOW, see: 0.45, turn: CFrame.Angles(0, 0, -0.16) });
		for (const k of [-1, 1]) buttons(f, new CFrame(x0 + 2.6, y + 3.04, s + k * 4.8).mul(CFrame.Angles(0, 0, -0.16)), 7, 4);
	}
}

/** A round table with the Crater floating over it in light. */
function holo(f: Instance): void {
	const { y } = CAB, x = 92, z = 0;
	rod(f, x, y + 0.2, z, 2.7, 0.4, GUN, 'y', { mat: M.DiamondPlate });
	rod(f, x, y + 1.2, z, 1.5, 1.8, BLACK, 'y', { mat: M.Metal });
	rod(f, x, y + 2.3, z, 2.7, 0.6, MID, 'y', { mat: M.Metal });
	rod(f, x, y + 2.35, z, 2.76, 0.12, CYAN, 'y', GLOW);
	rod(f, x, y + 2.64, z, 2.35, 0.1, '#0b2a33', 'y', { mat: M.Glass, ghost: true });
	const h = y + 3.5;
	rod(f, x, h, z, 2.2, 0.05, CYAN, 'y', { ...GLOW, see: 0.78 });
	rod(f, x, h + 0.02, z, 1.2, 0.06, CYAN, 'y', { ...GLOW, see: 0.7 });
	for (let i = 0; i < 26; i++) {
		// The rim's mountains, and a few old towers inside.
		const a = (i / 18) * math.pi * 2, out = i < 18, r = out ? 1.95 : 0.4 + ((i * 7) % 5) * 0.25, tall = out ? 0.3 + ((i * 5) % 4) * 0.12 : 0.18 + ((i * 3) % 4) * 0.09;
		put(f, x + math.cos(a * (out ? 1 : 2.3)) * r, h + tall / 2, z + math.sin(a * (out ? 1 : 2.3)) * r, out ? 0.5 : 0.16, tall, out ? 0.24 : 0.16, out ? CYAN : AMBER, { ...GLOW, see: 0.45, yaw: -a });
	}
	const c = ball(f, x, h + 0.3, z, 0.12, RED, GLOW);
	lamp(c, CYAN, 11, 0.8);
}

/** The helm: a dais, a yoke on a jointed column, and a throttle quadrant. The yoke's folder turns with the rudder. */
function helm(f: Instance): void {
	const { x1, y } = CAB, hx = x1 - 11, cy = y + 3;
	rod(f, 103.4, y + 0.75, 0, 4.7, 1.5, GUN, 'y', { mat: M.Metal });
	rod(f, 103.4, y + 1.48, 0, 4.35, 0.14, '#3a424a', 'y', { mat: M.DiamondPlate });
	rod(f, 103.4, y + 0.5, 0, 4.78, 0.16, CYAN, 'y', GLOW);
	rod(f, 103.4, y + 0.1, 0, 5.1, 0.24, MID, 'y', { mat: M.Metal, shadow: false });
	// The column, from the console to the back of the hub.
	put(f, hx + 1.9, cy - 0.75, 0, 3.4, 0.55, 0.8, MID, { mat: M.Metal, ghost: true, turn: CFrame.Angles(0, 0, -0.42) });
	rod(f, hx + 0.75, cy - 0.15, 0, 0.42, 1, PALE, 'x', { mat: M.Metal, ghost: true });
	const w = new Instance('Folder');
	w.Name = 'Wheel';
	w.Parent = f;
	const turn = (z: number, yy: number, a: number): CFrame => new CFrame(hx, cy + yy, z).mul(CFrame.Angles(a, 0, 0));
	const bit = (z: number, yy: number, a: number, sx: number, sy: number, sz: number, color: string, mat: Enum.Material, dx = 0): void => {
		put(w, 0, 0, 0, sx, sy, sz, color, { mat, ghost: true, turn: turn(z, yy, a).mul(new CFrame(dx, 0, 0)) });
	};
	// The hub with its little display.
	bit(0, 0, 0, 0.7, 1.15, 1.9, GUN, M.Metal);
	bit(0, 0, 0, 0.5, 1.35, 1.3, MID, M.Metal);
	bit(0, 0.08, 0, 0.1, 0.72, 1.35, '#062a33', M.Glass, -0.38);
	bit(0, 0.24, 0, 0.06, 0.1, 1.05, CYAN, M.Neon, -0.42);
	bit(-0.24, 0.02, 0, 0.06, 0.1, 0.55, AMBER, M.Neon, -0.42);
	bit(0.3, 0.02, 0, 0.06, 0.1, 0.3, '#69f0ae', M.Neon, -0.42);
	bit(0, -0.18, 0, 0.06, 0.06, 1.05, '#2a6f7f', M.Neon, -0.42);
	const up = CFrame.Angles(0, 0, math.pi / 2), across = CFrame.Angles(0, math.pi / 2, 0);
	const tube = (z: number, yy: number, a: number, r: number, len: number, color: string, mat: Enum.Material, lie: CFrame): void => {
		put(w, 0, 0, 0, len, r * 2, r * 2, color, { mat, ghost: true, shape: Enum.PartType.Cylinder, turn: turn(z, yy, a).mul(lie) });
	};
	const knob = (z: number, yy: number, r: number, color: string, mat: Enum.Material): void => {
		put(w, 0, 0, 0, r * 2, r * 2, r * 2, color, { mat, ghost: true, shape: Enum.PartType.Ball, turn: turn(z, yy, 0) });
	};
	for (const s of [-1, 1]) {
		// Arms, then padded grips leaning out, with horns turned in at the top.
		tube(s * 1.35, -0.1, s * -0.16, 0.24, 1.3, PALE, M.Metal, across);
		bit(s * 1.35, 0.17, s * -0.16, 0.12, 0.06, 0.9, CYAN, M.Neon, -0.02);
		knob(s * 1.95, 0, 0.4, GUN, M.Metal);
		tube(s * 2.05, 0.5, s * 0.16, 0.3, 1.1, PAD, M.Leather, up);
		tube(s * 1.86, -0.52, s * -0.24, 0.27, 0.9, PAD, M.Leather, up);
		for (const k of [0.2, 0.5, 0.8]) tube(s * (2 + k * 0.16), k, s * 0.16, 0.325, 0.07, BLACK, M.Rubber, up);
		knob(s * 1.75, -0.98, 0.29, GUN, M.Metal);
		knob(s * 2.15, 1.1, 0.36, GUN, M.Metal);
		tube(s * 1.93, 1.24, s * -0.5, 0.28, 0.6, GUN, M.Metal, across);
		knob(s * 1.68, 1.38, 0.29, MID, M.Metal);
		bit(s * 1.72, 1.4, 0, 0.12, 0.2, 0.2, s < 0 ? RED : AMBER, M.Neon, -0.28);
		bit(s * 2.12, 1.14, 0, 0.12, 0.15, 0.15, CYAN, M.Neon, -0.34);
	}
	// Pods either side of the captain: throttle to starboard, switches to port.
	for (const s of [-1, 1]) {
		put(f, 105.6, y + 2.5, s * 3.5, 3.4, 2, 1.7, GUN, { mat: M.Metal, ghost: true });
		put(f, 105.6, y + 3.55, s * 3.5, 3.6, 0.22, 1.9, MID, { mat: M.Metal, ghost: true, turn: CFrame.Angles(0, 0, 0.12) });
		put(f, 105.6, y + 2.6, s * 4.38, 3, 0.1, 0.08, CYAN, GLOW);
	}
	buttons(f, new CFrame(105.6, y + 3.64, -3.5).mul(CFrame.Angles(0, 0, 0.12)), 4, 7);
	for (const s of [-0.34, 0.34]) put(f, 105.6, y + 3.7, 3.5 + s, 2.6, 0.06, 0.1, BLACK, { mat: M.Rubber, ghost: true, turn: CFrame.Angles(0, 0, 0.12) });
	put(f, 106.1, y + 4.2, 3.5, 0.22, 1.2, 0.22, PALE, { mat: M.Metal, ghost: true, turn: CFrame.Angles(0, 0, -0.35) });
	put(f, 106.32, y + 4.82, 3.5, 0.5, 0.42, 1.3, PAD, { mat: M.Leather, ghost: true, name: 'Throttle' });
	put(f, 106.06, y + 4.86, 3.5, 0.06, 0.14, 1, AMBER, GLOW);
	// Its own soft spotlight from the hood.
	const s = put(f, 104.5, y + CAB.h - 1.5, 0, 0.8, 0.4, 2.4, BLACK, { mat: M.Metal, ghost: true });
	const l = new Instance('SpotLight');
	l.Face = Enum.NormalId.Bottom;
	l.Angle = 62;
	l.Range = 24;
	l.Brightness = 2.2;
	l.Color = hex(WARM);
	l.Shadows = true;
	l.Parent = s;
}

function stations(f: Instance): void {
	const { y } = CAB;
	for (const st of STATIONS) {
		if (st.key !== 'helm' && st.key.sub(1, 3) !== 'gun') continue;
		const look = new Vector3(math.cos(st.face), 0, math.sin(st.face));
		// The captain sits on a dais, to see over the console.
		const up = st.key === 'helm' ? 1.5 : 0, at = new Vector3(st.x, y + 1.3 + up, st.z);
		const seat = new Instance('Seat');
		seat.Name = st.key;
		seat.Anchored = true;
		seat.Size = new Vector3(2.6, 0.6, 2.6);
		seat.CFrame = CFrame.lookAt(at, at.add(look));
		seat.Color = hex('#2c3238');
		seat.Material = M.Leather;
		seat.Disabled = true;
		seat.TopSurface = Enum.SurfaceType.Smooth;
		seat.Parent = f;
		chair(f, at, look, st.key === 'helm' ? CYAN : '#ff7043');
		if (st.key === 'helm') continue;
		// A gunner's desk: a raked slab, two screens on arms, and a grip.
		const c = CFrame.lookAt(at, at.add(look));
		const bit = (x: number, yy: number, z: number, sx: number, sy: number, sz: number, color: string, mat: Enum.Material, tilt = 0, yaw = 0, see = 0): BasePart => put(f, 0, 0, 0, sx, sy, sz, color, { mat, ghost: true, see, turn: c.mul(new CFrame(x, yy, z)).mul(CFrame.Angles(0, yaw, 0)).mul(CFrame.Angles(tilt, 0, 0)) });
		put(f, 0, 0, 0, 7.4, 2.4, 2, GUN, { mat: M.Metal, turn: c.mul(new CFrame(0, -0.1, -3.9)) });
		bit(0, 1.25, -3.5, 7.8, 0.3, 2.6, MID, M.Metal, 0.2);
		bit(0, 0.2, -2.86, 6.8, 0.1, 0.08, '#ff7043', M.Neon);
		for (const s of [-1, 1]) {
			bit(s * 1.95, 2.9, -4.5, 3.6, 2.3, 0.3, BLACK, M.Metal, 0.1, s * -0.22);
			bit(s * 1.95, 2.9, -4.3, 3.2, 1.9, 0.08, s < 0 ? '#ff7043' : '#0f4a56', M.Neon, 0.1, s * -0.22, 0.25);
			bit(s * 1.95, 3.2, -4.24, 2.6, 0.12, 0.08, s < 0 ? '#ffd0a0' : CYAN, M.Neon, 0.1, s * -0.22);
			bit(s * 1.95, 2.6, -4.24, 1.8, 0.1, 0.08, s < 0 ? '#ffd0a0' : CYAN, M.Neon, 0.1, s * -0.22);
		}
		bit(0, 1.9, -3.1, 0.36, 1.1, 0.36, PAD, M.Leather, -0.2);
		bit(0, 2.42, -3.02, 0.2, 0.14, 0.2, RED, M.Neon);
		for (const s of [-1, 1]) buttons(f, c.mul(new CFrame(s * 2.6, 1.42, -3.2)).mul(CFrame.Angles(0.2, math.pi / 2, 0)), 5, 3);
	}
}

/** Soft fill light, and dust turning in it. */
function air(f: Instance): void {
	const { x0, x1, z, y, h } = CAB, mx = (x0 + x1) / 2;
	for (const [x, c, b] of [[x0 + 12, WARM, 0.9], [x1 - 14, COOL, 0.8]] as [number, string, number][]) lamp(put(f, x, y + 6.5, x < mx ? 7 : -9, 0.2, 0.2, 0.2, BLACK, { ghost: true, see: 1 }), c, 42, b);
	for (const s of [-1, 1]) lamp(put(f, x1 - 8.4, y + 1, s * 14, 0.2, 0.2, 0.2, BLACK, { ghost: true, see: 1 }), CYAN, 12, 0.7);
	const box = put(f, mx, y + h / 2, 0, x1 - x0 - 6, h - 4, z * 2 - 8, BLACK, { ghost: true, see: 1, name: 'Dust' });
	const p = new Instance('ParticleEmitter');
	p.Texture = 'rbxasset://textures/particles/sparkles_main.dds';
	p.Rate = 7;
	p.Lifetime = new NumberRange(6, 10);
	p.Speed = new NumberRange(0.1, 0.4);
	p.SpreadAngle = new Vector2(180, 180);
	p.Size = new NumberSequence(0.07);
	p.Transparency = new NumberSequence([new NumberSequenceKeypoint(0, 1), new NumberSequenceKeypoint(0.3, 0.55), new NumberSequenceKeypoint(0.7, 0.55), new NumberSequenceKeypoint(1, 1)]);
	p.Color = new ColorSequence(hex('#ffe9c8'));
	p.LightEmission = 0.3;
	p.LightInfluence = 0.6;
	p.Parent = box;
}

export function cabin(f: Instance): void {
	const { y } = CAB;
	floor(f);
	ceiling(f);
	walls(f);
	stern(f);
	screens(f);
	holo(f);
	helm(f);
	stations(f);
	air(f);
	// Where the lift comes up: a lit frame and a kick plate.
	const l = LIFTS[0], out = l.z > 0 ? -1 : 1;
	for (const s of [-1, 1]) put(f, l.x + s * 3.5, y + 4, l.z + out * 5.7, 0.5, 8, 0.5, CYAN, { ...GLOW, see: 0.3 });
	for (const s of [-1, 1]) {
		for (const k of [-1, 0, 1]) {
			put(f, l.x + s * 5.55, y + 4.4, l.z + k * 3.4, 0.2, 7.6, 3.1, shade(hex(MID), k === 0 ? 0.14 : 0.04), { mat: k === 0 ? M.DiamondPlate : M.Metal, ghost: true });
			put(f, l.x + s * 5.68, y + 6.9, l.z + k * 3.4, 0.08, 0.16, 2.2, k === 0 ? AMBER : '#2a6f7f', GLOW);
		}
		put(f, l.x + s * 5.6, y + 0.7, l.z, 0.5, 1.2, 11.2, BLACK, { mat: M.Rubber, ghost: true });
	}
	put(f, l.x, y + 9.2, l.z, 11.6, 0.4, 11.6, MID, { mat: M.Metal, ghost: true });
	put(f, l.x, y + 0.14, l.z + out * 7, 7, 0.1, 2.4, '#c99a2e', { mat: M.DiamondPlate, ghost: true });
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
