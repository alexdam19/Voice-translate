import { Players, ProximityPromptService, UserInputService, Workspace } from '@rbxts/services';
import { WEAPONS } from '../shared/sim/shared/weapons';
import { TITAN_DECK_INFO } from '../shared/sim/game/defs';
import { CAB, DECKS, floorY, isGunStation, LIFTS, S, STATIONS } from '../shared/play/layout';
import { hex, put } from '../shared/play/make';
import { along, hostile, nameOf } from './bodies';
import { tracer } from './fx';
import { guns, mine } from './guns';
import { asked, setKeys, setOnCard, touch } from './hud';
import { act } from './net';
import * as panels from './panels';
import { groundAt, latest, ship } from './pose';
import * as screens from './screens';
import { now } from './state';
import { box, button, C, edge, label, root, U } from './ui';

/** What your hands are on: the wheel, a gun, a console, a lift, or the rivet gun you carry. */

const me = Players.LocalPlayer;
const K = Enum.KeyCode;
type Mode = 'foot' | 'helm' | 'gun';
export let mode: Mode = 'foot';
const human = (): Humanoid | undefined => me.Character?.FindFirstChildOfClass('Humanoid');

/* ---------------- things to walk up to ---------------- */

const spots = new Instance('Folder');
spots.Name = 'Spots';
spots.Parent = Workspace;

function prompt(at: Vector3, what: string, thing: string, go: () => void, reach = 9): ProximityPrompt {
	const p = put(spots, at.X, at.Y, at.Z, 0.5, 0.5, 0.5, '#ffffff', { ghost: true, see: 1 });
	const q = new Instance('ProximityPrompt');
	q.ActionText = what;
	q.ObjectText = thing;
	q.MaxActivationDistance = reach;
	q.RequiresLineOfSight = false;
	q.HoldDuration = 0;
	q.Parent = p;
	q.Triggered.Connect(go);
	return q;
}

const liftF = box(root, UDim2.fromScale(0.5, 0.5), U(320, 360), C.bg, 0.05);
liftF.AnchorPoint = new Vector2(0.5, 0.5);
liftF.Visible = false;
liftF.ZIndex = 20;
edge(liftF, C.cyan);
const liftModal = new Instance('TextButton');
liftModal.Modal = true;
liftModal.Text = '';
liftModal.BackgroundTransparency = 1;
liftModal.Size = U(0, 0);
liftModal.Parent = liftF;
const liftT = label(liftF, '', U(12, 8), U(220, 24), 18, C.amber, true);
button(liftF, 'CLOSE', U(238, 8), U(70, 24), () => {
	liftF.Visible = false;
}, C.red);
let liftBtns: TextButton[] = [];
let liftAt = new Vector3();
function lift(i: number, at: Vector3): void {
	for (const b of liftBtns) b.Destroy();
	liftBtns = [];
	liftT.Text = LIFTS[i].name.upper();
	liftAt = at;
	for (let d = 0; d <= DECKS; d++) {
		const open = now.base ? now.base.open[d] : true;
		const n = d === 0 ? (i === 0 ? "CAPTAIN'S CABIN" : 'BATTLE DECK (ROOF)') : `${TITAN_DECK_INFO[d].level}  ${TITAN_DECK_INFO[d].name.upper()}`;
		const b = button(liftF, open ? n : `${n}  SEALED`, U(12, 40 + d * 39), U(296, 33), () => {
			act('lift', d, i);
			if (open) liftF.Visible = false;
		}, open ? (d === 0 ? C.amber : TITAN_DECK_INFO[d].color) : C.dim);
		liftBtns.push(b);
	}
	liftF.Visible = true;
}

for (const s of STATIONS) {
	const at = new Vector3(s.x, CAB.y + 3, s.z);
	prompt(s.key === 'yard' || s.key === 'crew' ? at.sub(new Vector3(2, 0, 0)) : at, s.action, s.label, () => {
		if (s.key === 'helm' || isGunStation(s.key)) act('sit', s.key);
		else if (s.key === 'map') screens.open();
		else panels.open(s.key as 'yard' | 'crew');
	}, s.key === 'helm' ? 10 : 7);
}
LIFTS.forEach((l, i) => {
	const out = l.z > 0 ? -1 : 1;
	for (let d = 0; d <= DECKS; d++) {
		const y = d === 0 && i === 0 ? CAB.y : floorY(d), at = new Vector3(l.x, y + 3, l.z + out * 6);
		prompt(at, 'Choose a deck', l.name, () => lift(i, at), 9);
	}
});
const gunPrompts = new Map<number, ProximityPrompt>();
/** Turrets can be taken where they stand, up on the battle deck. */
export function syncGuns(): void {
	for (const [id, g] of guns) {
		if (gunPrompts.has(id)) continue;
		gunPrompts.set(id, prompt(g.at.sub(new Vector3(g.u * 0.55, g.u * 0.32 - 3, 0)), 'Man this gun', WEAPONS[g.info.gun!].name, () => act('gun', id), g.u * 0.4 + 8));
	}
	for (const [id, q] of gunPrompts) {
		if (guns.has(id)) continue;
		q.Parent?.Destroy();
		gunPrompts.delete(id);
	}
}

