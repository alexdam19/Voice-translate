import * as THREE from 'three';
import { collection } from '../game/crates';
import { gunGeometry, gunMaterial, hasGun } from '../render/guns3d';
import type { Aboard } from '../game/aboard';
import { upgradeBlock } from '../game/actions';
import { doing, handName, jobName, officerLine, officerRole, talkLine } from '../game/crewTalk';
import { DECK_OPEN_CC, MODULES, TITAN_DECK_INFO, TITAN_LIFTS } from '../game/defs';
import { DEV } from '../game/devFlag';
import type { FxEvent } from '../game/game';
import type { Game } from '../game/game';
import { assignStation, autoAssign, bestStation, STATION, stationLine } from '../game/stations';
import { bail, douse, mend, SYSTEM_AT } from '../game/systems/handson';
import { compIndex, SYSTEMS } from '../game/systems/titan';
import { createOrder, upgradeOrder } from '../game/systems/workorders';
import type { Cabin3D } from '../render/cabin3d';
import { portrait } from '../render/icons';
import { shipRoofAt } from '../render/ship3d';
import { strideOf } from '../render/creature3d/motion';
import { EYE, Walk3D, type Blaze, type Hand } from '../render/walk3d';
import type { Doing, Self } from '../render/walk3d/bodies';
import { CELL, LIFT, ownerAt, planX, planZ, slide, SPINE, SPINE_W, type Bay } from '../render/walk3d/layout';
import type { Put } from '../render/walk3d/furnish';
import { esc, h } from './dom';
import { Pace } from './pace';

/**
 * ON FOOT ABOARD. You walk your own ship while she fights and drives: past everyone at their work, down the Spine,
 * up and down the lifts from Engineering to the open roof. Look at someone to see who they are and what they're
 * doing; stop and talk to them. Whatever the ship is run from can be used where it stands: the wheel, the plot, the
 * guns, the order board. And when she burns you can fight the fire yourself.
 *
 * WASD walks, Shift runs, the mouse looks (or drag), E uses what's in front of you. On a phone: a stick on the left,
 * drag on the right to look, and the buttons.
 */

export interface WalkActions {
  close(): void;
  toast(text: string, color?: string): void;
  sound(name: string): void;
  /** To another way of playing: the cockpit, a gun, the cutaway, or one of the screens. */
  go(where: 'cabin' | 'gun' | 'plan'): void;
  panel(key: string): void;
  outside(): Cabin3D | null;
}

/** What's in front of you, and what you can do about it. */
interface Offer {
  key: string;
  title: string;
  sub?: string;
  face?: string;
  color?: string;
  acts: { k: string; label: string; hold?: boolean; off?: boolean; run: (dt: number) => void }[];
  bar?: number;
}

