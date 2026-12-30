import * as THREE from 'three';
import { moving, type Aboard, type Act as Job, type Person } from '../../game/aboard';
import type { CrewMember } from '../../game/crew';
import { TITAN_LIFTS } from '../../game/defs';
import type { Game } from '../../game/game';
import { compIndex } from '../../game/systems/titan';
import { Crowd, ownSpec, type CrowdDraw } from '../cabin3d/crowd';
import { studio } from '../creature3d';
import type { Built } from '../creature3d/kit';
import { loopOf, strideOf, type Gait } from '../creature3d/motion';
import { Actor, Lever, Me, type Self } from './bodies';
import { toolsReady } from './tools';
import { lookOf, PERSON_H, personModel, type Act as Pose, type Kit, type Look } from '../creature3d/people';
import { buildRig } from '../creature3d/rigs';
import { surfaceMaterial } from '../sculpt/material';
import { FITS, fitting, isMade } from './kit';
import { bayAt, CELL, HIGH, LIFT, ownerAt, planDeck, planX, planZ, SPINE, wallBoxes, type Bay, type Box, type DeckPlan } from './layout';
import { fitOut, floorOf, THEMES, type Fitted, type Lamp, type Station, type Put } from './furnish';

/**
 * INSIDE THE SHIP, on foot. One deck at a time as a scene of its own: the ship's structure and fittings as instances
 * of sculpted parts, everyone aboard doing what the simulation says they're doing, lamps that follow you round (the
 * nearest few are real lights), and whatever's wrong with the ship there to see: fires, water, red alert.
 */

/** Someone you can see aboard, and what they are. */
export interface Hand {
  id: number;
  /** One of your named officers. */
  officer?: CrewMember;
  person?: Person;
  x: number;
  y: number;
  z: number;
  rot: number;
  pose: Pose;
  kit: Kit;
  /** Where they're at work, once they're there. */
  at?: Station;
  moving: boolean;
  /** Seconds of talking (or saluting) to you still to go. */
  talk: number;
  salute: number;
  height: number;
  body: string;
  look: number;
  /** Their stride, by the ground they've covered. */
  gait?: Gait;
}

export interface Blaze {
  x: number;
  z: number;
  comp: number;
  /** 0-1 */
  size: number;
}

/** One of a few faces for each trade and set of clothes (near and far alike, so nobody changes as you come up). */
const faceOf = (h: Hand): number => (h.look % 3) + h.kit.length * 5 + (h.body.charCodeAt(2) % 5) * 3;

const KIT_OF: Record<Job, Kit> = { work: 'crew', gun: 'soldier', soldier: 'soldier', engine: 'engineer', console: 'crew', medic: 'medic', cook: 'cook', weld: 'engineer', haul: 'crew', mechanic: 'engineer', build: 'engineer', sleep: 'crew', eat: 'crew', idle: 'crew', drill: 'engineer', hose: 'engineer', pump: 'engineer', fix: 'engineer', carry: 'crew' };
const WEAR: Record<Kit, string[]> = { crew: ['#4a5e74', '#6a5a44', '#4c6450'], soldier: ['#56603f', '#4e5844', '#5e5a40'], officer: ['#28303c', '#3a2830', '#2a3a34'], medic: ['#6a9494', '#7a9a8a', '#6a8aa0'], engineer: ['#3e5070', '#8a5a2c', '#5a5048'], cook: ['#a8a8a8', '#b0a898', '#9aa4a8'], scientist: ['#6a7a8a', '#7a6a8a', '#6a8a84'], robot: ['#a89878', '#8a9298', '#a86a40'] };
/** What someone does when there's no place made for it. */
const LOOSE: Record<Job, Pose> = { work: 'clip', gun: 'guard', soldier: 'guard', engine: 'wrench', console: 'clip', medic: 'clip', cook: 'stand', weld: 'weld', haul: 'lift', mechanic: 'wrench', build: 'weld', sleep: 'stand', eat: 'stand', idle: 'stand', drill: 'drill', hose: 'hose', pump: 'pump', fix: 'weld', carry: 'carry' };
/** The places each job would sooner be. */
const WANT: Record<Job, Pose[]> = {
  work: ['wrench', 'clip', 'console', 'hammer', 'pump', 'tend', 'plot', 'write'], gun: ['guard'], soldier: ['guard'], engine: ['wrench', 'pump', 'console', 'clip', 'tend'], console: ['console', 'plot', 'steer', 'write', 'clip'], medic: ['clip', 'write', 'tend'], cook: ['cook', 'tend', 'clip'], weld: ['hammer', 'wrench', 'pump', 'tend'], haul: ['lift', 'clip'], mechanic: ['wrench', 'hammer', 'weld', 'tend', 'pump'],
  build: [], sleep: ['sleep'], eat: ['eat', 'sit'], idle: ['sit', 'curl', 'jog', 'punch', 'write', 'eat', 'clip', 'tend', 'plot', 'lift', 'hammer', 'stand', 'guard', 'cook', 'console'], drill: ['drill', 'pump'], hose: [], pump: [], fix: [], carry: [],
};
/** The ship's own hands in its own spaces: who, and how many. */
const HANDS: Record<string, [Kit, number]> = { comms: ['crew', 3], charts: ['officer', 1], ready: ['soldier', 2], servers: ['scientist', 1], lounge: ['crew', 3], stores: ['robot', 1], gym: ['soldier', 4], bar: ['crew', 3], garden: ['scientist', 1], games: ['crew', 2], cabins: ['crew', 3], laundry: ['robot', 1], class: ['soldier', 3], armoury: ['soldier', 2], shop: ['engineer', 2], parts: ['robot', 1], vehicles: ['engineer', 2], ammo: ['soldier', 1], tanks: ['engineer', 1], boilers: ['engineer', 2], turbines: ['engineer', 2], pumps: ['robot', 1], switch: ['engineer', 1] };
const POSTS: Record<string, string[]> = { helm: ['bridge'], gunnery: ['bridge'], sensors: ['bridge', 'radar'], engines: ['engine', 'reactor'], damage: ['workshop', 'repair_bay', 'shop'], medical: ['medbay', 'cabins'], galley: ['mess_hall', 'bar', 'lounge'], logistics: ['cargo', 'stores'] };