/* ---------------- what the keys open, for thumbs ---------------- */
if (touch) {
	button(root, 'MAP', new UDim2(1, -250, 0, 62), U(74, 38), () => screens.open(), C.amber);
	button(root, 'YARD', new UDim2(1, -169, 0, 62), U(74, 38), () => panels.open('yard'), C.amber);
	button(root, 'CREW', new UDim2(1, -88, 0, 62), U(74, 38), () => panels.open('crew'), C.amber);
}

/* ---------------- the helm ---------------- */

const held = { w: false, s: false, a: false, d: false };
let sentX = 0, sentY = 0;
const pad = box(root, new UDim2(), UDim2.fromScale(1, 1), C.bg, 1);
pad.Visible = false;
/** Buttons for thumbs: hold to steer. */
function hold(text: string, pos: UDim2, on: (v: boolean) => void): void {
	const b = button(pad, text, pos, U(74, 60), () => {}, C.cyan, 18);
	const set = (v: boolean) => (i: InputObject): void => {
		if (i.UserInputType === Enum.UserInputType.Touch || i.UserInputType === Enum.UserInputType.MouseButton1) on(v);
	};
	b.InputBegan.Connect(set(true));
	b.InputEnded.Connect(set(false));
}
const helmPad = pad;
hold('LEFT', new UDim2(0, 30, 1, -300), (v) => (held.a = v));
hold('RIGHT', new UDim2(0, 114, 1, -300), (v) => (held.d = v));
hold('AHEAD', new UDim2(1, -110, 1, -300), (v) => (held.w = v));
hold('BACK', new UDim2(1, -110, 1, -232), (v) => (held.s = v));
button(pad, 'STAND', new UDim2(1, -110, 0, 112), U(74, 36), () => act('stand'), C.red);

const SWITCH: [Enum.KeyCode, string, string][] = [[K.R, 'od', 'OVERDRIVE'], [K.H, 'horn', 'HORN'], [K.F, 'smoke', 'SMOKE'], [K.T, 'sand', 'SAND'], [K.C, 'halon', 'HALON'], [K.V, 'drill', 'DRILL'], [K.G, 'gate', 'GATE'], [K.L, 'lights', 'LIGHTS'], [K.X, 'stop', 'STOP']];
const board = box(root, new UDim2(0.5, -290, 1, -150), U(580, 60), C.bg, 0.35);
board.Visible = false;
edge(board, C.edge, 1);
const flick = (w: string): void => (w === 'stop' ? act('lever', 0) : act('switch', w));
const lamps = new Map<string, TextButton>();
SWITCH.forEach(([k, w, n], i) => lamps.set(w, button(board, touch ? n : `${n}\n[${k.Name}]`, U(6 + i * 64, 8), U(58, 44), () => flick(w), C.cyan, 10)));

/* ---------------- a gun ---------------- */