/** Fittings that open one of the ship's screens, and what the prompt says. */
const USE_AT: Record<string, { title: string; label: string; act: 'cabin' | 'gun' | string }> = {
  helm: { title: 'The Helm', label: 'Take the wheel', act: 'cabin' }, chart: { title: 'Plotting Table', label: 'Look over the map', act: 'map' }, bigscreen: { title: 'Main Board', label: "Read the ship's vitals", act: 'bridge' }, board: { title: 'Order Board', label: 'See who is wanted', act: 'bounty' },
  gunrack: { title: 'Arms Rack', label: 'Open the arsenal', act: 'arsenal' }, plinth: { title: 'Turret Gallery', label: 'Open crates, see the collection', act: 'arsenal:crates' }, labtable: { title: 'Lab Bench', label: 'Work on your cards', act: 'cards' }, desk: { title: "Duty Officer's Desk", label: 'Go over the crew list', act: 'crew' }, shelves: { title: 'Stores', label: 'Check the cargo', act: 'cargo' },
};
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export class Walk {
  readonly root: HTMLDivElement;
  isOpen = false;
  view: Walk3D | null = null;
  private v3: Cabin3D | null = null;
  private x = 0;
  private z = planZ(17);
  private y = 0;
  private yaw = -Math.PI / 2;
  private pitch = 0.02;
  private vx = 0;
  private vz = 0;
  /** Your stride: where in it, how fast, how much of a run; and how winded you are (0..1). */
  private stride = 0;
  private pace = 0;
  private runK = 0;
  private winded = 0;
  private breath = 0;
  /** Springs: knees giving at each footfall, the lean of starting and stopping, the tilt of a turn. */
  private dip = 0;
  private dipV = 0;
  private dipF = 0;
  private lean = 0;
  private tilt = 0;
  private lastYaw = 0;
  /** What your hands are at, and for how long (`till`: when it's over by itself). */
  private doing: Doing = 'none';
  private doT = 0;
  private till = 0;
  private then: (() => void) | null = null;
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1;
  private rate = new Pace(navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches ? 1 : 0);
  private keys = new Set<string>();
  private hit = new Set<string>();
  private held = new Set<string>();
  private stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0 };
  private lookId = -1;
  private lx = 0;
  private ly = 0;
  private topL: HTMLDivElement;
  private card: HTMLDivElement;
  private say: HTMLDivElement;
  private feed: HTMLDivElement;
  private lift: HTMLDivElement;
  private map: HTMLCanvasElement;
  private knob: HTMLDivElement;
  private base: HTMLDivElement;
  private veil: HTMLDivElement;
  private hint: HTMLDivElement;
  private vit: HTMLDivElement;
  private offer: Offer | null = null;
  private html = '';
  private sayT = 0;
  private asked = new Map<number, number>();
  private ride = 0;
  private rideTo = -1;
  private time = 0;
  private fx: FxEvent[] = [];
  private load = 0;
  private game: Game | null = null;
  private touch = navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches;
  private hintT = 0;
  /** The world outside has been drawn once (so the far windows know the colours of the day). */
  private lit = false;

  constructor(parent: HTMLElement, private act: WalkActions) {
    this.root = h('div', 'walk');
    this.topL = h('div', 'wk-room');
    this.vit = h('div', 'wk-vit');
    this.card = h('div', 'wk-card');
    this.say = h('div', 'wk-say');
    this.feed = h('div', 'wk-feed');
    this.lift = h('div', 'wk-lift');
    this.map = document.createElement('canvas');
    this.map.className = 'wk-map';
    this.map.width = 18 * 6 + 8;
    this.map.height = 38 * 6 + 8;
    this.base = h('div', 'wk-stick');
    this.knob = h('div', 'wk-knob');
    this.base.appendChild(this.knob);
    this.veil = h('div', 'wk-veil');
    this.hint = h('div', 'wk-hint');
    const exit = h('button', 'wk-exit', 'OVERHEAD VIEW <small>G</small>'), plan = h('button', 'wk-exit plan', 'SHIP CUTAWAY <small>TAB</small>');
    exit.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.act.close();
    });
    plan.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.act.go('plan');
    });
    const bar = h('div', 'wk-bar');
    bar.append(plan, exit);
    this.root.append(h('div', 'wk-dot'), this.topL, this.vit, this.map, bar, this.say, this.card, this.lift, this.feed, this.base, this.hint, this.veil);
    parent.appendChild(this.root);
    // Looking: the pointer held by the page when it can be, dragged when it can't; on glass, the right half.
    this.root.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      e.preventDefault();
      this.touch = e.pointerType !== 'mouse';
      if (this.touch && e.clientX < window.innerWidth * 0.42 && this.stick.id < 0) {
        this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 };
        Object.assign(this.base.style, { left: `${e.clientX}px`, top: `${e.clientY}px` });
        this.base.classList.add('on');
      } else {
        if (!this.touch && document.pointerLockElement !== this.root) {
          const p = this.root.requestPointerLock?.() as unknown as Promise<void> | undefined;
          p?.catch?.(() => undefined);
        }
        this.lookId = e.pointerId;
        this.lx = e.clientX;
        this.ly = e.clientY;
      }
      try {
        this.root.setPointerCapture(e.pointerId);
      } catch {
        /* a made-up pointer can't be held */
      }
    });
    this.root.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stick.id) {
        const dx = e.clientX - this.stick.x0, dy = e.clientY - this.stick.y0, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 48);
        this.stick.x = (dx / d) * k;
        this.stick.y = (dy / d) * k;
        this.knob.style.transform = `translate(${this.stick.x * 44}px, ${this.stick.y * 44}px)`;
      } else if (document.pointerLockElement === this.root) this.turn(e.movementX * 0.0022, e.movementY * 0.0022);
      else if (e.pointerId === this.lookId) {
        this.turn((e.clientX - this.lx) * 0.0052, (e.clientY - this.ly) * 0.0052);
        this.lx = e.clientX;
        this.ly = e.clientY;
      }
    });
    const up = (e: PointerEvent): void => {
      if (e.pointerId === this.stick.id) {
        this.stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0 };
        this.base.classList.remove('on');
        this.knob.style.transform = '';
      }
      if (e.pointerId === this.lookId) this.lookId = -1;
    };
    this.root.addEventListener('pointerup', up);
    this.root.addEventListener('pointercancel', up);
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen || (e.target as HTMLElement).closest?.('input,select,textarea')) return;
      if (!this.keys.has(e.code)) this.hit.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  private turn(dx: number, dy: number): void {
    this.yaw += dx;
    this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch + dy));
  }

  /** Steps aboard: where you last stood (the Main Deck by Lift B to begin with). False where it can't be drawn. */
  open(g: Game): boolean {
    this.v3 = this.act.outside();
    if (!this.v3) return false;
    if (!this.view) {
      try {
        this.view = new Walk3D(this.v3.renderer);
        this.view.showGuns = (n) => this.gallery(n);
      } catch {
        return false;
      }
    }
    if (this.game !== g) {
      this.game = g;
      this.x = 0;
      this.z = planZ(16);
      this.view.deck = 4;
    }
    this.isOpen = true;
    this.keys.clear();
    this.hit.clear();
    this.load = 0;
    this.rate.rest();
    this.doing = 'none';
    this.then = null;
    this.hintT = 9;
    this.root.style.display = 'block';
    this.veil.classList.add('on');
    this.root.insertBefore(this.v3.canvas, this.root.firstChild);
    Object.assign(this.v3.canvas.style, { display: 'block', left: '0', top: '0', width: '100%', height: '100%' });
    return true;
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.root.style.display = 'none';
    if (document.pointerLockElement === this.root) document.exitPointerLock();
    this.keys.clear();
    this.html = '';
  }

  message(text: string, color = '#ffd740'): void {
    const m = h('div', '', esc(text));
    m.style.color = color;
    this.feed.appendChild(m);
    while (this.feed.children.length > 4) this.feed.firstChild!.remove();
    setTimeout(() => m.remove(), 6500);
  }

  get deck(): number {
    return this.rideTo >= 0 && this.ride < 0.9 ? this.rideTo : this.view?.deck ?? 4;
  }

  /* ---------------------------------------------------------------- */

  private nearLift(): (typeof TITAN_LIFTS)[number] | null {
    const v = this.view!;
if (v.deck === 0) return TITAN_LIFTS.find((_, i) => Math.hypot(this.x - this.hatch(i).x, this.z - this.hatch(i).z) < 3.4) ?? null;
    for (const l of TITAN_LIFTS) {
      const lx = planX(18, l.cx + 1), lz = planZ(l.cy + 1), dx = this.x - lx, dz = this.z - lz;
      if (Math.abs(dx) < CELL + 2.1 && Math.abs(dz) < CELL + 0.1 && (ownerAt(v.plan!, this.x, this.z) === LIFT || Math.abs(this.x) < SPINE_W)) return l;
    }
    return null;
  }

  private call(deck: number): void {
    const g = this.game!, v = this.view!;
    if (deck === v.deck || this.rideTo >= 0) return;
    if (deck > 0 && !g.player.deckOpen(deck)) {
      this.act.toast(`That deck opens with the Titan Mk ${ROMAN[(DECK_OPEN_CC[deck] ?? 1) - 1]} refit.`, '#ff8a80');
      this.act.sound('error');
      return;
    }
    this.gesture('press', 0.6);
    this.rideTo = deck;
    this.ride = 1.8;
    this.load = 0;
    this.act.sound('build');
  }

  /** What's in front of you. */
  private look(g: Game, dt: number): Offer | null {
    const v = this.view!, fx = Math.cos(this.yaw), fz = Math.sin(this.yaw);
    const near = (x: number, z: number, reach: number, cone: number): number => {
      const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz);
      return d < reach && (dx * fx + dz * fz) / Math.max(0.1, d) > cone ? d : Infinity;
    };
    if (v.deck === 0) {
      const p = g.player, lx = p.stats.length / 2 - (this.z * p.stats.length) / (38 * CELL), lz = (this.x * p.stats.width) / (18 * CELL);
      let best: (typeof p.modules)[number] | null = null, bd = 7;
      for (const m of p.modules) if (m.deck === 0 && m.weapon) {
        const l = p.moduleLocal(m), d = Math.hypot(l.lx - lx, l.lz - lz);
        if (d < bd) {
          bd = d;
          best = m;
        }
      }
      if (best) return { key: `g${best.id}`, title: MODULES[best.key].name, sub: `${best.crew} gunners on it`, color: '#ff7043', acts: [{ k: 'KeyE', label: 'Man the gun', run: () => this.act.go('gun') }] };
      return null;
    }
    // A fire first.
    let fire: Blaze | null = null, fd = Infinity;
    for (const f of v.fires) {
      const d = near(f.x, f.z, 3.6, 0.3);
      if (d < fd) {
        fd = d;
        fire = f;
      }
    }
    if (fire) {
      const f = fire;
      return { key: 'fire', title: 'FIRE', sub: 'Keep the extinguisher on it', color: '#ff5722', bar: 1 - Math.min(1, g.titan.fire[f.comp]), acts: [{ k: 'KeyE', label: 'Fight the fire', hold: true, run: (s) => void douse(g, f.comp, s) }] };
    }
    const sec = Math.max(0, Math.min(2, Math.floor((this.z / planZ(38)) * 3))), comp = compIndex(v.deck, sec), wet = g.titan.flood[comp] ?? 0;
    // Then a face.
    let who: Hand | null = null, wd = Infinity;
    for (const q of v.hands) {
      const d = near(q.x, q.z, 2.7, 0.86);
      if (d < wd) {
        wd = d;
        who = q;
      }
    }
    let fit: Put | null = null, td = Infinity;
    for (const q of v.puts) {
      const mach = SYSTEM_AT[q.kind], bad = mach && g.titan.systems[mach] < 0.97;
      if (!USE_AT[q.kind] && !bad && q.kind !== 'pump') continue;
      if (q.kind === 'pump' && wet < 0.02 && !bad) continue;
      const cx = q.x + Math.cos(q.rot) * 0.7, cz = q.z + Math.sin(q.rot) * 0.7, d = near(cx, cz, q.kind === 'plinth' ? 2.6 : 2.4, 0.72);
      if (d < td) {
        td = d;
        fit = q;
      }
    }
    if (who && (wd < td + 0.5 || !fit)) return this.person(g, who);
    if (fit) {
      const q = fit, key = SYSTEM_AT[q.kind];
      if (q.kind === 'pump' && wet >= 0.02) return { key: 'pump', title: 'Bilge Pump', sub: `Water on this deck: ${Math.round(wet * 100)}%`, color: '#40c4ff', bar: 1 - wet, acts: [{ k: 'KeyE', label: 'Work the pump', hold: true, run: (s) => void bail(g, comp, s) }] };
      if (key && g.titan.systems[key] < 0.97) {
        const s = g.titan.systems[key], name = SYSTEMS.find((k) => k.key === key)?.name ?? key;
        return { key: `s${key}`, title: `${name}: damaged`, sub: `${Math.round(s * 100)}% · takes scrap`, color: '#ffab40', bar: s, acts: [{ k: 'KeyE', label: 'Mend it', hold: true, run: (t) => {
          const r = mend(g, key, t);
          if (r === 'done') {
            this.act.toast(`${name} mended. She feels it already.`, '#76ff03');
            this.act.sound('levelup');
          } else if (r === 'scrap') this.act.toast('No scrap to mend it with.', '#ff8a80');
        } }] };
      }
      const u = USE_AT[q.kind];
      if (u) return { key: `u${q.kind}`, title: u.title, color: '#ffd740', acts: [{ k: 'KeyE', label: u.label, run: () => this.gesture('press', 0.6, () => (u.act === 'cabin' ? this.act.go('cabin') : this.act.panel(u.act))) }] };
    }
    void dt;
    // Nothing nearer: the room you're standing in, when it's one of yours.
    const bay = v.bay(this.x, this.z);
    return bay?.mod ? this.room(g, bay) : null;
  }

  private person(g: Game, q: Hand): Offer {
    const robot = q.kit === 'robot', n = this.asked.get(q.id) ?? 0, asleep = q.pose === 'sleep' && !q.moving;
    const talk = (): void => {
      if (asleep) {
        this.speak(q.officer?.name ?? handName(q.id), 'Zzz... five more minutes... Captain... sir...', 3);
        return;
      }
      this.asked.set(q.id, n + 1);
      const line = q.officer ? officerLine(g, q.officer, n) : talkLine(g, q.at?.at, robot, q.id, n);
      this.view!.greet(q, 4.2);
      this.gesture('talk', 1.7);
      this.speak(q.officer?.name ?? handName(q.id, robot), line, 5);
      this.act.sound('ui');
    };
    if (q.officer) {
      const c = q.officer, s = c.station ? STATION[c.station] : null;
      const acts: Offer['acts'] = [{ k: 'KeyE', label: 'Talk', run: talk }];
      if (c.station) acts.push({ k: 'KeyR', label: 'Stand them down to rest', run: () => {
        assignStation(g, c.id, null);
        autoAssign(g);
        if (c.station) assignStation(g, c.id, null);
        this.view!.greet(q, 2, true);
        this.speak(c.name, 'Aye, Captain. Wake me if she sinks.', 4);
      } });
      else acts.push({ k: 'KeyR', label: `Send to ${STATION[bestStation(c)].name}`, run: () => {
        const e = assignStation(g, c.id, bestStation(c));
        if (e) this.act.toast(e, '#ff8a80');
        else {
          this.view!.greet(q, 2, true);
          this.speak(c.name, `On my way to ${STATION[bestStation(c)].name}.`, 4);
        }
      } });
      return { key: `o${c.id}|${c.station}`, title: c.name, face: portrait(c), color: s?.color ?? '#b0bec5', sub: `${officerRole(c)} · level ${c.level} · ${s ? `on the ${s.name}` : 'off duty'}<br>${s ? `<b>${esc(stationLine(c, c.station!))}</b><br>` : ''}Tired ${Math.round(c.fatigue * 100)}% · Hungry ${Math.round(c.hunger * 100)}%`, acts };
    }
    const act = q.person?.act;
    return { key: `h${q.id}`, title: handName(q.id, robot), color: q.person?.color ?? (robot ? '#ffb040' : '#8fb8c8'), sub: `${robot ? 'Service robot' : act ? jobName(act) : 'Crew hand'} · <b>${esc(doing(q.at?.at, act, q.moving, q.person?.carry))}</b>`, acts: [{ k: 'KeyE', label: asleep ? 'Wake them' : 'Talk', run: talk }] };
  }

  private room(g: Game, b: Bay): Offer {
    const m = b.mod!, d = MODULES[m.key], need = g.player.crewNeeded(m), why = upgradeBlock(g, m.id, true);
    return { key: `r${m.id}|${m.lvl}`, title: `${d.name} · level ${m.lvl}`, color: '#ffb040', sub: `${m.built ? (need ? `Staff ${m.crew} of ${need}` : 'Needs no staff') : 'Being built'}<br>${esc(d.desc.length < 110 ? d.desc : `${d.desc.split(/(?<=[.!:]) /)[0]}`)}`, acts: [{ k: 'KeyU', label: why ? why : `Send a crew to upgrade it to level ${m.lvl + 1}`, off: !!why, run: () => {
      if (why) return;
      const e = createOrder(g, `Upgrade the ${d.name}`, upgradeOrder(g, m).map((s) => ({ ...s })));
      this.act.toast(e ?? `Work order: ${d.name}. A crew is on its way. Watch for them.`, e ? '#ff8a80' : '#ffd740');
      this.act.sound(e ? 'error' : 'build');
    } }] };
  }

  private speak(who: string, line: string, t: number): void {
    this.say.innerHTML = `<b>${esc(who)}</b>${esc(line)}`;
    this.say.classList.add('on');
    this.sayT = t;
  }

  private show(o: Offer | null): void {
    const code = (k: string): string => k.replace('Key', '');
    const html = o ? `${o.face ? `<img src="${o.face}">` : ''}<div class="wk-ct"><b style="color:${o.color ?? '#ffd740'}">${esc(o.title)}</b>${o.sub ? `<span>${o.sub}</span>` : ''}${o.bar !== undefined ? '<i class="wk-prog"><i></i></i>' : ''}</div><div class="wk-acts">${o.acts.map((a, i) => `<button data-i="${i}" class="${a.off ? 'off' : ''}"><kbd>${code(a.k)}</kbd>${a.hold ? 'Hold: ' : ''}${esc(a.label)}</button>`).join('')}</div>` : '';
    if (html !== this.html) {
      this.html = html;
      this.card.innerHTML = html;
      this.card.classList.toggle('on', !!o);
      this.held.clear();
      this.card.querySelectorAll('button').forEach((b) => {
        const k = () => this.offer?.acts[Number(b.dataset.i)]?.k ?? '';
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.hit.add(k());
          this.held.add(k());
          try {
            b.setPointerCapture(e.pointerId);
          } catch {
            /* a made-up pointer can't be held */
          }
        });
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => this.held.delete(k()));
      });
    }
    if (o?.bar !== undefined) (this.card.querySelector('.wk-prog > i') as HTMLElement).style.width = `${Math.round(o.bar * 100)}%`;
  }

  private liftHtml = '';
  private showLift(g: Game, on: boolean): void {
    const v = this.view!;
    const html = on ? `<div class="wk-lt">LIFT <small>${this.touch ? 'tap a deck' : 'press its number'}</small></div>${TITAN_DECK_INFO.map((d, i) => `<button data-d="${i}" class="${i === v.deck ? 'here' : ''} ${i && !g.player.deckOpen(i) ? 'off' : ''}"><kbd>${i + 1}</kbd><i style="background:${d.color}"></i>${esc(d.name)}<small>${i && !g.player.deckOpen(i) ? `Mk ${ROMAN[(DECK_OPEN_CC[i] ?? 1) - 1]}` : esc(d.level)}</small></button>`).join('')}` : '';
    if (html === this.liftHtml) return;
    this.liftHtml = html;
    this.lift.innerHTML = html;
    this.lift.classList.toggle('on', on);
    this.lift.querySelectorAll('button').forEach((b) => b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.call(Number(b.dataset.d));
    }));
  }

  /** A hand put out to something, for so long; `then` happens as it gets there. */
  private gesture(what: Doing, secs: number, then?: () => void): void {
    if (this.then) return;
    this.doing = what;
    this.doT = 0;
    this.till = secs;
    this.then = then ?? null;
  }

  /** One frame of being aboard. `busy`: a screen is up over it, so your hands are full. */
  update(g: Game, ab: Aboard, dt: number, busy: boolean): void {
    const v = this.view!, v3 = this.v3!;
    this.time += dt;
    if (busy) {
      this.keys.clear();
      this.hit.clear();
      this.held.clear();
      if (document.pointerLockElement === this.root) document.exitPointerLock();
    }
    // Between decks.
    if (this.rideTo >= 0) {
      this.ride -= dt;
      if (this.ride < 0.9 && v.deck !== this.rideTo) {
        if (this.rideTo > 0 && v.prepare(g, this.rideTo, 40) < 1) this.ride = 0.9;
        else {
          const l = this.nearLift() ?? TITAN_LIFTS[1];
          v.deck = this.rideTo;
          this.vx = this.vz = 0;
          if (this.rideTo === 0) {
            Object.assign(this, this.hatch(TITAN_LIFTS.indexOf(l)));
            this.yaw = -Math.PI / 2;
          } else {
            this.x = planX(18, l.cx + 1);
            this.z = planZ(l.cy + 1);
            this.yaw = l.cx < 9 ? 0 : Math.PI;
          }
        }
      }
      if (this.ride <= 0) {
        this.rideTo = -1;
        this.act.sound('ui');
      }
    }
    const inside = v.deck > 0;
    if (inside && this.load < 1) {
      const made = v.prepare(g, v.deck, 24);
      this.load = made < 1 ? made * 0.6 : 0.6 + 0.4 * v.warm(g, ab, { x: this.x, z: this.z }, 24);
      this.veil.innerHTML = `<div><b>${esc(TITAN_DECK_INFO[v.deck].name.toUpperCase())}</b><i><i style="width:${Math.round(this.load * 100)}%"></i></i></div>`;
    }
    this.root.classList.toggle('touch', this.touch);
    const ready = !inside || this.load >= 1;
    this.veil.classList.toggle('on', !ready || (this.rideTo >= 0 && this.ride < 1.5 && this.ride > 0.35));
    if (this.rideTo >= 0 && ready) this.veil.innerHTML = `<div><b>${esc(TITAN_DECK_INFO[this.rideTo].name.toUpperCase())}</b></div>`;
    // Walking.
    const K = (...c: string[]): boolean => c.some((k) => this.keys.has(k)), run = K('ShiftLeft', 'ShiftRight') || Math.hypot(this.stick.x, this.stick.y) > 0.96;
    let f = (K('KeyW', 'ArrowUp') ? 1 : 0) - (K('KeyS', 'ArrowDown') ? 1 : 0) - this.stick.y, s = (K('KeyD') ? 1 : 0) - (K('KeyA') ? 1 : 0) + this.stick.x;
    this.turn(((K('ArrowRight') ? 1 : 0) - (K('ArrowLeft') ? 1 : 0)) * dt * 2, 0);
    const n = Math.hypot(f, s);
    if (n > 1) {
      f /= n;
      s /= n;
    }
    // Weight: you gather speed over a second into a run, pull up in a couple of steps, and go slower sideways and back.
    const sprint = run && f > 0.25, fx = Math.cos(this.yaw), fz = Math.sin(this.yaw), busyHands = this.doing === 'spray' || this.doing === 'mend' || this.doing === 'pump';
    const fast = (sprint && !busyHands ? 6 : 2.7) * (f < -0.1 ? 0.72 : 1 - 0.14 * Math.abs(s)) * (busyHands ? 0.55 : 1) * (this.rideTo >= 0 ? 0 : 1);
    const tx = (fx * f - fz * s) * fast, tz = (fz * f + fx * s) * fast, k = 1 - Math.exp(-dt * (n < 0.05 ? 9 : sprint ? 3.4 : 7));
    const ax = (tx - this.vx) * k, az = (tz - this.vz) * k;
    this.vx += ax;
    this.vz += az;
    const was = { x: this.x, z: this.z };
    if (inside && ready) {
      v.enter(g, v.deck);
      const boxes = v.boxes.filter((b) => b.x1 > this.x - 2 && b.x0 < this.x + 2 && b.z1 > this.z - 2 && b.z0 < this.z + 2);
      Object.assign(this, slide(boxes, this.x, this.z, this.vx * dt, this.vz * dt));
      this.z = Math.max(planZ(1) + 0.3, Math.min(planZ(38) - 0.3, this.z));
      this.y = 0;
    } else if (!inside) this.onTop(g, dt);
    const went = Math.hypot(this.x - was.x, this.z - was.z);
    if (dt > 0) {
      const real = Math.min(8, went / dt);
      // Walking into something stops you.
      if (real < Math.hypot(this.vx, this.vz) * 0.6) {
        this.vx = (this.x - was.x) / dt;
        this.vz = (this.z - was.z) / dt;
      }
      this.pace += (real - this.pace) * Math.min(1, dt * 14);
    }
    this.runK += (Math.min(1, Math.max(0, (this.pace - 3) / 1.5)) - this.runK) * Math.min(1, dt * 8);
    const beat = Math.floor(this.stride * 2);
    this.stride += (went / strideOf(this.pace, this.runK)) * (f < -0.1 ? -1 : 1);
    if (Math.floor(this.stride * 2) !== beat && this.pace > 0.35) {
      this.act.sound(this.runK > 0.5 ? 'stride' : 'step');
      this.dipF += (0.2 + 0.5 * this.runK) * Math.min(1, this.pace / 1.6);
    }
    // (The knee takes the landing over a few hundredths of a second: no jolt.)
    const give = this.dipF * (1 - Math.exp(-dt * 26));
    this.dipF -= give;
    this.dipV += give;
    this.dipV += (-this.dip * 190 - this.dipV * 19) * Math.min(dt, 0.03);
    this.dip += this.dipV * Math.min(dt, 0.03);
    this.winded = Math.max(0, Math.min(1, this.winded + dt * (this.runK > 0.5 ? 0.09 : -0.11)));
    this.breath += dt * Math.PI * 2 * (0.24 + 0.42 * this.winded);
    const fwd = dt > 0 ? (ax * fx + az * fz) / dt : 0, spin = dt > 0 ? Math.atan2(Math.sin(this.yaw - this.lastYaw), Math.cos(this.yaw - this.lastYaw)) / dt : 0, sideways = -this.vx * fz + this.vz * fx;
    this.lastYaw = this.yaw;
    this.lean += (Math.max(-1, Math.min(1, fwd / 14)) - this.lean) * Math.min(1, dt * 7);
    this.tilt += (Math.max(-0.022, Math.min(0.022, sideways * 0.0045 + spin * 0.0032 * (0.4 + this.runK))) - this.tilt) * Math.min(1, dt * 6);
    // Hands.
    this.offer = ready && this.rideTo < 0 && !busy ? this.look(g, dt) : null;
    this.show(this.offer);
    let held: Doing = 'none';
    if (this.offer) for (const a of this.offer.acts) if (a.hold ? this.keys.has(a.k) || this.held.has(a.k) : this.hit.has(a.k)) {
      a.run(dt);
      if (a.hold) held = this.offer.key === 'fire' ? 'spray' : this.offer.key === 'pump' ? 'pump' : 'mend';
      if (a.hold && Math.random() < dt * 8) this.act.sound(this.offer.key === 'fire' ? 'spray' : 'build');
      if (!a.hold) break;
    }
    const lift = ready && this.rideTo < 0 && !busy ? this.nearLift() : null;
    this.showLift(g, !!lift);
    if (lift) for (let i = 0; i < 8; i++) if (this.hit.has(`Digit${i + 1}`)) this.call(i);
    this.hit.clear();
    this.doT += dt;
    if (held !== 'none') {
      if (this.doing !== held) this.doT = 0;
      this.doing = held;
      this.till = this.doT + 0.18;
    } else if (this.doT > this.till) this.doing = 'none';
    if (this.then && this.doT > 0.27) {
      const then = this.then;
      this.then = null;
      if (!busy) then();
    }
    if (!this.isOpen) return;
    // At the pump you step up to its handle and put your back into it.
    let lever: Self['lever'] = null;
    if (this.doing === 'pump' && inside) {
      const l = v.lever(this.x, this.z);
      if (l) {
        const e = 1 - Math.exp(-dt * 5), sw = Math.sin((this.doT / 1.5) * Math.PI * 2) * 0.42 * Math.min(1, this.doT * 2);
        this.x += (l.x - Math.cos(l.rot) * 0.55 - this.x) * e;
        this.z += (l.z - Math.sin(l.rot) * 0.55 - this.z) * e;
        this.yaw += Math.atan2(Math.sin(l.rot - this.yaw), Math.cos(l.rot - this.yaw)) * e * 0.8;
        this.pitch += (0.5 - this.pitch) * e * 0.6;
        lever = { x: l.x, y: l.y, z: l.z, rot: l.rot, s: sw };
      }
    }
    // The eyes ride on all that: up and over the leg that's down, a give at each footfall, breath, lean.
    const M = this.still, amp = Math.min(1, this.pace / 1.2), R = this.runK, ph = this.stride * Math.PI * 2, br = Math.sin(this.breath);
    const rise = (-Math.cos(2 * ph - 0.69) * 0.02 * (1 - R) - Math.cos(2 * ph - 2.14) * 0.042 * R) * amp, over = Math.sin(ph - 0.3) * (0.024 * (1 - R) + 0.016 * R) * amp;
    const work = lever ? -lever.s * 0.09 - 0.05 : this.doing === 'mend' ? -0.03 : 0;
    const eye = EYE - 0.015 * amp + M * (rise - this.dip + br * (0.0025 + 0.011 * this.winded)) + work;
    const camX = this.x - fz * over * M, camZ = this.z + fx * over * M;
    const camPitch = this.pitch + M * (Math.cos(2 * ph - 0.5) * (0.0028 + 0.0048 * R) * amp + this.lean * 0.014 + this.dip * 0.35 + br * (0.0012 + 0.005 * this.winded) + (lever ? lever.s * 0.05 : 0));
    const camYaw = this.yaw + M * Math.cos(ph) * (0.0024 + 0.003 * R) * amp, camRoll = M * (-Math.sin(ph - 0.3) * (0.0045 + 0.0075 * R) * amp - this.tilt);
    // The picture.
    if (ready && this.rideTo < 0 && !busy) this.rate.tick(performance.now());
    else this.rate.rest();
    const W = window.innerWidth, H = window.innerHeight, dpr = Math.min(this.touch ? 1.25 : 1.5, window.devicePixelRatio || 1) * this.rate.sharp;
    v.level = this.rate.level;
    const fov = (W < H ? 78 : 64) + M * this.runK * 5;
    v3.resize(W, H, dpr);
    v3.setPlayer(g.player, g.player.klass);
    this.fx.length = 0;
    for (const e of g.fx) this.fx.push(e);
    g.fx.length = 0;
    const p = g.player, L = p.stats.length, lx = L / 2 - (camZ * L) / (38 * CELL), lz = (camX * p.stats.width) / (18 * CELL), yaw = Math.atan2(Math.cos(camYaw), -Math.sin(camYaw));
    const roll = Math.sin(this.time * 0.7) * 0.004 + camRoll;
    const self: Self = { x: camX, z: camZ, y: 0, eye, yaw: this.yaw, pitch: camPitch, gait: { phase: this.stride, speed: this.pace, run: this.runK }, way: this.pace > 0.3 ? Math.atan2(sideways, this.vx * fx + this.vz * fz) : 0, dip: this.dip, lean: this.lean * 0.12 + (lever ? 0.22 - lever.s * 0.2 : 0), doing: this.doing, t: this.doT, lever };
    if (!inside) {
      v3.render(g, { yaw, pitch: camPitch, dist: 0, time: this.time, dt, spot: { lx, lz, h: this.y + eye, yaw, pitch: camPitch, fov, roll }, search: !!g.helm.search, deck: !!g.helm.deckLights, beacon: !!g.helm.beacons }, this.fx);
      v.renderSelf(self, { x: camX, y: eye, z: camZ, roll: camRoll, fov }, dt, W, H, v3.daylight);
    } else if (ready) {
      const me = { x: camX, z: camZ, y: eye, yaw: camYaw, pitch: camPitch, fov, roll: camRoll, self };
      v.update(g, ab, me, dt, W, H);
      // (The painted country serves at the far windows, and at all of them when the pace is short.)
      const out = (this.rate.level < 2 && v.wantsOutside(me)) || !this.lit;
      this.lit = true;
      if (out) v3.render(g, { yaw, pitch: camPitch, dist: 0, time: this.time, dt, spot: { lx, lz, h: p.deckY(v.deck) + eye, yaw, pitch: camPitch, fov, roll }, inside: true }, this.fx);
      v.render(out, v3.daylight);
    }
    // Words.
    this.sayT -= dt;
    if (this.sayT <= 0) this.say.classList.remove('on');
    this.hintT -= dt;
    this.hint.style.opacity = this.hintT > 0 ? '1' : '0';
    const ht = this.touch ? 'Left thumb walks · right thumb looks · tap the buttons' : 'WASD walk · Shift run · mouse looks (click to hold it) · E use or talk · G overhead';
    if (this.hint.textContent !== ht) this.hint.textContent = ht;
    const bay = inside && ready ? v.bay(this.x, this.z) : undefined, own = inside && v.plan ? ownerAt(v.plan, this.x, this.z) : 0, info = TITAN_DECK_INFO[v.deck];
    const top = `<b>${esc(bay?.name ?? (own === LIFT ? 'Lift' : v.deck === 0 ? 'Open Roof' : 'The Spine'))}</b><span><i style="background:${info.color}"></i>${esc(info.name)} deck · ${v.deck ? v.hands.length : ab.perDeck()[0]} aboard here</span>`;
    if (this.topL.innerHTML !== top) this.topL.innerHTML = top;
    const fires = g.titan.fire.filter((q) => q > 0).length, hp = Math.round((p.hp / p.stats.maxHp) * 100);
    const vit = `${DEV ? `<span>${Math.round(this.rate.fps)} FPS${this.rate.level ? ` · DETAIL -${this.rate.level}` : ''}</span>` : ''}<span class="${hp < 35 ? 'bad' : ''}">HULL ${hp}%</span><span>${Math.round(Math.abs(p.speed) * 3.6)} KM/H</span>${fires ? `<span class="bad">${fires} FIRE${fires > 1 ? 'S' : ''}: ${esc([...new Set(g.titan.fire.map((q, i) => (q > 0 ? TITAN_DECK_INFO[Math.floor(i / 3) + 1]?.name ?? '' : '')).filter(Boolean))].join(', '))}</span>` : ''}`;
    if (this.vit.innerHTML !== vit) this.vit.innerHTML = vit;
    this.drawMap(g);
  }

  /** The roof: her real plates under your feet, climbing what you can step over. */
  private onTop(g: Game, dt: number): void {
    const p = g.player, L = p.stats.length, B = p.stats.width;
    const at = (x: number, z: number): number => shipRoofAt(p, L / 2 - (z * L) / (38 * CELL), (x * B) / (18 * CELL));
    const cur = at(this.x, this.z), lim = 0.75, floor = p.deckY(0) - 2.2;
    const ok = (x: number, z: number): boolean => {
      if (Math.abs(x) > 8.7 * CELL || z < 0.3 * CELL || z > 37.6 * CELL) return false;
      for (const [a, b] of [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) {
        const q = at(x + a, z + b);
        if (q - cur > lim || q < floor) return false;
      }
      return true;
    };
    const nx = this.x + this.vx * dt, nz = this.z + this.vz * dt;
    if (ok(nx, nz)) {
      this.x = nx;
      this.z = nz;
    } else if (ok(nx, this.z)) this.x = nx;
    else if (ok(this.x, nz)) this.z = nz;
    this.y += (at(this.x, this.z) - this.y) * Math.min(1, dt * 12);
  }
  /** Where each lift comes up: the flattest bit of roof near its shaft, on its own side. */
  private hatches: { key: string; at: { x: number; y: number; z: number }[] } = { key: '', at: [] };
  private hatch(i: number): { x: number; y: number; z: number } {
    const p = this.game!.player, L = p.stats.length, B = p.stats.width, key = `${p.id}|${p.version}|${L}`;
    if (this.hatches.key !== key) {
      const deck = p.deckY(0), at = (x: number, q: number): number => shipRoofAt(p, L / 2 - (q * L) / (38 * CELL), (x * B) / (18 * CELL));
      this.hatches = { key, at: TITAN_LIFTS.map((l) => {
        const side = l.cx < 9 ? -1 : 1, z = planZ(l.cy + 1);
        let best = { x: side * 6, y: deck, z }, bs = Infinity;
        for (let q = z - 14; q < z + 14; q += 1) for (const u of [3, 5, 7, 9, 11, 13]) {
          const x = u * side, c = at(x, q);
          let rough = Math.abs(c - deck) * 1.5 + Math.abs(q - z) * 0.05 + u * 0.02;
          for (const [a, b] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2], [2.4, 0], [-2.4, 0], [0, -3], [0, 3]]) rough += Math.min(3, Math.abs(at(x + a, q + b) - c));
          if (rough < bs) {
            bs = rough;
            best = { x, y: c, z: q };
          }
        }
        return best;
      }) };
    }
    return this.hatches.at[i];
  }

  /** Your finest turrets, one of each, for the gallery's stands. */
  private gallery(n: number): THREE.Object3D[] {
    const g = this.game;
    if (!g) return [];
    const best = Object.entries(collection(g)).filter(([k]) => hasGun(k)).sort((a, b) => b[1] - a[1]).slice(0, n);
    this.gunMat ??= gunMaterial();
    return best.map(([k]) => {
      const m = new THREE.Mesh(gunGeometry(k), this.gunMat!);
      m.scale.setScalar(0.62);
      m.castShadow = true;
      return m;
    });
  }
  private gunMat: THREE.Material | null = null;

  private mapT = 0;
  private drawMap(g: Game): void {
    if (this.time < this.mapT) return;
    this.mapT = this.time + 0.12;
    const c = this.map.getContext('2d')!, v = this.view!, p = v.plan, S = 6;
    c.clearRect(0, 0, this.map.width, this.map.height);
    c.save();
    c.translate(4, 4);
    if (p && v.deck) {
      for (let r = 0; r < p.rows; r++) for (let q = 0; q < p.cols; q++) {
        const o = p.owner[r * p.cols + q];
        if (!o) continue;
        c.fillStyle = o === SPINE ? '#4a5a60' : o === LIFT ? '#50c878' : o > 0 ? '#a8742c' : '#2c3a40';
        c.fillRect(q * S, r * S, S, S);
      }
      c.strokeStyle = 'rgba(200,220,225,0.55)';
      c.lineWidth = 1;
      c.beginPath();
      for (const e of p.edges) if (e.kind === 'wall' || e.kind === 'window') {
        const x = (e.x / CELL + p.cols / 2) * S, z = (e.z / CELL) * S;
        if (e.ax === 'z') {
          c.moveTo(x, z - S / 2);
          c.lineTo(x, z + S / 2);
        } else {
          c.moveTo(x - S / 2, z);
          c.lineTo(x + S / 2, z);
        }
      }
      c.stroke();
      for (const q of v.hands) {
        c.fillStyle = q.officer ? '#ffffff' : q.person?.color ?? '#8fb8c8';
        const r = q.officer ? 2.2 : 1.3;
        c.fillRect((q.x / CELL + p.cols / 2) * S - r, (q.z / CELL) * S - r, r * 2, r * 2);
      }
      for (const f of v.fires) {
        c.fillStyle = Math.sin(this.time * 9) > 0 ? '#ff3d00' : '#ffab40';
        c.beginPath();
        c.arc((f.x / CELL + p.cols / 2) * S, (f.z / CELL) * S, 4, 0, 7);
        c.fill();
      }
    } else {
      c.fillStyle = '#3a4a50';
      c.fillRect(0, 0, 18 * S, 38 * S);
      for (const m of g.player.modules) if (m.deck === 0) {
        c.fillStyle = m.weapon ? '#ff7043' : '#5a6a70';
        c.fillRect(m.cx * S, m.cy * S, MODULES[m.key].w * S - 1, MODULES[m.key].h * S - 1);
      }
      c.fillStyle = '#50c878';
      TITAN_LIFTS.forEach((_, i) => c.fillRect((this.hatch(i).x / CELL + 9) * S - 5, (this.hatch(i).z / CELL) * S - 5, 10, 10));
    }
    c.translate((this.x / CELL + 9) * S, (this.z / CELL) * S);
    c.rotate(this.yaw);
    c.fillStyle = '#ffe26a';
    c.beginPath();
    c.moveTo(7, 0);
    c.lineTo(-4.5, -4.5);
    c.lineTo(-2, 0);
    c.lineTo(-4.5, 4.5);
    c.fill();
    c.restore();
  }
}