const OUTSIDE_VS = 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
/** The country going by, as far as a porthole across the room shows it: sky, a hazy ridge, dunes sliding past. */
const OUTSIDE_FS = `
varying vec3 vP; uniform vec3 uSky; uniform vec3 uLow; uniform vec3 uGround; uniform float uGo; uniform float uH;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 d = normalize(vP - cameraPosition); vec3 c; float a = atan(d.z, d.x) * 9.0;
  float ridge = 0.03 + 0.035 * n(vec2(a, 1.0)) + 0.012 * n(vec2(a * 4.0, 2.0));
  if (d.y > ridge) { c = mix(uLow, uSky, pow(clamp(d.y * 2.2, 0.0, 1.0), 0.6)); c += uLow * 0.25 * smoothstep(0.55, 0.9, n(vec2(a * 0.6, d.y * 22.0))); }
  else if (d.y > -0.004) c = mix(uLow, uGround, 0.35);
  else { vec2 g = d.xz * (uH / -d.y) + vec2(0.0, -uGo); float far = clamp(-0.03 / d.y, 0.0, 1.0); c = uGround * (0.62 + 0.5 * n(g * 0.09) + 0.25 * n(g * 0.6)); c = mix(c, uLow, far * 0.8); }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const tagTex = new Map<string, THREE.Texture>();
function sign(text: string, sub: string, col: string): THREE.Texture {
  const key = `${text}|${sub}|${col}`;
  let t = tagTex.get(key);
  if (t) return t;
  const c = document.createElement('canvas'), x = c.getContext('2d')!;
  c.width = 512;
  c.height = 96;
  x.fillStyle = '#14191d';
  x.fillRect(0, 0, 512, 96);
  x.fillStyle = col;
  x.fillRect(0, 0, 10, 96);
  x.fillRect(502, 0, 10, 96);
  x.strokeStyle = '#b08a48';
  x.lineWidth = 5;
  x.strokeRect(3, 3, 506, 90);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  let s = 44;
  do x.font = `600 ${s}px "Arial Narrow", "Roboto Condensed", Arial, sans-serif`;
  while (x.measureText(text).width > 460 && --s > 18);
  x.fillStyle = '#ffe9c0';
  x.shadowColor = '#ffa040';
  x.shadowBlur = 14;
  x.fillText(text, 256, sub ? 38 : 50);
  x.shadowBlur = 0;
  if (sub) {
    x.font = '500 20px "Arial Narrow", Arial, sans-serif';
    x.fillStyle = '#a8b4b8';
    x.fillText(sub, 256, 74);
  }
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  tagTex.set(key, t);
  return t;
}
function dotTex(stops: [number, string][]): THREE.Texture {
  const c = document.createElement('canvas'), x = c.getContext('2d')!;
  c.width = c.height = 64;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [a, b] of stops) g.addColorStop(a, b);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

interface Built3 {
  plan: DeckPlan;
  fit: Fitted;
  root: THREE.Group;
  boxes: Box[];
  version: string;
  /** Everything built of repeated parts, and where every copy goes (only those in sight are drawn). */
  sets: { im: THREE.InstancedMesh; all: THREE.Matrix4[] }[];
  /** Bulkheads: 1 between a cell and the next to starboard, 2 between it and the next aft. */
  walls: Uint8Array;
  /** The pumps' handles. */
  levers: Lever[];
}
interface Puff {
  s: THREE.Sprite;
  t: number;
  max: number;
  v: THREE.Vector3;
  r0: number;
  r1: number;
  a: number;
}

export const EYE = 1.68;
const hash = (n: number): number => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;

export class Walk3D {
  readonly scene = new THREE.Scene();
  readonly cam = new THREE.PerspectiveCamera(72, 1, 0.05, 400);
  deck = 4;
  /** Everyone on this deck. */
  hands: Hand[] = [];
  fires: Blaze[] = [];
  /** Everything standing on this deck. */
  get puts(): Put[] {
    return this.cur?.fit.puts ?? [];
  }
  private r: THREE.WebGLRenderer;
  private decks = new Map<number, Built3>();
  private cur: Built3 | null = null;
  private mat = surfaceMaterial({ scale: 0.8, bump: 0.4, glow: 2.4, dirt: 0.3, dirtColor: '#4a3a2a', world: true });
  private glass: THREE.ShaderMaterial;
  private pane = new THREE.MeshPhysicalMaterial({ color: '#9ab8b8', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.12, depthWrite: false, envMapIntensity: 1.5 });
  private lights: { l: THREE.PointLight; want: Lamp | null; k: number }[] = [];
  private sun = new THREE.SpotLight('#ffe2b8', 0, 16, 1.05, 0.6, 1.4);
  private hemi = new THREE.HemisphereLight('#ffe8cc', '#4a3c34', 0.5);
  private crowd = new Crowd();
  private actors = new Map<string, Actor>();
  private frame = 0;
  /** You, seen from inside your own head; on the roof, over the picture of the world. */
  readonly self = new Me();
  private over: THREE.Scene | null = null;
  /** How far the detail is let go to keep the pace: 0 everything, up to 4 (whoever watches the clock sets it). */
  level = 0;
  /** How long a frame may spend making new models (milliseconds). */
  slice = 2.5;
  private machines: { b: Built; x: number; z: number; rot: number; len: number }[] = [];
  private seats = new Map<string, Station>();
  private spots = new Map<number, { x: number; z: number; rot: number; y: number }>();
  private talks = new Map<number, number>();
  private salutes = new Map<number, number>();
  private smoke: Puff[] = [];
  private flames: THREE.Sprite[] = [];
  private halos: THREE.Sprite[] = [];
  private motes: THREE.Points;
  private water: THREE.Mesh;
  private time = 0;
  private go = 0;
  private alarm = 0;
  private low: boolean;
  /** Guns on the gallery's stands (whoever knows the armoury fills this in). */
  showGuns: ((n: number) => THREE.Object3D[]) | null = null;
  private guns: THREE.Object3D[] = [];
  /** Set while the last frame could see out through real glass. */
  private open = false;

  constructor(r: THREE.WebGLRenderer) {
    this.r = r;
    this.low = navigator.maxTouchPoints > 0;
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = studio(pm);
    pm.dispose();
    this.scene.environmentIntensity = 0.42;
    this.scene.fog = new THREE.FogExp2('#1c1612', 0.012);
    this.scene.add(this.hemi, this.sun, this.sun.target, this.crowd.root);
    for (let i = 0; i < (this.low ? 4 : 7); i++) {
      const l = new THREE.PointLight('#ffffff', 0, 9.5, 1.5);
      this.lights.push({ l, want: null, k: 0 });
      this.scene.add(l);
    }
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(this.low ? 512 : 1024, this.low ? 512 : 1024);
    this.sun.shadow.bias = -0.0012;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.camera.near = 0.2;
    this.sun.shadow.radius = 3;
    this.glass = new THREE.ShaderMaterial({ vertexShader: OUTSIDE_VS, fragmentShader: OUTSIDE_FS, side: THREE.DoubleSide, uniforms: { uSky: { value: new THREE.Color('#c88a5a') }, uLow: { value: new THREE.Color('#ffc890') }, uGround: { value: new THREE.Color('#b88850') }, uGo: { value: 0 }, uH: { value: 12 } } });
    const flame = dotTex([[0, 'rgba(255,240,190,1)'], [0.25, 'rgba(255,170,60,0.85)'], [0.6, 'rgba(255,70,10,0.35)'], [1, 'rgba(160,20,0,0)']]), glow = dotTex([[0, 'rgba(255,255,255,0.9)'], [0.2, 'rgba(255,255,255,0.32)'], [1, 'rgba(255,255,255,0)']]), puff = dotTex([[0, 'rgba(255,255,255,0.5)'], [0.5, 'rgba(255,255,255,0.22)'], [1, 'rgba(255,255,255,0)']]);
    const sprite = (map: THREE.Texture, add: boolean): THREE.Sprite => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
      s.visible = false;
      this.scene.add(s);
      return s;
    };
    for (let i = 0; i < 70; i++) this.flames.push(sprite(flame, true));
    for (let i = 0; i < 26; i++) this.halos.push(sprite(glow, true));
    for (let i = 0; i < 60; i++) this.smoke.push({ s: sprite(puff, false), t: 1, max: 1, v: new THREE.Vector3(), r0: 0.2, r1: 1, a: 0.3 });
    const N = 420, mp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) mp.set([(hash(i) - 0.5) * 14, hash(i + 500) * HIGH, (hash(i + 900) - 0.5) * 14], i * 3);
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    this.motes = new THREE.Points(mg, new THREE.PointsMaterial({ map: glow, color: '#ffd8a0', size: 0.022, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.motes.frustumCulled = false;
    this.scene.add(this.motes);
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(60, 110).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2a4a48', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.78 }));
    this.water.visible = false;
    this.scene.add(this.water);
  }

  get boxes(): Box[] {
    return this.cur?.boxes ?? [];
  }
  get plan(): DeckPlan | null {
    return this.cur?.plan ?? null;
  }
  bay(x: number, z: number): Bay | undefined {
    return this.cur ? bayAt(this.cur.plan, x, z) : undefined;
  }

  /** Sculpts what a deck needs for so long; true when it can be shown. */
  prepare(g: Game, deck: number, ms: number): number {
    const b = this.deckOf(g, deck, false), want = this.wants(b), t = performance.now();
    let left = 0;
    for (const w of want) {
      const [k, c] = w.split('|');
      if (isMade(k, c)) continue;
      if (performance.now() - t < ms) fitting(k, c);
      else left++;
    }
    // Then you, and the tools people use, so neither has to be made while you walk.
    let mine = 0;
    while (performance.now() - t < ms && (mine = this.self.ready(8) ? 1 : 0) && !toolsReady());
    if (!mine || !toolsReady()) left++;
    return 1 - left / (want.length + 1);
  }

  private wants(b: Built3): string[] {
    const th = THEMES[b.plan.deck], s = new Set<string>();
    for (const q of b.fit.puts) s.add(`${q.kind}|${q.col}`);
    for (const k of ['wall', 'wallpipes', 'wallbox', 'window', 'header', 'column']) s.add(`${k}|${th.wall}`);
    s.add(`ceiling|${th.ceiling}`).add('spine|#50565c').add('pipes|#5a646c').add('liftgate|#5a646c').add('floor|#50565c');
    for (const bay of b.plan.bays) s.add(this.floorKey(bay, b.plan.deck));
    return [...s];
  }
  private floorKey(b: Bay, deck: number): string {
    const th = THEMES[deck], k = floorOf(b, th);
    return `${k}|${k === th.floorKind ? th.floor : k === 'planks' ? '#7a5234' : k === 'tiles' ? '#c4bca4' : '#50565c'}`;
  }

  private deckOf(g: Game, deck: number, build: boolean): Built3 {
    const p = g.player, version = p.modules.filter((m) => m.deck === deck).map((m) => `${m.id}${m.key}${m.cx},${m.cy}${m.lvl}${m.built}`).join(';');
    let b = this.decks.get(deck);
    if (!b || b.version !== version) {
      if (b) this.scene.remove(b.root);
      const plan = planDeck(p, deck), fit = fitOut(plan);
      b = { plan, fit, root: new THREE.Group(), boxes: [...wallBoxes(plan), ...fit.boxes], version, sets: [], walls: new Uint8Array(plan.cols * plan.rows), levers: [] };
      for (const e of plan.edges) if (e.kind === 'wall' || e.kind === 'window') {
        const z = e.ax === 'z', c = z ? Math.round(e.x / CELL + plan.cols / 2) - 1 : Math.floor(e.x / CELL + plan.cols / 2), r = z ? Math.floor(e.z / CELL) : Math.round(e.z / CELL) - 1;
        if (c >= 0 && r >= 0 && c < plan.cols && r < plan.rows) b.walls[r * plan.cols + c] |= z ? 1 : 2;
      }
      b.root.visible = false;
      this.scene.add(b.root);
      this.decks.set(deck, b);
      if (this.cur && this.cur.plan.deck === deck) this.cur = null;
    }
    if (build && !b.root.children.length) this.build(b);
    return b;
  }

  /** Goes to a deck. */
  enter(g: Game, deck: number): void {
    const b = this.deckOf(g, deck, true);
    if (this.cur === b) return;
    for (const d of this.decks.values()) d.root.visible = d === b;
    this.cur = b;
    this.deck = deck;
    this.seats.clear();
    this.spots.clear();
    this.hands = [];
    for (const m of this.machines) m.b.root.removeFromParent();
    this.machines = [];
    // Vehicles in the bays.
    const specs: Record<string, [ReturnType<typeof ownSpec>, number]> = {
      veh_buggy: [ownSpec({ rig: 'vehicle', veh: 'buggy', body: '#8a5a2c', dark: '#2c2a24', accent: '#c8a860' }), 3.8], veh_tank: [ownSpec({ rig: 'vehicle', veh: 'tank', body: '#5e6440', dark: '#2c3020', accent: '#8a8468' }), 4.6],
      veh_mech: [ownSpec({ rig: 'mech', body: '#8a6a34', dark: '#33352c', accent: '#b0a070', glow: '#40e0ff' }), 2.9], veh_jet: [ownSpec({ rig: 'rotor', rotor: 'reaver', body: '#5a6a78', dark: '#2a323a', accent: '#8a98a4' }), 4.8], veh_drone: [ownSpec({ rig: 'rotor', rotor: 'drone', body: '#6a7a84', dark: '#2a323a', accent: '#c89040' }), 2],
    };
    const seen = new Set<string>();
    for (const s of b.fit.stations) if (s.at.startsWith('veh_')) {
      // (Its two stations either side of it.)
      const key = `${s.bay}|${s.at}|${Math.round(s.x + Math.cos(s.rot) * 1.7)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const [spec, len] = specs[s.at], m = buildRig(spec, 1);
      m.root.visible = false;
      this.scene.add(m.root);
      this.machines.push({ b: m, x: s.x + Math.cos(s.rot) * 1.7, z: s.z + Math.sin(s.rot) * 1.7, rot: Math.PI / 2, len });
    }
    for (const o of this.guns) o.removeFromParent();
    this.guns = [];
    if (b.fit.plinths.length && this.showGuns) {
      this.guns = this.showGuns(b.fit.plinths.length);
      this.guns.forEach((o, i) => {
        const q = b.fit.plinths[i];
        o.position.set(q.x, q.y, q.z);
        this.scene.add(o);
      });
    }
    const f = this.scene.fog as THREE.FogExp2;
    f.color.set(THEMES[deck].ceiling).multiplyScalar(0.55);
  }

  private build(b: Built3): void {
    const { plan: p, fit } = b, th = THEMES[p.deck], lists = new Map<string, THREE.Matrix4[]>(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
    const put = (kind: string, col: string, x: number, y: number, z: number, rot: number): void => {
      const key = `${kind}|${col}`;
      let l = lists.get(key);
      if (!l) lists.set(key, (l = []));
      l.push(M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(UP, -rot), ONE).clone());
    };
    const by = new Map(p.bays.map((q) => [q.id, q]));
    for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) {
      const o = p.owner[r * p.cols + c];
      if (!o) continue;
      const x = planX(p.cols, c + 0.5), z = planZ(r + 0.5);
      if (o === SPINE) {
        put('spine', '#50565c', x, 0, z, x < 0 ? 0 : Math.PI);
        put('ceiling', th.ceiling, x, 0, z, 0);
        put('pipes', '#5a646c', x + (x < 0 ? -0.35 : 0.35), 0, z, x < 0 ? Math.PI : 0);
        continue;
      }
      put('ceiling', th.ceiling, x, 0, z, 0);
      if (o === LIFT) put('floor', '#50565c', x, 0.01, z, 0);
      else {
        const [k, col] = this.floorKey(by.get(o)!, p.deck).split('|');
        put(k, col, x, 0, z, k === 'planks' ? 0 : ((r + c) % 2) * Math.PI);
      }
    }
    const glassAt: THREE.Matrix4[] = [], posts = new Set<string>();
    p.edges.forEach((e, i) => {
      const rot = e.ax === 'z' ? 0 : Math.PI / 2;
      if (e.kind === 'window') {
        put('window', th.wall, e.x, 0, e.z, rot);
        glassAt.push(new THREE.Matrix4().compose(new THREE.Vector3(e.x, 1.8, e.z), new THREE.Quaternion().setFromAxisAngle(UP, -rot + Math.PI / 2), new THREE.Vector3(CELL - 0.7, 1.5, 1)));
      } else if (e.kind === 'open') put('header', th.wall, e.x, 0, e.z, rot);
      else if (e.kind === 'lift') put('liftgate', '#5a646c', e.x, 0, e.z, rot);
      else {
        const h = hash(i + p.deck * 31);
        put(h < (p.deck >= 6 ? 0.5 : 0.22) ? 'wallpipes' : h < 0.72 && h > 0.5 ? 'wallbox' : 'wall', th.wall, e.x, 0, e.z, rot);
      }
      // Where bulkheads meet a room's open front, a column.
      if (e.kind === 'open' || e.kind === 'lift') for (const s of [-1, 1]) {
        const z = e.z + (s * CELL) / 2, k = `${e.x.toFixed(1)}|${z.toFixed(1)}`;
        const other = p.edges.some((q) => q.ax === 'z' && q.kind === e.kind && Math.abs(q.x - e.x) < 0.1 && Math.abs(q.z - (e.z + s * CELL)) < 0.1 && ((q.a === e.a && q.b === e.b)));
        if (!other && !posts.has(k)) {
          posts.add(k);
          put('column', th.wall, e.x, 0, z, 0);
        }
      }
    });
    for (const q of fit.puts) put(q.kind, q.col, q.x, q.y, q.z, q.rot);
    for (const [key, ms] of lists) {
      const [k, col] = key.split('|'), im = new THREE.InstancedMesh(fitting(k, col), this.mat, ms.length);
      ms.forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = !!FITS[k] || k === 'column';
      im.receiveShadow = true;
      im.frustumCulled = false;
      b.sets.push({ im, all: ms });
      b.root.add(im);
    }
    for (const q of fit.puts) if (q.kind === 'pump') {
      const c = Math.cos(q.rot), s = Math.sin(q.rot), l = new Lever(q.x + c * 0.5 + s * 0.3, q.y + 0.75, q.z + s * 0.5 - c * 0.3, q.rot);
      b.levers.push(l);
      b.root.add(l.mesh);
    }
    // Glass: the country going by, and a pane with the room in it.
    if (glassAt.length) {
      const pg = new THREE.PlaneGeometry(1, 1);
      for (const m of [this.glass, this.pane]) {
        const im = new THREE.InstancedMesh(pg, m, glassAt.length);
        // (The shader works from the plain matrices, so those out of doors are meshes of their own.)
        if (m === this.glass) {
          const parts = glassAt.map((q) => pg.clone().applyMatrix4(q)), geo = new THREE.BufferGeometry(), pos = new Float32Array(parts.length * 12), idx: number[] = [];
          parts.forEach((q, i) => {
            pos.set(q.attributes.position.array as Float32Array, i * 12);
            idx.push(...[0, 2, 1, 2, 3, 1].map((v) => v + i * 4));
          });
          geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
          geo.setIndex(idx);
          const w = new THREE.Mesh(geo, this.glass);
          w.name = 'outside';
          b.root.add(w);
          continue;
        }
        glassAt.forEach((q, i) => im.setMatrixAt(i, q));
        im.computeBoundingSphere();
        b.root.add(im);
      }
    }
    // The evening sun in at the glass: a shaft of lit dust, and its patch on the floor.
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ws = p.edges.filter((e) => {
        if (e.kind !== 'window') return false;
        const x = e.x + nx * CELL * 0.5, z = e.z + nz * CELL * 0.5;
        return (e.ax === 'z') === (nx !== 0) && !ownerAt(p, x, z);
      });
      if (!ws.length) continue;
      const pos: number[] = [], uv: number[] = [], run = 3.4, half = (CELL - 0.75) / 2;
      const quad = (a: number[], b: number[], c: number[], d: number[], v0: number, v1: number): void => {
        for (const [q, u, v] of [[a, 0, v0], [b, 1, v0], [c, 1, v1], [a, 0, v0], [c, 1, v1], [d, 0, v1]] as [number[], number, number][]) {
          pos.push(...q);
          uv.push(u, v);
        }
      };
      for (const e of ws) {
        const at = (s: number, inn: number, y: number): number[] => [e.x - nx * inn + (nx ? 0 : s), y, e.z - nz * inn + (nx ? s : 0)];
        for (const h of [2.5, 1.8, 1.15]) {
          const r = (run * (h - 0.02)) / 2.5;
          quad(at(-half, 0.05, h), at(half, 0.05, h), at(half, r, 0.02), at(-half, r, 0.02), 1, 0.12);
        }
        quad(at(-half, run * 0.42, 0.025), at(half, run * 0.42, 0.025), at(half, run, 0.025), at(-half, run, 0.025), 1.02, 1.98);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: new THREE.Color('#ffae58') }, uK: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 vUv; uniform vec3 uCol; uniform float uK;