const sight = box(root, new UDim2(), UDim2.fromScale(1, 1), C.bg, 1);
sight.Visible = false;
for (const [x, y, w, h] of [[-26, -1, 16, 2], [10, -1, 16, 2], [-1, -26, 2, 16], [-1, 10, 2, 16], [-1, -1, 3, 3]]) box(sight, new UDim2(0.5, x, 0.5, y), U(w, h), C.amber);
for (const [ax, ay] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
	const f = box(sight, new UDim2(0.5, ax === 0 ? -250 : 190, 0.5, ay === 0 ? -170 : 110), U(60, 60), C.bg, 1);
	box(f, new UDim2(0, 0, ay, ay === 0 ? 0 : -3), new UDim2(1, 0, 0, 3), C.cyan);
	box(f, new UDim2(ax, ax === 0 ? 0 : -3, 0, 0), new UDim2(0, 3, 1, 0), C.cyan);
}
const gName = label(sight, '', new UDim2(0.5, -200, 1, -196), U(400, 22), 18, C.amber, true);
gName.TextXAlignment = Enum.TextXAlignment.Center;
const gMag = label(sight, '', new UDim2(0.5, -200, 1, -172), U(400, 24), 20, C.text);
gMag.TextXAlignment = Enum.TextXAlignment.Center;
const gBack = box(sight, new UDim2(0.5, -90, 1, -144), U(180, 6), '#05080a');
const gFill = box(gBack, new UDim2(), UDim2.fromScale(1, 1), C.amber);
const gWho = label(sight, '', new UDim2(0.5, -200, 0.5, 34), U(400, 18), 14, C.red);
gWho.TextXAlignment = Enum.TextXAlignment.Center;
const gunPad = box(sight, new UDim2(), UDim2.fromScale(1, 1), C.bg, 1);
gunPad.Visible = touch;
const fireB = button(gunPad, 'FIRE', new UDim2(1, -120, 1, -300), U(92, 92), () => {}, C.red, 20);
button(gunPad, 'RELOAD', new UDim2(1, -220, 1, -260), U(84, 44), () => act('reload'));
button(gunPad, 'NEXT GUN', new UDim2(1, -220, 1, -310), U(84, 44), () => act('next', 1));
button(gunPad, 'LEAVE', new UDim2(1, -110, 0, 112), U(74, 36), () => act('stand'), C.red);

let yaw = 0, pitch = -0.1, zoom = 70, firing = false, aimT = 0;
export const aim = { x: 0, y: 0 };
let look: InputObject | undefined;

function enter(m: Mode): void {
	mode = m;
	const cam = Workspace.CurrentCamera!, h = human();
	helmPad.Visible = touch && m === 'helm';
	board.Visible = m === 'helm';
	sight.Visible = m === 'gun';
	held.w = held.s = held.a = held.d = false;
	if (m !== 'gun') {
		mine.id = 0;
		if (firing) act('trigger', false);
		firing = false;
		cam.FieldOfView = 70;
		if (cam.CameraType === Enum.CameraType.Scriptable) cam.CameraType = Enum.CameraType.Custom;
		if (h) cam.CameraSubject = h;
		UserInputService.MouseBehavior = Enum.MouseBehavior.Default;
		if (h) h.WalkSpeed = 24;
	}
	// At the wheel you look out through your own eyes.
	const wasFirst = me.CameraMode === Enum.CameraMode.LockFirstPerson;
	me.CameraMode = m === 'helm' ? Enum.CameraMode.LockFirstPerson : Enum.CameraMode.Classic;
	// Roblox leaves the camera inside your head after that: push it back out.
	if (wasFirst && m !== 'helm') {
		me.CameraMinZoomDistance = 12;
		task.delay(0.2, () => (me.CameraMinZoomDistance = 0.5));
	}
	setKeys(m === 'helm' ? 'W/S lever  A/D steer  M map  SPACE stand up' : m === 'gun' ? 'CLICK fire  R reload  Q/E change gun  WHEEL zoom  SPACE leave' : 'E use  CLICK rivet gun  M map  B shipyard  P crew  1-4 cards');
}

export function onGun(id?: number): void {
	const g = id !== undefined ? guns.get(id) : undefined;
	if (!g) {
		enter(seated() === 'helm' ? 'helm' : 'foot');
		return;
	}
	mine.id = g.id;
	yaw = g.yaw;
	pitch = -0.12;
	zoom = 70;
	if (mode !== 'gun') enter('gun');
	const h = human();
	if (h) h.WalkSpeed = 0;
}

function seated(): string | undefined {
	return human()?.SeatPart?.Name;
}

/** Where the middle of the screen points: the first enemy on the line, or the ground. */
function target(): { x: number; y: number; at: Vector3; who: string } {
	const cam = Workspace.CurrentCamera!.CFrame, d = cam.LookVector, o = cam.Position;
	const hit = along(o, d, 1500);
	let p: Vector3, who = '';
	if (hit) {
		p = hit.pos;
		who = nameOf(hit.body.kind);
	} else {
		const t = d.Y < -0.01 ? math.min(1500, o.Y / -d.Y) : 1500;
		p = o.add(d.mul(t));
	}
	const [x, y] = groundAt(p.X, p.Z);
	return { x, y, at: p, who };
}

function gunTick(dt: number): void {
	const g = guns.get(mine.id), cam = Workspace.CurrentCamera!;
	if (!g) return onGun();
	const busy = panels.isOpen() || screens.mapOpen();
	UserInputService.MouseBehavior = busy || touch ? Enum.MouseBehavior.Default : Enum.MouseBehavior.LockCenter;
	if (!busy && !touch) {
		const d = UserInputService.GetMouseDelta(), k = 0.0045 * (zoom / 70);
		yaw += d.X * k;
		pitch = math.clamp(pitch - d.Y * k, -1.1, 0.7);
	}
	mine.yaw = yaw;
	mine.pitch = WEAPONS[g.info.gun!]?.arc ? 0.5 + pitch * 0.3 : math.max(pitch, -0.35);
	cam.CameraType = Enum.CameraType.Scriptable;
	cam.FieldOfView += (zoom - cam.FieldOfView) * math.min(1, dt * 12);
	const dir = new Vector3(math.cos(yaw) * math.cos(pitch), math.sin(pitch), math.sin(yaw) * math.cos(pitch));
	const eye = g.at.add(new Vector3(0, g.u * 0.32 + 3, 0)).sub(new Vector3(math.cos(yaw), 0, math.sin(yaw)).mul(g.u * 0.35));
	cam.CFrame = CFrame.lookAt(eye, eye.add(dir));
	const t = target();
	aim.x = t.x;
	aim.y = t.y;
	const lim = now.s?.guns[tostring(me.UserId)]?.range ?? 0;
	const short = lim > 0 && new Vector3(t.at.X - g.at.X, 0, t.at.Z - g.at.Z).Magnitude > (lim + 3) * S;
	gWho.Text = short ? (t.who !== '' ? `${t.who.upper()}: OUT OF RANGE` : 'OUT OF RANGE') : t.who.upper();
	gWho.TextColor3 = hex(short ? C.dim : C.red);
	aimT += dt;
	if (aimT > 0.07) {
		aimT = 0;
		act('aim', t.x, t.y);
	}
	const i = now.s?.guns[tostring(me.UserId)];
	if (i) {
		gName.Text = i.name.upper();
		gMag.Text = i.reload > 0 ? 'RELOADING' : `${i.mag} / ${i.size}   KILLS ${i.kills}`;
		gFill.Size = UDim2.fromScale(i.reload > 0 ? 1 - i.reload / math.max(0.1, i.of) : i.mag / math.max(1, i.size), 1);
		gFill.BackgroundColor3 = hex(i.reload > 0 ? C.red : C.amber);
	}
}

/* ---------------- on foot: the rivet gun ---------------- */

let shooting = false, shotAt = 0;
function rivet(): void {
	const cam = Workspace.CurrentCamera!, r = me.Character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
	if (!r || os.clock() < shotAt || (human()?.Health ?? 0) <= 0) return;
	shotAt = os.clock() + 0.22;
	const m = UserInputService.GetMouseLocation(), ray = cam.ViewportPointToRay(m.X, m.Y);
	const hit = along(ray.Origin, ray.Direction, 90 * S, 1.35);
	const from = r.Position.add(r.CFrame.LookVector.mul(2)).add(new Vector3(0, 1, 0));
	tracer(from, hit ? hit.pos : ray.Origin.add(ray.Direction.mul(220)), '#ffd740');
	if (hit) act('shoot', hit.id);
}

/* ---------------- battle cards ---------------- */

function cast(i: number): void {
	const s = now.s, c = s?.hand[i];
	if (!s || !c) return;
	let x = aim.x, y = aim.y;
	if (mode !== 'gun') {
		// Off a gun it goes for the thick of them.
		let best = 0;
		[x, y] = [s.x + math.cos(s.rot) * 90, s.y + math.sin(s.rot) * 90];
		const all = latest();
		for (const e of all) {
			if (!hostile(e.kind)) continue;
			let n = e.r;
			for (const q of all) if (hostile(q.kind) && math.abs(q.x - e.x) < 25 && math.abs(q.y - e.y) < 25) n += 1;
			if (n <= best) continue;
			best = n;
			[x, y] = [ship.x + e.x, ship.y + e.y];
		}
	}
	act('card', i, x, y);
}
setOnCard(cast);

/* ---------------- keys ---------------- */