void main() { float s = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x), v = vUv.y > 1.0 ? vUv.y - 1.0 : -1.0;
  float a = v < 0.0 ? 0.085 * vUv.y * smoothstep(0.0, 0.3, vUv.y) : 0.5 * smoothstep(0.0, 0.1, v) * smoothstep(1.0, 0.9, v) * (0.8 + 0.2 * step(0.04, abs(vUv.x - 0.5)));
  gl_FragColor = vec4(uCol * a * s * uK, 1.0); }` }));
      m.name = 'sun';
      m.userData.n = [nx, nz];
      m.renderOrder = 3;
      b.root.add(m);
    }
    // Soft shade under everything standing on the floor.
    const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dotTex([[0, 'rgba(0,0,0,0.75)'], [0.55, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), Math.max(1, fit.boxes.length));
    fit.boxes.forEach((q, i) => shade.setMatrixAt(i, M.compose(new THREE.Vector3((q.x0 + q.x1) / 2, 0.012, (q.z0 + q.z1) / 2), Q.identity(), new THREE.Vector3((q.x1 - q.x0) * 1.35 + 0.3, 1, (q.z1 - q.z0) * 1.35 + 0.3))));
    shade.computeBoundingSphere();
    b.root.add(shade);
    // Names over the rooms.
    for (const q of p.bays) {
      const front = planX(p.cols, q.side < 0 ? q.c1 + 1 : q.c0);
      let z = planZ((q.r0 + q.r1 + 1) / 2);
      if (!p.edges.some((e) => e.kind === 'open' && Math.abs(e.x - front) < 0.1 && Math.abs(e.z - z) < CELL * 0.6)) z = p.edges.find((e) => e.kind === 'open' && Math.abs(e.x - front) < 0.1 && (e.a === q.id || e.b === q.id))?.z ?? z;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 0.36), new THREE.MeshBasicMaterial({ map: sign(q.name.toUpperCase(), q.mod ? `YOUR ROOM · LEVEL ${q.mod.lvl}` : '', q.mod ? '#ffb040' : '#4a90a0'), color: '#e0e0e0' }));
      m.position.set(front - q.side * 0.17, HIGH - 0.24, z);
      m.rotation.y = q.side > 0 ? -Math.PI / 2 : Math.PI / 2;
      b.root.add(m);
    }
    for (const l of TITAN_LIFTS) {
      const s = l.cx < 9 ? -1 : 1, m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.28), new THREE.MeshBasicMaterial({ map: sign(l.name.toUpperCase(), '', '#50ff80') }));
      m.position.set(s * (CELL - 0.16), HIGH - 0.7, planZ(l.cy + 1));
      m.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      b.root.add(m);
    }
  }

  /** Which cells can be seen from where you stand: rays out through the openings until they meet a bulkhead. */
  private seen = new Uint8Array(0);
  private seenAt = { x: 1e9, z: 1e9, yaw: 9, b: null as Built3 | null };
  private sight(b: Built3, me: { x: number; z: number; yaw: number }): void {
    const { cols, rows, owner } = b.plan, at = this.seenAt;
    if (at.b === b && Math.hypot(at.x - me.x, at.z - me.z) < 0.2 && Math.abs(Math.atan2(Math.sin(at.yaw - me.yaw), Math.cos(at.yaw - me.yaw))) < 0.12) return;
    const fresh = at.b !== b || Math.hypot(at.x - me.x, at.z - me.z) >= 0.2;
    Object.assign(at, { yaw: me.yaw, b });
    if (fresh) {
      Object.assign(at, { x: me.x, z: me.z });
      if (this.seen.length !== cols * rows) this.seen = new Uint8Array(cols * rows);
      const raw = new Uint8Array(cols * rows), X = me.x / CELL + cols / 2, Z = me.z / CELL;
      for (let i = 0; i < 540; i++) {
        const a = (i / 540) * Math.PI * 2, dx = Math.cos(a) || 1e-6, dz = Math.sin(a) || 1e-6, sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
        let c = Math.floor(X), r = Math.floor(Z), tx = ((dx > 0 ? c + 1 : c) - X) / dx, tz = ((dz > 0 ? r + 1 : r) - Z) / dz;
        while (c >= 0 && r >= 0 && c < cols && r < rows && owner[r * cols + c]) {
          raw[r * cols + c] = 1;
          if (tx < tz) {
            const e = r * cols + (sx > 0 ? c : c - 1);
            if ((sx < 0 && c === 0) || b.walls[e] & 1) break;
            c += sx;
            tx += sx / dx;
          } else {
            const e = (sz > 0 ? r : r - 1) * cols + c;
            if ((sz < 0 && r === 0) || b.walls[e] & 2) break;
            r += sz;
            tz += sz / dz;
          }
        }
      }
      // (And a cell all round, for what stands across the line.)
      this.seen.fill(0);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (raw[r * cols + c]) for (let q = Math.max(0, r - 1); q <= Math.min(rows - 1, r + 1); q++) for (let p = Math.max(0, c - 1); p <= Math.min(cols - 1, c + 1); p++) this.seen[q * cols + p] = 1;
    }
    const fx = Math.cos(me.yaw), fz = Math.sin(me.yaw), half = Math.atan(Math.tan((this.cam.fov * Math.PI) / 360) * this.cam.aspect) + 0.16, cone = Math.cos(Math.min(3.1, half));
    for (const { im, all } of b.sets) {
      let n = 0;
      for (const m of all) {
        const x = m.elements[12], z = m.elements[14];
        if (!this.inSight(x, z)) continue;
        // Behind you, unless it's close enough to matter: its near side may not be.
        const dx = x - me.x + fx * 2.8, dz = z - me.z + fz * 2.8, d = Math.hypot(dx, dz);
        if (d > 5 && (dx * fx + dz * fz) / d < cone) continue;
        im.setMatrixAt(n++, m);
      }
      im.count = n;
      im.visible = n > 0;
      im.instanceMatrix.needsUpdate = true;
    }
  }
  private inSight(x: number, z: number): boolean {
    const p = this.cur!.plan, c = Math.max(0, Math.min(p.cols - 1, Math.floor(x / CELL + p.cols / 2))), r = Math.max(0, Math.min(p.rows - 1, Math.floor(z / CELL)));
    return !!this.seen[r * p.cols + c];
  }

  /** Someone turns to you and says something for a while (or gives you a salute). */
  greet(h: Hand, secs: number, salute = false): void {
    (salute ? this.salutes : this.talks).set(h.id, secs);
  }

  /** Works out where everyone is this frame. */
  private people(g: Game, ab: Aboard, dt: number, px: number, pz: number): void {
    const b = this.cur!, p = b.plan, st = b.fit.stations, taken = new Set<Station>(), out: Hand[] = [];
    const cols = p.cols;
    const place = (key: string, bay: number, job: Job, x: number, z: number): Station | undefined => {
      const had = this.seats.get(key);
      if (had && had.bay === bay && !taken.has(had) && b.fit.stations.includes(had)) {
        taken.add(had);
        return had;
      }
      let best: Station | undefined, bs = Infinity, who = 0;
      for (let i = 0; i < key.length; i++) who = (who * 31 + key.charCodeAt(i)) % 9973;
      for (const s of st) {
        if (s.bay !== bay || taken.has(s)) continue;
        const k = WANT[job].indexOf(s.pose);
        if (k < 0) continue;
        // Off watch, everyone has something they'd sooner do; at work, mostly the job in hand.
        const mine = hash(who * 7 + k * 13.7);
        const d = (job === 'idle' ? mine * 24 : k * 1.5 + mine * 7) + Math.hypot(s.x - x, s.z - z) * 0.4;
        if (d < bs) {
          bs = d;
          best = s;
        }
      }
      if (best) {
        taken.add(best);
        this.seats.set(key, best);
      } else this.seats.delete(key);
      return best;
    };
    /** Eases someone toward where they should be; walking there when it's any way off. */
    const go = (id: number, x: number, z: number, y: number, rot: number, direct: boolean): { x: number; z: number; y: number; rot: number; far: boolean } => {
      let s = this.spots.get(id);
      if (!s || direct) {
        const turn = s ? s.rot + Math.atan2(Math.sin(rot - s.rot), Math.cos(rot - s.rot)) * Math.min(1, dt * 9) : rot;
        s = { x, z, y, rot: turn };
        this.spots.set(id, s);
        return { ...s, far: false };
      }
      const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz), far = d > 0.12;
      if (far) {
        const k = Math.min(1, (1.5 * dt) / d);
        s.x += dx * k;
        s.z += dz * k;
        s.y = 0;
      } else {
        s.x = x;
        s.z = z;
        s.y = y;
      }
      const want = far ? Math.atan2(dz, dx) : rot;
      s.rot += Math.atan2(Math.sin(want - s.rot), Math.cos(want - s.rot)) * Math.min(1, dt * 7);
      return { ...s, far };
    };
    const hand = (id: number, kit: Kit, look: number, q: { x: number; z: number; y: number; rot: number; far: boolean }, pose: Pose, at: Station | undefined, extra: Partial<Hand>): void => {
      const talk = this.talks.get(id) ?? 0, salute = this.salutes.get(id) ?? 0, w = WEAR[kit];
      out.push({ id, x: q.x, z: q.z, y: q.far ? 0 : q.y, rot: q.rot, pose: q.far ? 'walk' : pose, kit, at: q.far ? undefined : at, moving: q.far, talk, salute, look, body: w[look % w.length], height: kit === 'robot' ? 1.7 : 1.7 + ((look * 7) % 5) * 0.035, ...extra });
    };
    const spare: Person[] = [];
    for (const pr of ab.people) {
      if (pr.deck !== this.deck || pr.ride > 0) {
        this.spots.delete(pr.id);
        continue;
      }
      const x = planX(cols, pr.x), z = planZ(pr.y), kit = KIT_OF[pr.act], look = pr.id % 3;
      if (moving(pr)) {
        const w = pr.path[0], rot = w ? Math.atan2(planZ(w.y) - z, planX(cols, w.x) - x) : 0;
        // People keep to one side of the corridor, and out of each other's pockets.
        const lane = Math.abs(x) < 0.4 && Math.abs(Math.cos(rot)) < 0.5 ? (Math.sin(rot) > 0 ? -0.75 : 0.75) + (hash(pr.id) - 0.5) * 0.5 : 0, s = this.spots.get(pr.id), ease = s ? s.x + (x + lane - s.x) * Math.min(1, dt * 5) : x + lane;
        hand(pr.id, kit, look, go(pr.id, ease, z, 0, rot, true), pr.carry ? 'carry' : 'walk', undefined, { person: pr, moving: true });
        continue;
      }
      const bay = ownerAt(p, x, z), seat = place(`p${pr.id}`, bay, pr.act, x, z);
      if (!seat && (pr.act === 'idle' || pr.act === 'eat' || pr.act === 'sleep')) {
        spare.push(pr);
        continue;
      }
      const q = seat ? go(pr.id, seat.x, seat.z, seat.y, seat.rot, false) : go(pr.id, x, z, 0, hash(pr.id) * 6.28, false);
      hand(pr.id, kit, look, q, seat ? seat.pose : LOOSE[pr.act], seat, { person: pr });
    }
    // Off watch with nowhere to sit: into the ship's own rooms, and in twos and threes along the Spine.
    const own = p.bays.filter((q) => !q.mod);
    spare.forEach((pr, i) => {
      let seat: Station | undefined;
      for (let k = 0; k < own.length && !seat; k++) {
        const q = own[(pr.id + k) % own.length];
        if (['lounge', 'bar', 'gym', 'games', 'garden', 'cabins', 'ready', 'class', 'charts'].includes(q.key)) seat = place(`p${pr.id}`, q.id, pr.act, 0, planZ(q.r0));
      }
      const row = 3 + ((Math.floor(i / 2) * 7) % 32), s = i % 2 ? 1 : -1, side = Math.floor(i / 2) % 2 ? 1 : -1;
      const q = seat ? go(pr.id, seat.x, seat.z, seat.y, seat.rot, false) : go(pr.id, side * 1.9, planZ(row) + s * 0.5, 0, (-s * Math.PI) / 2, false);
      hand(pr.id, 'crew', pr.id % 3, q, seat ? seat.pose : i % 2 ? 'talk' : 'stand', seat, { person: pr });
    });
    // The ship's own hands.
    for (const q of own) {
      const [kit, n] = HANDS[q.key] ?? ['robot', 1];
      for (let i = 0; i < n; i++) {
        const id = 100000 + this.deck * 1000 - q.id * 10 + i, robot = kit !== 'robot' && i === n - 1 && n > 2;
        const seat = place(`h${id}`, q.id, 'idle', planX(cols, q.side < 0 ? q.c1 : q.c0), planZ(q.r0 + 1)) ?? place(`h${id}`, q.id, 'work', 0, planZ(q.r0));
        if (!seat) continue;
        hand(id, robot && !['gym', 'lounge', 'bar', 'cabins'].includes(q.key) ? 'robot' : kit, (id >> 1) % 3, go(id, seat.x, seat.z, seat.y, seat.rot, false), seat.pose, seat, {});
      }
    }
    // Your officers: on station, or off it.
    g.crew.forEach((c, i) => {
      if (c.loc !== 'main') return;
      const id = 200000 + c.id, keys = c.station ? POSTS[c.station] : ['quarters', 'cabins', 'lounge'];
      const bay = keys.map((k) => p.bays.find((q) => q.key === k)).find(Boolean);
      if (!bay || (c.station && this.homeDeck(g, keys) !== this.deck) || (!c.station && this.deck !== 3)) {
        this.spots.delete(id);
        return;
      }
      let seat: Station | undefined;
      if (c.station === 'helm') seat = st.find((s) => s.bay === bay.id && s.at === 'helm' && !taken.has(s));
      if (seat) taken.add(seat);
      else seat = place(`o${c.id}`, bay.id, c.station ? (c.station === 'galley' ? 'cook' : c.station === 'medical' ? 'medic' : c.station === 'engines' ? 'engine' : 'console') : c.fatigue > 0.4 ? 'sleep' : 'idle', 0, planZ(bay.r0 + 1)) ?? place(`o${c.id}`, bay.id, 'work', 0, planZ(bay.r0));
      const x = seat?.x ?? planX(cols, (bay.c0 + bay.c1 + 1) / 2), z = seat?.z ?? planZ((bay.r0 + bay.r1 + 1) / 2) + (i % 3) - 1;
      hand(id, 'officer', 10 + c.id, go(id, x, z, seat?.y ?? 0, seat?.rot ?? 0, false), seat?.pose ?? 'guard', seat, { officer: c, height: 1.78 });
    });
    for (const m of [this.talks, this.salutes]) for (const [k, v] of m) if (v - dt <= 0) m.delete(k); else m.set(k, v - dt);
    // Someone you walk into steps aside.
    for (const h of out) if (h.moving || h.pose === 'talk' || h.pose === 'stand') {
      const dx = h.x - px, dz = h.z - pz, d = Math.hypot(dx, dz);
      if (d < 0.6 && d > 0.01) {
        h.x = px + (dx / d) * 0.6;
        h.z = pz + (dz / d) * 0.6;
      }
    }
    // Strides, by the ground covered.
    for (const h of out) {
      let q = this.gaits.get(h.id);
      if (!q) this.gaits.set(h.id, (q = { x: h.x, z: h.z, phase: hash(h.id), speed: 0, run: 0 }));
      const d = Math.hypot(h.x - q.x, h.z - q.z), step = d < 1 ? d : 0;
      if (dt > 0) q.speed += (Math.min(5, step / dt) - q.speed) * Math.min(1, dt * 7);
      q.run = Math.min(1, Math.max(0, (q.speed - 2.1) / 0.9));
      q.phase += step / strideOf(q.speed, q.run);
      q.x = h.x;
      q.z = h.z;
      h.gait = q;
    }
    if (this.gaits.size > 600) this.gaits.clear();
    this.hands = out;
  }
  private gaits = new Map<number, Gait & { x: number; z: number }>();
  private homes = new Map<string, { v: number; deck: number }>();
  private homeDeck(g: Game, keys: string[]): number {
    const k = keys.join(), had = this.homes.get(k);
    if (had && had.v === g.player.version) return had.deck;
    let deck = 0;
    for (const key of keys) {
      deck ||= g.player.modules.find((m) => m.key === key && m.built)?.deck ?? 0;
      if (!deck) for (let d = 1; d <= 7 && !deck; d++) if (g.player.deckOpen(d) && planDeck(g.player, d).bays.some((b) => b.key === key)) deck = d;
    }
    this.homes.set(k, { v: g.player.version, deck });
    return deck;
  }

  /** The nearest are full models moving of their own accord; the rest a crowd. */
  private draw(px: number, pz: number, py: number, fx: number, fz: number, dt: number): void {
    const all = (globalThis as unknown as { __bakes?: number }).__bakes, frame = ++this.frame;
    // Making a new face takes a while: a little each frame, so the walking never stops for it.
    this.crowd.slice = all ? 1e9 : this.slice;
    this.crowd.begin();
    const near = this.hands.map((h) => ({ h, d: Math.hypot(h.x - px, h.z - pz) + ((h.x - px) * fx + (h.z - pz) * fz < -0.5 ? 6 : 0) })).sort((a, b) => a.d - b.d);
    let used = 0;
    const cap = this.low || this.level > 1 ? 6 : this.level ? 9 : 12, fine = this.low || this.level > 2 ? 0 : 3.6, far = this.level > 1 ? 9 : 13;
    const grown = (b: Built): boolean => this.crowd.grown(b);
    for (const { h, d } of near) {
      if (d > 46 || !this.inSight(h.x, h.z)) continue;
      if (used < cap && d < far) {
        const look: Look = h.officer ? { ...lookOf(h.look, 'officer', h.body, '#d0a848'), kit: 'officer' } : lookOf(faceOf(h), h.kit, h.body, '#c8a040'), arms = h.kit === 'soldier' && !h.officer ? 'rifle' : 'none';
        const far1 = personModel(look, 1, arms), fin = d < fine && far1.sculpt.ready ? personModel(look, 2, arms) : null, use = fin && grown(fin) ? fin : far1;
        if (grown(use)) {
          const key = `${h.id}|${h.kit}${h.look}${h.body}|${use === fin ? 2 : 1}`;
          let a = this.actors.get(key);
          if (!a) {
            this.actors.set(key, (a = new Actor(use, key)));
            this.scene.add(a.root);
          }
          a.seen = frame;
          used++;
          a.root.visible = true;
          a.mesh.castShadow = d < 7;
          this.act(a, h, px, pz, py, dt);
          continue;
        }
      }
      if (h.pose === 'sleep') continue;
      this.crowd.add(this.crowdling(h), 0, 0, d < (this.level > 2 ? 9 : 16));
    }
    // Don't hoard bodies nobody's wearing.
    for (const [k, a] of this.actors) if (a.seen !== frame) {
      a.root.visible = false;
      if (this.actors.size > cap + 14 || frame - a.seen > 900) {
        a.root.removeFromParent();
        a.mesh.skeleton.dispose();
        this.actors.delete(k);
      }
    }
    this.crowd.end();
  }

  private crowdling(h: Hand): CrowdDraw {
    return { kind: '', person: { kit: h.kit, body: h.body, look: faceOf(h), act: h.pose }, x: h.x, y: h.z, z: h.y, rot: h.rot, len: h.height, phase: h.gait && (h.pose === 'walk' || h.pose === 'carry') ? h.gait.phase : this.time / loopOf(h.pose) + hash(h.id) };
  }

  /** Behind the loading screen: everyone on this deck made ready, and everything on it sent to the graphics card, so nothing has to be while you walk. */
  warm(g: Game, ab: Aboard, me: { x: number; z: number }, ms: number): number {
    this.enter(g, this.deck);
    this.people(g, ab, 0, me.x, me.z);
    const t = performance.now(), left = (): number => ms - (performance.now() - t);
    let done = 0;
    for (const h of this.hands) {
      if (left() <= 0) break;
      const ok = h.pose === 'sleep' ? personModel(lookOf(faceOf(h), h.kit, h.body, '#c8a040'), 1, h.kit === 'soldier' ? 'rifle' : 'none').grow(left()) : this.crowd.warm(this.crowdling(h), left());
      if (!ok) break;
      if (h.officer && !personModel({ ...lookOf(h.look, 'officer', h.body, '#d0a848'), kit: 'officer' }, 1).grow(left())) break;
      done++;
    }
    if (done < this.hands.length) return done / (this.hands.length + 1);
    // Programs and textures: made now, for everything the deck has (seen or not).
    this.crowd.begin();
    for (const h of this.hands) this.crowd.add(this.crowdling(h), 0, 0, true);
    this.crowd.end();
    this.r.compile(this.scene, this.cam);
    return 1;
  }

  private act(a: Actor, h: Hand, px: number, pz: number, py: number, dt: number): void {
    const s = h.height / PERSON_H, dx = px - h.x, dz = pz - h.z, d = Math.hypot(dx, dz), sleep = h.pose === 'sleep';
    // They look up as you come by.
    let turn = 0, up = 0;
    if (d < 3.2 && !sleep) {
      const q = Math.atan2(dz, dx) - h.rot;
      turn = -Math.atan2(Math.sin(q), Math.cos(q));
      if (Math.abs(turn) > 1.9 && !h.talk) turn = 0;
      else up = Math.atan2(py - (h.y + h.height - 0.1), d);
    }
    let rot = h.rot;
    const talking = h.talk > 0 && !sleep, standing = !['sit', 'write', 'eat', 'gun', 'lift', 'weld', 'jog'].includes(h.pose), to = (talking || h.salute > 0) && standing;
    if (to) {
      rot = Math.atan2(dz, dx);
      turn = 0;
    }
    // (Heads and bodies come round; they don't snap.)
    const e = Math.min(1, dt * 7);
    a.look += (Math.max(-1.1, Math.min(1.1, turn)) - a.look) * e;
    a.up += (up - a.up) * e;
    a.rot = a.fresh ? rot : a.rot + Math.atan2(Math.sin(rot - a.rot), Math.cos(rot - a.rot)) * Math.min(1, dt * 9);
    a.fresh = false;
    a.pose(to ? (h.salute > 0 ? 'salute' : 'talk') : h.pose, this.time, h.id % 97, a.look, a.up, { gait: h.pose === 'walk' || h.pose === 'carry' ? h.gait : undefined, h: h.at?.h }, dt);
    const o = a.root;
    o.scale.setScalar(s);
    if (sleep) {
      // On their back, head to the pillow.
      o.rotation.set(0, -h.rot, Math.PI / 2, 'YXZ');
      o.position.set(h.x, h.y + 0.13, h.z);
    } else {
      o.rotation.set(0, -a.rot, 0, 'YXZ');
      o.position.set(h.x, h.y, h.z);
    }
  }

  private puff(x: number, y: number, z: number, col: string, r0: number, r1: number, max: number, a: number, up: number, v?: [number, number, number]): void {
    const p = this.smoke.find((q) => q.t >= q.max);
    if (!p) return;
    p.t = 0;
    p.max = max;
    p.r0 = r0;
    p.r1 = r1;
    p.a = a;
    if (v) p.v.set(...v);
    else p.v.set((Math.random() - 0.5) * 0.3, up, (Math.random() - 0.5) * 0.3);
    p.s.position.set(x, y, z);
    (p.s.material as THREE.SpriteMaterial).color.set(col);
  }

  update(g: Game, ab: Aboard, me: { x: number; z: number; y: number; yaw: number; pitch: number; fov: number; roll?: number; self?: Self }, dt: number, w: number, h: number): void {
    this.time += dt;
    this.enter(g, this.deck);
    for (const [i, o] of this.guns.entries()) o.rotation.y = this.time * 0.35 + i;
    const b = this.cur!, p = b.plan, t = g.titan, fx = Math.cos(me.yaw), fz = Math.sin(me.yaw);
    const aspect = w / h;
    if (this.cam.aspect !== aspect || this.cam.fov !== me.fov) {
      this.cam.aspect = aspect;
      this.cam.fov = me.fov;
      this.cam.updateProjectionMatrix();
    }
    // The hull works and shudders as she goes.
    const go = Math.min(1, Math.abs(g.player.speed) / 30), sh = go * 0.006 + this.alarm * 0.01;
    this.go += g.player.speed * dt;
    this.cam.position.set(me.x + Math.sin(this.time * 17) * sh, me.y + Math.sin(this.time * 23 + 1) * sh, me.z);
    this.cam.rotation.set(-me.pitch, -me.yaw - Math.PI / 2, Math.sin(this.time * 0.7) * 0.004 * (0.3 + go) + (me.roll ?? 0), 'YXZ');
    this.sight(b, me);
    this.people(g, ab, dt, me.x, me.z);
    this.draw(me.x, me.z, me.y, fx, fz, dt);
    for (const l of b.levers) {
      if (me.self?.lever && Math.hypot(me.self.lever.x - l.x, me.self.lever.z - l.z) < 0.05) {
        l.set(me.self.lever.s);
        continue;
      }
      const q = this.hands.find((o) => o.pose === 'pump' && o.at?.at === 'pump' && Math.hypot(o.x - l.x, o.z - l.z) < 0.75);
      if (q) l.worked(this.time, q.id % 97);
    }
    if (me.self && this.self.ready(this.slice)) {
      if (this.self.root!.parent !== this.scene) this.scene.add(this.self.root!);
      this.self.update(me.self, this.time, dt);
      if (me.self.doing === 'spray') for (let i = 0; i < 2; i++) if (Math.random() < dt * 34) {
        const n = this.self.nozzle, cp = Math.cos(me.pitch), w2 = 0.5;
        this.puff(n.x, n.y, n.z, '#eef4f6', 0.07, 0.75, 0.6, 0.5, 0, [fx * cp * 5.5 + (Math.random() - 0.5) * w2, -Math.sin(me.pitch) * 5.5 + (Math.random() - 0.5) * w2, fz * cp * 5.5 + (Math.random() - 0.5) * w2]);
      }
    }
    for (const m of this.machines) {
      if (!m.b.root.visible && m.b.grow(this.slice)) {
        m.b.mesh.geometry.computeBoundingBox();
        const q = m.b.mesh.geometry.boundingBox!, k = m.len / Math.max(q.max.x - q.min.x, (q.max.y - q.min.y) * 1.02);
        m.b.pose(0, 0);
        m.b.root.scale.setScalar(k);
        m.b.root.rotation.y = -m.rot;
        m.b.root.position.set(m.x, 0.02, m.z);
        m.b.root.visible = true;
      }
      if (m.b.sculpt.ready) m.b.root.visible = this.inSight(m.x, m.z);
    }
    this.guns.forEach((o, i) => (o.rotation.y = this.time * 0.5 + i));
    // Fires, and water on the lowest decks.
    this.fires = [];
    let nf = 0, flood = 0, worst = 0;
    for (let sec = 0; sec < 3; sec++) {
      const c = compIndex(this.deck, sec), v = t.fire[c] ?? 0;
      flood = Math.max(flood, t.flood[c] ?? 0);
      worst = Math.max(worst, v);
      if (v <= 0) continue;
      const n = 1 + Math.ceil(v * 2.4);
      for (let i = 0; i < n; i++) {
        const z = planZ(((sec + 0.5) / 3) * p.rows) + (i - (n - 1) / 2) * 3.1, x = (i % 2 ? 1 : -1) * (1.9 + hash(i + sec) * 0.4), size = Math.min(1, v * 1.4 + 0.25 - i * 0.05);
        this.fires.push({ x, z, comp: c, size });
        for (let q = 0; q < 6 && nf < this.flames.length; q++) {
          const s = this.flames[nf++], u = (this.time * (0.9 + hash(q) * 0.5) + hash(i * 7 + q)) % 1, r = size * (1 - u) * 0.9 + 0.12;
          s.visible = true;
          s.position.set(x + Math.sin(this.time * 5 + q * 2) * 0.16 * u + (hash(q + 3) - 0.5) * size * 0.8, 0.1 + u * 1.9 * size, z + (hash(q + 9) - 0.5) * size);
          s.scale.set(r, r * 1.5, 1);
        }
        if (Math.random() < dt * 5) this.puff(x, 1.4 * size + 0.4, z, '#3a3430', 0.4, 1.7, 2.6, 0.5, 0.75);
      }
    }
    for (let i = nf; i < this.flames.length; i++) this.flames[i].visible = false;
    this.water.visible = flood > 0.01;
    if (this.water.visible) this.water.position.set(0, flood * 0.9 + Math.sin(this.time * 1.3) * 0.012, planZ(p.rows / 2));
    this.alarm += ((worst > 0 || g.player.hp < g.player.stats.maxHp * 0.3 ? 1 : 0) - this.alarm) * Math.min(1, dt * 2);
    this.lamps(b, me, fx, fz);
    // Steam off the machinery, sparks off the welding.
    if (this.deck >= 6 && Math.random() < dt * 2.2) {
      const q = b.fit.puts[Math.floor(Math.random() * b.fit.puts.length)];
      if (['boiler', 'pump', 'turbine', 'engine', 'refinery', 'tank'].includes(q.kind) && Math.hypot(q.x - me.x, q.z - me.z) < 14) this.puff(q.x, 1.6, q.z, '#d8d4cc', 0.15, 0.9, 1.8, 0.26, 0.8);
    }
    for (const a of this.hands) if (a.pose === 'weld' && Math.hypot(a.x - me.x, a.z - me.z) < 12 && Math.random() < dt * 9) this.puff(a.x + Math.cos(a.rot) * 0.55, 0.45, a.z + Math.sin(a.rot) * 0.55, '#ffd080', 0.05, 0.02, 0.35, 1, 1.2);
    for (const q of this.smoke) {
      q.t += dt;
      const k = q.t / q.max;
      q.s.visible = k < 1;
      if (k >= 1) continue;
      q.s.position.addScaledVector(q.v, dt);
      if (q.s.position.y > HIGH - 0.3) q.v.y = 0;
      q.s.scale.setScalar(q.r0 + (q.r1 - q.r0) * k);
      (q.s.material as THREE.SpriteMaterial).opacity = q.a * (1 - k) * Math.min(1, k * 6);
    }
    this.motes.position.set(me.x, 0, me.z);
    const mp = this.motes.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < mp.count; i++) {
      const wx = hash(i) * 14 + Math.sin(this.time * 0.2 + i) * 0.4, wz = hash(i + 900) * 14 + this.time * 0.05;
      mp.setXYZ(i, ((((wx - me.x) % 14) + 14) % 14) - 7, (hash(i + 500) * HIGH + this.time * 0.03 * (hash(i) - 0.3)) % HIGH, ((((wz - me.z) % 14) + 14) % 14) - 7);
    }
    mp.needsUpdate = true;
    // Which side the sun is on, as she lies.
    const R = g.player.rot, sx = 0.64 * Math.sin(R) - 0.77 * Math.cos(R), sf = -0.64 * Math.cos(R) - 0.77 * Math.sin(R), dull = g.weather?.phase === 'active' ? 0.15 : 1;
    for (const o of b.root.children) if (o.name === 'sun') {
      const [nx, nz] = o.userData.n as [number, number], k = Math.max(0, nx * sx - nz * sf);
      o.visible = k > 0.05;
      ((o as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uK.value = k * dull;
    }
    const u = this.glass.uniforms;
    u.uGo.value = this.go;
    u.uH.value = 4 + g.player.deckY(this.deck);
  }

  /** The nearest lamps shine for real; a soft one overhead gives you and the people round you their shadows. */
  private lamps(b: Built3, me: { x: number; z: number }, fx: number, fz: number): void {
    const red = this.alarm * (0.5 + 0.5 * Math.sin(this.time * 4));
    const all: Lamp[] = this.fires.length ? [...b.fit.lamps, ...this.fires.map((f) => ({ x: f.x, y: 1.1, z: f.z, col: '#ff7a24', power: 2.2 * f.size, flicker: true }))] : b.fit.lamps;
    // Those ahead count for more than those behind; those in this room (or the Spine) more than through a bulkhead.
    const here = ownerAt(b.plan, me.x, me.z);
    const rank = all.map((l) => {
      const dx = l.x - me.x, dz = l.z - me.z, d = Math.hypot(dx, dz), ahead = (dx * fx + dz * fz) / (d + 0.01);
      return { l, s: d * (1 - 0.32 * ahead) * (ownerAt(b.plan, l.x, l.z) === here ? 0.62 : 1) - l.power };
    }).sort((a, c) => a.s - c.s).slice(0, this.lights.length).map((q) => q.l);
    for (const q of this.lights) if (q.want && !rank.includes(q.want)) {
      q.k -= 0.07;
      if (q.k <= 0) q.want = null;
    }
    const held = new Set(this.lights.map((q) => q.want));
    for (const l of rank) if (!held.has(l)) {
      const q = this.lights.find((c) => !c.want);
      if (!q) break;
      q.want = l;
      q.k = 0;
      held.add(l);
    }
    for (const q of this.lights) {
      if (!q.want) {
        q.l.intensity = 0;
        continue;
      }
      if (rank.includes(q.want)) q.k = Math.min(1, q.k + 0.07);
      const f = q.want.flicker ? 0.8 + 0.2 * Math.sin(this.time * 11 + q.want.x) * Math.sin(this.time * 7.3) : 1;
      q.l.position.set(q.want.x, q.want.y, q.want.z);
      q.l.color.set(q.want.col).lerp(new THREE.Color('#ff2010'), red * 0.6);
      q.l.intensity = 13 * q.want.power * q.k * f;
    }
    this.hemi.intensity = 1.05 * (1 - this.alarm * 0.25);
    this.hemi.color.set('#ffe8cc').lerp(new THREE.Color('#ff5030'), red * 0.5);
    this.sun.position.set(me.x + fx * 2.2, HIGH - 0.1, me.z + fz * 2.2);
    this.sun.target.position.set(me.x + fx * 2.6, 0, me.z + fz * 2.6);
    this.sun.intensity = 16;
    const near = b.fit.lamps.map((l) => ({ l, d: Math.hypot(l.x - me.x, l.z - me.z) })).filter((q) => q.d < 26 && q.d > 0.6).sort((a, c) => a.d - c.d);
    this.halos.forEach((s, i) => {
      const q = near[i];
      s.visible = !!q;
      if (!q) return;
      s.position.set(q.l.x, q.l.y, q.l.z);
      s.scale.setScalar(q.l.y > 2.5 ? 1.5 : 1.1 * Math.max(0.7, q.l.power));
      const m = s.material as THREE.SpriteMaterial;
      m.color.set(q.l.col).lerp(new THREE.Color('#ff2010'), red * 0.6);
      m.opacity = 0.2;
    });
  }

  /** Whether there's a window ahead close enough to want the real country through it. */
  wantsOutside(me: { x: number; z: number; yaw: number }): boolean {
    const b = this.cur;
    if (!b) return false;
    const fx = Math.cos(me.yaw), fz = Math.sin(me.yaw), reach = this.open ? 8 : 6.5;
    return b.plan.edges.some((e) => {
      if (e.kind !== 'window') return false;
      const dx = e.x - me.x, dz = e.z - me.z, d = Math.hypot(dx, dz);
      return d < reach && (dx * fx + dz * fz) / d > 0.2;
    });
  }

  /** Your own body over a picture of the world already drawn (out on the roof). */
  renderSelf(s: Self, cam: { x: number; y: number; z: number; roll: number; fov: number }, dt: number, w: number, h: number, sky: { top: THREE.Color; low: THREE.Color; ground: THREE.Color } | null): void {
    this.time += dt;
    if (!this.self.ready(this.slice)) return;
    if (!this.over) {
      this.over = new THREE.Scene();
      this.over.environment = this.scene.environment;
      this.over.environmentIntensity = 0.5;
      const sun = new THREE.DirectionalLight('#ffd8a8', 2.6);
      sun.position.set(2, 3, 1);
      this.over.add(new THREE.HemisphereLight('#ffe8d0', '#7a5a40', 1.1), sun);
    }
    if (sky) (this.over.children[0] as THREE.HemisphereLight).color.copy(sky.top).lerp(new THREE.Color('#ffffff'), 0.5);
    if (this.self.root!.parent !== this.over) this.over.add(this.self.root!);
    this.self.update(s, this.time, dt);
    this.cam.aspect = w / h;
    this.cam.fov = cam.fov;
    this.cam.updateProjectionMatrix();
    this.cam.position.set(cam.x, cam.y, cam.z);
    this.cam.rotation.set(-s.pitch, -s.yaw - Math.PI / 2, cam.roll, 'YXZ');
    const was = this.r.autoClear;
    this.r.autoClear = false;
    this.r.clearDepth();
    this.r.render(this.over, this.cam);
    this.r.autoClear = was;
  }

  /** The pump's handle within reach. */
  lever(x: number, z: number): Lever | null {
    let best: Lever | null = null, bd = 3.2;
    for (const l of this.cur?.levers ?? []) {
      const d = Math.hypot(l.x - x, l.z - z);
      if (d < bd) [best, bd] = [l, d];
    }
    return best;
  }

  /** Draws the deck; over a view of the country already drawn when `outside`. */
  /** (Shadows every other frame when the pace is short.) */
  render(outside: boolean, sky: { top: THREE.Color; low: THREE.Color; ground: THREE.Color } | null): void {
    this.open = outside;
    this.sun.shadow.autoUpdate = !this.level;
    if (this.level && this.frame % 2) this.sun.shadow.needsUpdate = true;
    if (sky) {
      this.glass.uniforms.uSky.value.copy(sky.top);
      this.glass.uniforms.uLow.value.copy(sky.low);
      this.glass.uniforms.uGround.value.copy(sky.ground);
    }
    const w = this.cur?.root.getObjectByName('outside');
    if (w) w.visible = !outside;
    const was = this.r.autoClear;
    if (outside) {
      this.r.autoClear = false;
      this.r.clearDepth();
    }
    this.r.render(this.scene, this.cam);
    this.r.autoClear = was;
  }
}