const CARD: Enum.KeyCode[] = [K.One, K.Two, K.Three, K.Four], PICK: Enum.KeyCode[] = [K.Six, K.Seven, K.Eight, K.Nine];
UserInputService.InputBegan.Connect((i, taken) => {
	const k = i.KeyCode;
	if (UserInputService.GetFocusedTextBox()) return;
	if (k === K.M) return screens.open();
	if (k === K.B) return panels.open('yard');
	if (k === K.P) return panels.open('crew');
	if (k === K.N) return act('skip');
	const c = CARD.indexOf(k), p = PICK.indexOf(k);
	if (c >= 0) return cast(c);
	if (p >= 0 && p < asked.n) return act('pick', asked.id, p);
	if (mode === 'helm') {
		if (k === K.W || k === K.Up) held.w = true;
		else if (k === K.S || k === K.Down) held.s = true;
		else if (k === K.A || k === K.Left) held.a = true;
		else if (k === K.D || k === K.Right) held.d = true;
		else for (const [q, w] of SWITCH) if (q === k) flick(w);
		return;
	}
	if (mode === 'gun') {
		if (k === K.R || k === K.ButtonX) act('reload');
		else if (k === K.Q || k === K.ButtonL1) act('next', -1);
		else if (k === K.E || k === K.ButtonR1) act('next', 1);
		else if (k === K.Space || k === K.ButtonB) act('stand');
		else if ((i.UserInputType === Enum.UserInputType.MouseButton1 && !taken) || k === K.ButtonR2) pull(true);
		else if (i.UserInputType === Enum.UserInputType.Touch && !taken) look = i;
		return;
	}
	if (!taken && (i.UserInputType === Enum.UserInputType.MouseButton1 || k === K.ButtonR2)) shooting = true;
});
function pull(on: boolean): void {
	if (firing === on) return;
	firing = on;
	act('trigger', on);
}
fireB.InputBegan.Connect((i) => {
	if (i.UserInputType === Enum.UserInputType.Touch) pull(true);
});
fireB.InputEnded.Connect((i) => {
	if (i.UserInputType === Enum.UserInputType.Touch) pull(false);
});
UserInputService.InputChanged.Connect((i) => {
	if (mode !== 'gun') return;
	if (i.UserInputType === Enum.UserInputType.MouseWheel) zoom = math.clamp(zoom - i.Position.Z * 9, 18, 70);
	else if (look && i === look) {
		yaw += i.Delta.X * 0.005;
		pitch = math.clamp(pitch - i.Delta.Y * 0.005, -1.1, 0.7);
	}
});
UserInputService.InputEnded.Connect((i) => {
	const k = i.KeyCode;
	if (k === K.W || k === K.Up) held.w = false;
	if (k === K.S || k === K.Down) held.s = false;
	if (k === K.A || k === K.Left) held.a = false;
	if (k === K.D || k === K.Right) held.d = false;
	if (i === look) look = undefined;
	if (i.UserInputType === Enum.UserInputType.MouseButton1 || k === K.ButtonR2) {
		shooting = false;
		if (mode === 'gun') pull(false);
	}
});

const wheel: { p: BasePart; at: CFrame }[] = [];
let turnW = 0;
export function tick(dt: number): void {
	const s = seated();
	if (mode === 'foot' && s === 'helm') enter('helm');
	else if (mode === 'helm' && s !== 'helm') enter('foot');
	if (mode === 'gun') gunTick(dt);
	else if (mode === 'foot' && shooting && !panels.isOpen() && !screens.mapOpen()) rivet();
	if (liftF.Visible) {
		const r = me.Character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
		if (!r || r.Position.sub(liftAt).Magnitude > 14) liftF.Visible = false;
	}
	ProximityPromptService.Enabled = mode === 'foot' && !liftF.Visible && !panels.isOpen() && !screens.mapOpen();
	const x = mode === 'helm' ? (held.d ? 1 : 0) - (held.a ? 1 : 0) : 0, y = mode === 'helm' ? (held.s ? 1 : 0) - (held.w ? 1 : 0) : 0;
	if (x !== sentX || y !== sentY) {
		sentX = x;
		sentY = y;
		act('drive', x, y);
	}
	const st = now.s;
	if (st && board.Visible) for (const [w, b] of lamps) b.TextColor3 = hex((w === 'od' && st.od > 0) || (w === 'drill' && st.drill) || (w === 'lights' && st.lights) || (w === 'gate' && st.gate !== undefined) ? C.amber : C.cyan);
	// The wheel turns with her, whoever has it.
	if (wheel.size() === 0) {
		const f = Workspace.FindFirstChild('Titan')?.FindFirstChild('Cabin')?.FindFirstChild('Wheel');
		if (f) for (const p of f.GetChildren()) if (p.IsA('BasePart')) wheel.push({ p, at: p.CFrame });
	}
	turnW += ((mode === 'helm' ? x : 0) * 1.6 - turnW) * math.min(1, dt * 4);
	const c = new CFrame(CAB.x1 - 11, CAB.y + 3, 0);
	for (const w of wheel) w.p.CFrame = c.mul(CFrame.Angles(turnW, 0, 0)).mul(c.Inverse()).mul(w.at);
}
enter('foot');
